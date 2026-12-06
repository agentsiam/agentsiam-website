import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { decisionRefusal, discardDraft, DRAFTS_READY, sendDraft } from "@/lib/drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Sending or discarding a drafted follow-up, from `/admin/drafts`. The only place in the
 * site that sends a draft, and the person recorded as sending it is whoever is signed in.
 * Only the names in DRAFT_APPROVERS may do either; anyone else signed in is refused.
 *
 * { id, action: "send", text }   send `text`, which is the draft as approved, edits included
 * { id, action: "discard" }      decline it
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (!DRAFTS_READY) return NextResponse.json({ error: "The store is not configured." }, { status: 503 });
  const refusal = decisionRefusal(session.who);
  if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

  // JSON that parses to null, a number or a list is no request either: reading a field off
  // null threw, and the person saw an empty server error.
  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Send a JSON object: { id, action }." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const id = typeof body.id === "string" ? body.id : "";
  if (body.action === "discard") {
    const result = await discardDraft(id, session.who);
    return result.ok
      ? NextResponse.json({ ok: true, draft: result.value })
      : NextResponse.json({ error: result.error }, { status: result.status });
  }
  if (body.action === "send") {
    const text = typeof body.text === "string" ? body.text : "";
    const result = await sendDraft(id, session.who, text);
    return result.ok
      ? NextResponse.json({ ok: true, draft: result.value })
      : NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ error: "Send or discard." }, { status: 400 });
}
