import { NextResponse } from "next/server";
import { CsvError } from "@/lib/admin/csv";
import { eraseLead } from "@/lib/admin/erase";
import { currentSession } from "@/lib/admin/guard";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { LEAD_ID, OWNER_ID, RefusedError } from "@/lib/admin/store";
import { eraserRefusal } from "@/lib/drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Erases a lead's personal data: { id, confirm }, where `confirm` is the ID typed again. It cannot
 * be undone from the admin, so only the names in DRAFT_APPROVERS may do it. The agent API has no
 * way to it.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const refusal = eraserRefusal(session.who);
  if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: read.status });
  const id = typeof read.value.id === "string" ? read.value.id : "";
  const kind = OWNER_ID.test(id) ? "owner" : LEAD_ID.test(id) ? "renter" : null;
  if (!kind) return NextResponse.json({ error: "That is not a lead ID." }, { status: 400 });
  if (read.value.confirm !== id) {
    return NextResponse.json({ error: `Type ${id} to confirm. Nothing was erased.` }, { status: 400 });
  }

  try {
    return NextResponse.json(await eraseLead(kind, id, session.who));
  } catch (error) {
    if (error instanceof RefusedError || error instanceof CsvError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(`[admin/erase] ${id} was not fully erased`, error);
    const reason = error instanceof Error ? error.message : "the store did not answer";
    return NextResponse.json(
      { error: `The erase of ${id} stopped part way: ${reason} Press Erase again to finish it.` },
      { status: 502 },
    );
  }
}
