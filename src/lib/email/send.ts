/**
 * The way out for an email the site sends by itself, through Resend. Server side only.
 *
 * Separate from `src/lib/mailer.ts` on purpose. The team's notifications go through Zoho there,
 * which is the mailbox `paul@agentsiam.com`; these come from `hi@agentsiam.com` and must never
 * fall back to that one, so there is no second transport here. A send Resend refuses is recorded
 * and returned to the caller, never dropped in silence.
 *
 * RESEND_API_KEY is set in Production only, so a preview can show an email and never send one.
 */

import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import type { RenderedEmail } from "./render";

export const AUTOMATIC_FROM = `${SITE_NAME} <${CONTACT_EMAIL}>`;

/** On every email from here, and only from here: how the site knows its own mail again. */
export const AUTOMATIC_HEADER = "X-AgentSiam-Automatic";

const API_KEY = process.env.RESEND_API_KEY ?? "";

export const AUTOMATIC_READY = Boolean(API_KEY);

const TIMEOUT_MS = 10_000;

export type AutomaticKind = "test" | "acknowledgement" | "morning-list" | "same-day-check" | "fault-notice";

export type AutomaticEmail = {
  kind: AutomaticKind;
  to: string;
  email: RenderedEmail;
  /** The same key within 24 hours sends once, so a retry cannot reach somebody twice. */
  idempotencyKey: string;
};

export type SendResult = { ok: true; id: string } | { ok: false; reason: string };

/** Sends one automatic email. Never throws. */
export async function sendAutomatic({ kind, to, email, idempotencyKey }: AutomaticEmail): Promise<SendResult> {
  if (!API_KEY) return refused(kind, "RESEND_API_KEY is not set on this deployment.");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: AUTOMATIC_FROM,
        to: [to],
        reply_to: CONTACT_EMAIL,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: {
          [AUTOMATIC_HEADER]: kind,
          // Both tell another mailbox's out-of-office not to answer this.
          "Auto-Submitted": kind === "acknowledgement" ? "auto-replied" : "auto-generated",
          "X-Auto-Response-Suppress": "All",
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    const answer = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (response.ok && answer?.id) return { ok: true, id: answer.id };
    return refused(kind, `Resend answered ${response.status}: ${answer?.message ?? "no reason given"}`);
  } catch (error) {
    return refused(kind, `Resend could not be reached: ${error instanceof Error ? error.message : "no answer"}`);
  }
}

// The record of what did not go, in the same Upstash store as the conversations.

const STORE_URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const STORE_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

const REFUSED = "email:refused";
const KEEP = 200;
const KEEP_SECONDS = 60 * 60 * 24 * 30;

export type RefusedSend = { kind: AutomaticKind; reason: string; ts: number };

async function redis<T>(command: (string | number)[]): Promise<T> {
  if (!STORE_URL || !STORE_TOKEN) throw new Error("The store is not configured on this deployment.");
  const response = await fetch(STORE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${STORE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const json = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || json.error) throw new Error(`redis ${command[0]}: ${json.error ?? response.status}`);
  return json.result as T;
}

/** Logged and kept for 30 days, without the address it was for: Resend's reason can quote one. */
async function refused(kind: AutomaticKind, why: string): Promise<SendResult> {
  const reason = why.replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[address]");
  console.error(`[email] ${kind} not sent:`, reason);
  try {
    const entry: RefusedSend = { kind, reason, ts: Math.floor(Date.now() / 1000) };
    await redis(["LPUSH", REFUSED, JSON.stringify(entry)]);
    await redis(["LTRIM", REFUSED, 0, KEEP - 1]);
    await redis(["EXPIRE", REFUSED, KEEP_SECONDS]);
  } catch (error) {
    console.error("[email] the refused send could not be recorded", error);
  }
  return { ok: false, reason };
}

/** Sends that did not go in the last 30 days, newest first. Throws when the store cannot be read. */
export async function readRefused(): Promise<RefusedSend[]> {
  const since = Math.floor(Date.now() / 1000) - KEEP_SECONDS;
  const raw = await redis<string[]>(["LRANGE", REFUSED, 0, KEEP - 1]);
  return raw.map((entry) => JSON.parse(entry) as RefusedSend).filter((entry) => entry.ts >= since);
}
