/**
 * Sending one WhatsApp text through Meta's Cloud API, for a draft a person has approved in
 * the admin. The only call the site makes to Meta; receiving is `/api/whatsapp/webhook`.
 *
 * Three variables, all server-side: `WA_ACCESS_TOKEN` and `WA_PHONE_NUMBER_ID` from the
 * WhatsApp app at Meta, and `WA_GRAPH_VERSION`. The version falls back to v23.0, which was
 * current in 2025 and is an assumption rather than something checked against Meta when this
 * was written: set it to whatever the bridge uses. A version Meta has retired fails with
 * Meta's own message on screen, not silently.
 *
 * Meta's API has no retry key, so a send whose outcome is not known is reported as unknown
 * and is never sent again by the site. A second copy of a follow-up to an owner costs more
 * than a person checking WhatsApp to see whether the first one arrived.
 */

const TOKEN = process.env.WA_ACCESS_TOKEN;
const PHONE_ID = process.env.WA_PHONE_NUMBER_ID;
const VERSION = process.env.WA_GRAPH_VERSION || "v23.0";

export const WA_SEND_READY = Boolean(TOKEN && PHONE_ID);

export type WaSendResult =
  | { ok: true; id: string }
  /** Meta refused it: nothing was sent, and the draft can be corrected and tried again. */
  | { ok: false; sent: false; error: string }
  /** No answer, or a server error: it may or may not have gone. Never retried. */
  | { ok: false; sent: "unknown"; error: string };

export async function sendWhatsAppText(to: string, text: string): Promise<WaSendResult> {
  if (!TOKEN || !PHONE_ID) {
    return { ok: false, sent: false, error: "WA_ACCESS_TOKEN or WA_PHONE_NUMBER_ID is not set." };
  }
  let res: Response;
  try {
    res = await fetch(`https://graph.facebook.com/${VERSION}/${PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { preview_url: false, body: text },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { ok: false, sent: "unknown", error: "Meta did not answer. Check WhatsApp before doing anything else." };
  }
  const json = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string };
  };
  const id = json.messages?.[0]?.id;
  if (res.ok && id) return { ok: true, id };
  const error = json.error?.message ?? `Meta answered ${res.status}.`;
  if (res.status >= 500 || res.ok) return { ok: false, sent: "unknown", error };
  return { ok: false, sent: false, error };
}
