import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getProfile } from "@/lib/line-api";
import {
  claimEvent,
  getConversation,
  markUnsent,
  releaseEvent,
  saveMessage,
  setFollowing,
  STORE_READY,
} from "@/lib/line-store";
import { notificationBody, sendMail } from "@/lib/mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The LINE Official Account's webhook: what people send the account arrives here.
 *
 * Modelled on `/api/whatsapp/webhook`, and where the two differ it is LINE that differs.
 * There is no GET handshake: LINE's Verify button posts an empty `events` array, which is
 * answered 200 like anything else that is correctly signed. The signature is the channel
 * secret's HMAC-SHA256 of the raw body, base64 rather than hex, in `x-line-signature`.
 *
 * Three kinds of event are kept. A message, with the sender's profile name and app language
 * fetched the first time we see them. A follow or unfollow, because whether someone has the
 * account added decides whether the sales agent can reach them at all, and because an owner
 * adding the account is the moment their LINE user ID first exists for us. An unsend, which
 * blanks the message it names. Everything else, and anything from a group or a multi-person
 * chat, is acknowledged and dropped: the account is for one-to-one conversations.
 *
 * A store failure answers 503, which LINE redelivers only if "Webhook redelivery" is on in
 * the LINE Developers console. The failure is emailed either way, for the reason the
 * WhatsApp webhook gives: a failure only a retry sees is a failure nobody sees.
 */

export async function POST(request: Request) {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !STORE_READY) {
    console.error("[line/webhook] LINE_CHANNEL_SECRET or the Redis store is not configured");
    await alertNotStored(
      secret ? "the store is not configured on this deployment" : "LINE_CHANNEL_SECRET is not set",
    );
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  // The raw body, not the parsed one: the signature is over the exact bytes LINE sent.
  const raw = await request.text();
  const expected = createHmac("sha256", secret).update(raw).digest();
  const given = Buffer.from(request.headers.get("x-line-signature") ?? "", "base64");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Bad signature." }, { status: 401 });
  }

  let payload: { events?: LineEvent[] };
  try {
    payload = JSON.parse(raw) as { events?: LineEvent[] };
  } catch {
    console.warn("[line/webhook] unreadable payload");
    return NextResponse.json({ ok: true, ignored: true });
  }

  const notices: Notice[] = [];
  let claimed: string | undefined;
  try {
    for (const event of payload.events ?? []) {
      const userId = event.source?.type === "user" ? event.source.userId : undefined;
      if (!userId || !HANDLED.has(event.type)) continue;
      if (!(await claimEvent(event.webhookEventId))) continue;
      claimed = event.webhookEventId;

      const ts = Math.floor(event.timestamp / 1000);
      const known = await getConversation(userId);

      if (event.type === "message" && event.message) {
        const profile = known?.name ? undefined : await getProfile(userId);
        const body = messageBody(event.message);
        await saveMessage({ id: event.message.id, userId, direction: "in", type: event.message.type, body, ts }, profile);
        notices.push({ kind: "message", userId, name: profile?.name ?? known?.name, body });
      } else if (event.type === "follow") {
        const profile = await getProfile(userId);
        await setFollowing(userId, true, ts, profile);
        notices.push({
          kind: event.follow?.isUnblocked ? "unblocked" : "followed",
          userId,
          name: profile.name ?? known?.name,
        });
      } else if (event.type === "unfollow") {
        await setFollowing(userId, false, ts);
        notices.push({ kind: "blocked", userId, name: known?.name });
      } else if (event.type === "unsend" && event.unsend) {
        await markUnsent(userId, event.unsend.messageId);
      }
      claimed = undefined;
    }
  } catch (error) {
    console.error("[line/webhook] store failed", error);
    // Let the redelivery of the event that failed be stored rather than skipped as seen.
    if (claimed) await releaseEvent(claimed).catch(() => undefined);
    await alertNotStored(error instanceof Error ? error.message : "the store did not answer");
    if (notices.length > 0) await notifyTeam(notices);
    return NextResponse.json({ error: "Store unavailable." }, { status: 503 });
  }

  if (notices.length > 0) await notifyTeam(notices);
  return NextResponse.json({ ok: true, stored: notices.length });
}

const HANDLED = new Set(["message", "follow", "unfollow", "unsend"]);

type Notice = {
  kind: "message" | "followed" | "unblocked" | "blocked";
  userId: string;
  name?: string;
  body?: string;
};

const HEADINGS: Record<Notice["kind"], string> = {
  message: "New message on LINE",
  followed: "Someone added the LINE account",
  unblocked: "Someone unblocked the LINE account",
  blocked: "Someone blocked the LINE account",
};

const INTROS: Partial<Record<Notice["kind"], string>> = {
  followed:
    "Paste the LINE user ID below into their owner or renter lead, under LINE user ID, so the " +
    "sales agent can draft to them on LINE.",
  blocked: "Nothing sent on LINE will reach them now. Follow up on another channel, or not at all.",
};

async function notifyTeam(notices: Notice[]): Promise<void> {
  for (const n of notices) {
    const { html, text } = notificationBody(
      HEADINGS[n.kind],
      [
        ["From", n.name ?? "?"],
        ["LINE user ID", n.userId],
      ],
      n.body,
      INTROS[n.kind],
    );
    const sent = await sendMail({ subject: `LINE: ${n.name ?? n.userId}`, html, text });
    if (!sent) console.error("[line/webhook] event from", n.userId, "stored but not emailed");
  }
}

/** At most one an hour per warm instance, for the reasons given in the WhatsApp webhook. */
const ALERT_EVERY_MS = 60 * 60 * 1000;
let lastAlert = 0;

async function alertNotStored(reason: string): Promise<void> {
  const now = Date.now();
  if (now - lastAlert < ALERT_EVERY_MS) return;
  lastAlert = now;
  try {
    const { html, text } = notificationBody(
      "A LINE message could not be recorded",
      [
        ["What failed", reason],
        ["When", new Date().toISOString()],
      ],
      "LINE retries only when Webhook redelivery is switched on in the LINE Developers " +
        "console. With it off, what failed here is gone from our record, though it is still " +
        "in the LINE Official Account app.",
      "Check the store is reachable and the variables are set, then redeploy: a corrected " +
        "variable never reaches a deployment that is already running.",
    );
    await sendMail({ subject: "LINE is not being recorded", html, text });
  } catch (error) {
    console.error("[line/webhook] could not send the store alert", error);
  }
}

function messageBody(m: LineMessageContent): string {
  switch (m.type) {
    case "text":
      return m.text ?? "";
    case "sticker":
      return m.text ? `[sticker] ${m.text}` : "[sticker]";
    case "location":
      return `[location] ${[m.title, m.address].filter(Boolean).join(", ")}`.trim();
    case "file":
      return m.fileName ? `[file] ${m.fileName}` : "[file]";
    default:
      // A photograph, a video or a voice message: recorded as sent, never fetched or kept.
      return `[${m.type}]`;
  }
}

type LineMessageContent = {
  id: string;
  type: string;
  text?: string;
  fileName?: string;
  title?: string;
  address?: string;
};

type LineEvent = {
  type: string;
  timestamp: number; // milliseconds
  webhookEventId: string;
  source?: { type: string; userId?: string };
  message?: LineMessageContent;
  follow?: { isUnblocked?: boolean };
  unsend?: { messageId: string };
};
