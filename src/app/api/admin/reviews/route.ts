import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { updateGuestReviews } from "@/lib/admin/store";
import { today } from "@/lib/admin/types";
import { DECLINE_REASONS, GUEST_REVIEWS_TAG, type DeclineReason } from "@/lib/guest-reviews/types";

export const runtime = "nodejs";

/**
 * Publishing or declining a guest review. A decline must carry one of the fixed reasons in
 * DECLINE_REASONS; there is deliberately no reason for "it is critical". A published review
 * can be declined later only as `guest-withdrew` or for one of the content reasons, never
 * silently dropped.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  // JSON that parses to null, a number or a list is malformed too: reading a field off null
  // threw, and the person saw an empty server error.
  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

  const id = typeof body.id === "string" ? body.id : "";
  const action = body.action;
  const reason = typeof body.reason === "string" ? body.reason : "";
  if (action !== "publish" && action !== "decline") {
    return NextResponse.json({ error: "Publish or decline." }, { status: 400 });
  }
  // Own keys only: `in` also accepts "toString" and "constructor" from the prototype.
  if (action === "decline" && !Object.hasOwn(DECLINE_REASONS, reason)) {
    return NextResponse.json({ error: "A decline needs one of the listed reasons." }, { status: 400 });
  }

  let found = false;
  try {
    await updateGuestReviews(
      (current) => ({
        reviews: current.reviews.map((review) => {
          if (review.id !== id) return review;
          found = true;
          const decided = { ...review, decidedOn: today(), decidedBy: session.who };
          if (action === "publish") {
            const { declineReason: _dropped, ...rest } = decided;
            void _dropped;
            return { ...rest, status: "published" as const };
          }
          return { ...decided, status: "declined" as const, declineReason: reason as DeclineReason };
        }),
      }),
      `Guest review ${id} ${action === "publish" ? "published" : `declined (${reason})`} by ${session.who}`,
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save." },
      { status: 500 },
    );
  }
  if (!found) return NextResponse.json({ error: "No review with that id." }, { status: 404 });

  revalidateTag(GUEST_REVIEWS_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
