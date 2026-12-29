import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createDraft, decisionRefusal, discardDraft, DRAFTS_READY, getDraft, sendDraft, UnreadableDraft } from "@/lib/drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Sending a message a colleague approved in Buzz, so nobody has to press Send as well. Called by
 * the agents' connector, with the bridge's secret, never by a browser.
 *
 * { id, approvedBy }                                 a waiting follow-up, sent exactly as drafted
 * { channel: "line", to, text, author, approvedBy }  a guest's LINE reply, approved in #guest-service
 *
 * `approvedBy` is the colleague who said to send it and is recorded as the one who decided; only
 * the names in DRAFT_APPROVERS count. The caller answers for that word being real: for lead
 * follow-ups the agents' own gate (whatsapp-bridge, buzz/sales-support/tool-gate.py) reads it from
 * the Buzz message itself. Changed words are a new draft: this route takes none for a waiting one.
 */

function authorised(request: Request): boolean {
  const secret = process.env.WA_BRIDGE_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!DRAFTS_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Send a JSON object: { id, approvedBy }." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const who = typeof body.approvedBy === "string" ? body.approvedBy.trim() : "";
  if (!who) return NextResponse.json({ error: "approvedBy is missing: who said to send it?" }, { status: 400 });
  const refusal = decisionRefusal(who);
  if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

  if (typeof body.id === "string" && body.id) {
    if (body.text !== undefined) {
      return NextResponse.json({ error: "A draft is sent as it stands. Save changed words as a new draft." }, { status: 400 });
    }
    try {
      const draft = await getDraft(body.id);
      if (!draft) return NextResponse.json({ error: "No draft with that id." }, { status: 404 });
      return answer(await sendDraft(draft.id, who, draft.text));
    } catch (error) {
      if (error instanceof UnreadableDraft) return NextResponse.json({ error: error.message }, { status: 409 });
      throw error;
    }
  }

  // On WhatsApp Guest Service Agent has its own reply tool; LINE has only this one.
  if (body.channel !== "line") return NextResponse.json({ error: "Name a draft's id, or channel line." }, { status: 400 });
  const made = await createDraft({ channel: "line", to: body.to, text: body.text, author: body.author });
  if (!made.ok) return NextResponse.json({ error: made.error }, { status: made.status });
  const sent = await sendDraft(made.value.id, who, made.value.text);
  // Refused by LINE: it must not stay behind on the lead drafts page, where it could go out later.
  if (!sent.ok) await discardDraft(made.value.id, who).catch(() => undefined);
  return answer(sent);
}

function answer(result: Awaited<ReturnType<typeof sendDraft>>) {
  return result.ok
    ? NextResponse.json({ ok: true, id: result.value.id, status: result.value.status, note: result.value.error })
    : NextResponse.json({ error: result.error }, { status: result.status });
}
