import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { ownerDuplicates } from "@/lib/admin/contact-keys";
import { readOwnerLeads, storeProblem } from "@/lib/admin/store";

// Node runtime: the store reads the filesystem in local development.
export const runtime = "nodejs";

/**
 * The owner leads a lead being added may already be, for the hint on the new-lead form.
 *
 * A POST, so the phone number or email being typed travels in the body and never in an
 * address a log keeps. Answers with the matching leads' IDs, names and stages and why each
 * matched, never with their contact details: the person adding the lead opens the match to
 * see those. Five at most.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string) => (typeof body?.[key] === "string" ? (body[key] as string).slice(0, 500) : "");
  const typed = {
    name: text("name"),
    contact: text("contact"),
    line: text("line"),
    email: text("email"),
    lineId: text("lineId"),
  };
  if (!Object.values(typed).some((value) => value.trim())) {
    return NextResponse.json({ matches: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const matches = ownerDuplicates(await readOwnerLeads(), typed).slice(0, 5);
    return NextResponse.json({ matches }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "The owner leads could not be read." }, { status: 502 });
  }
}
