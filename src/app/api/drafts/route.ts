import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ADMIN_DRAFTS } from "@/lib/admin/routes";
import { createDraft, discardDraft, DRAFTS_READY, readDrafts } from "@/lib/drafts";
import { getConversation as getLineConversation } from "@/lib/line-store";
import { notificationBody, sendMail } from "@/lib/mailer";
import { SITE_URL } from "@/lib/site";
import { getConversation as getWhatsAppConversation } from "@/lib/whatsapp-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where the sales-support agent's connector leaves its drafts. Never called by a browser.
 *
 * Behind the bridge's read secret, `WA_BRIDGE_SECRET`, because writing a draft sends nothing.
 * Nothing here can send: that happens only in the admin, at `/admin/drafts`, when Paul or
 * Nils presses Send. See `src/lib/drafts.ts` for the rules a draft is held to.
 *
 * GET                    every draft still kept, newest first, so the agent can see which
 *                        of its drafts were sent, changed, discarded or are still waiting,
 *                        and as `unreadable` the ids of any entry that could not be read
 * POST                   a new draft: { channel: "line" | "whatsapp", to, text, author, note? }
 * DELETE ?id=&author=    withdraw a draft that has not been sent
 *
 * Each new draft is emailed to the team with a link to the screen, because a draft nobody
 * hears about is a follow-up that never goes.
 */

function authorised(request: Request): boolean {
  const secret = process.env.WA_BRIDGE_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!DRAFTS_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const { drafts, unreadable } = await readDrafts();
  return NextResponse.json({ drafts, unreadable });
}

export async function POST(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!DRAFTS_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  // JSON that parses to null, a number or a list is no draft: reading a field off null threw.
  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Send a JSON object: { channel, to, text, author, note? }." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const result = await createDraft({
    channel: body.channel,
    to: body.to,
    text: body.text,
    author: body.author,
    note: body.note,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  const d = result.value;
  const name =
    d.channel === "line" ? (await getLineConversation(d.to))?.name : (await getWhatsAppConversation(d.to))?.name;
  const channel = d.channel === "line" ? "LINE" : "WhatsApp";
  const { html, text } = notificationBody(
    `A ${channel} follow-up is waiting for approval`,
    [
      ["To", name ?? d.to],
      ["Drafted by", d.author],
      ["Approve or discard", `${SITE_URL}${ADMIN_DRAFTS}`],
    ],
    d.text,
    d.note,
  );
  const mailed = await sendMail({ subject: `Draft to approve: ${channel} to ${name ?? d.to}`, html, text });
  if (!mailed) console.error("[drafts] draft", d.id, "stored but not emailed");

  return NextResponse.json({ ok: true, id: d.id }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!DRAFTS_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  const author = params.get("author")?.trim() || "the agent";
  const result = await discardDraft(id, author);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
