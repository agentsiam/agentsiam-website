import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { LINE_API_READY, pushText } from "@/lib/line-api";
import { getConversation, listConversations, readMessages, saveMessage, STORE_READY } from "@/lib/line-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The bridge's LINE endpoint: read conversations, and send. Never called by a browser.
 *
 * **Reading and sending take different secrets, and that is the point of the file.** The
 * sales-support agent drafts and must hold nothing that sends, yet its connector has to
 * read conversations. So GET takes `WA_BRIDGE_SECRET`, the bridge's read secret, shared
 * with `/api/whatsapp/messages`, while POST takes only `LINE_SEND_SECRET`, which belongs to
 * the command a person runs to send an approved draft and never to an agent's
 * configuration. A draft-only connector holding the read secret can read and cannot send.
 * Unset, POST answers 401 to everybody: sending fails shut.
 *
 * GET                   conversations, most recent first          WA_BRIDGE_SECRET
 * GET ?userId=<id>      one conversation, oldest first            WA_BRIDGE_SECRET
 * POST                  send a text and record it                 LINE_SEND_SECRET
 *                       { userId, text, sentBy?, retryKey? }
 *
 * It differs from the WhatsApp endpoint in one way on purpose. There the bridge sends to
 * Meta itself and then records here, so a crash between the two leaves a sent message with
 * no record. Here the site sends and records in one request, and the LINE token never
 * leaves Vercel.
 *
 * Whether a message should be sent at all is decided before this is called. The sales
 * agent drafts, a person approves, and only then does anything post here. This endpoint
 * sends what it is given.
 */

function authorised(request: Request, secret: string | undefined): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  if (!authorised(request, process.env.WA_BRIDGE_SECRET)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!STORE_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const limit = Math.min(Number(params.get("limit")) || 30, 200);
  const userId = params.get("userId");

  if (userId) {
    return NextResponse.json({
      conversation: (await getConversation(userId)) ?? null,
      messages: await readMessages(userId, limit),
    });
  }
  return NextResponse.json({ conversations: await listConversations(limit) });
}

export async function POST(request: Request) {
  if (!authorised(request, process.env.LINE_SEND_SECRET)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  // The same value in both would hand the drafting agent the send secret without anybody
  // noticing, so it is refused rather than tolerated.
  if (process.env.LINE_SEND_SECRET === process.env.WA_BRIDGE_SECRET) {
    return NextResponse.json({ error: "LINE_SEND_SECRET must differ from WA_BRIDGE_SECRET." }, { status: 503 });
  }
  if (!STORE_READY || !LINE_API_READY) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  // `null` parses as JSON as well, and reading a field of it failed as a server error. Anything
  // but one object is read as an empty one, which the check below refuses by name.
  const received: unknown = await request.json().catch(() => ({}));
  const m = (received && typeof received === "object" && !Array.isArray(received) ? received : {}) as {
    userId?: string;
    text?: string;
    sentBy?: string;
    retryKey?: string;
  };
  if (!m.userId || typeof m.text !== "string" || m.text.trim() === "") {
    return NextResponse.json({ error: "userId and a non-empty text are required." }, { status: 400 });
  }
  if (m.retryKey !== undefined && !UUID.test(m.retryKey)) {
    return NextResponse.json({ error: "retryKey must be a UUID." }, { status: 400 });
  }

  // Only to someone we hold a conversation with, and never to someone who has blocked the
  // account. An unknown ID is a typo, someone who never added the account, or a record
  // past its twelve months, and none of those is a person to start writing to.
  const conversation = await getConversation(m.userId);
  if (!conversation) {
    return NextResponse.json(
      { error: "No conversation with this LINE user. They have to add the account or write first." },
      { status: 404 },
    );
  }
  if (conversation.following === false) {
    return NextResponse.json({ error: "This person has blocked the LINE account." }, { status: 409 });
  }

  const sent = await pushText(m.userId, m.text, m.retryKey);
  if (!sent.ok && sent.duplicate) {
    return NextResponse.json({ ok: true, duplicate: true, note: "Already sent under this retryKey; not sent again." });
  }
  if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: sent.status >= 500 ? 502 : sent.status });

  try {
    await saveMessage({
      id: sent.id,
      userId: m.userId,
      direction: "out",
      type: "text",
      body: m.text,
      ts: Math.floor(Date.now() / 1000),
      sentBy: m.sentBy,
    });
  } catch (error) {
    console.error("[line/messages] sent", sent.id, "but could not record it", error);
    return NextResponse.json(
      { ok: false, sent: true, id: sent.id, error: "Sent to LINE but not recorded in the store." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, id: sent.id });
}
