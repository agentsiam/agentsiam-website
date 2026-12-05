import type { LineProfile } from "@/lib/line-store";

/**
 * The two calls the site makes to LINE's Messaging API: read a profile, push a text.
 *
 * The long-lived channel access token lives here and nowhere else. Whatever sends on LINE
 * for AgentSiam, the bridge or the sales agent behind it, goes through
 * `/api/line/messages` rather than holding the token itself, so a message cannot leave
 * without being recorded beside the conversation it belongs to.
 */

const TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const API = "https://api.line.me/v2/bot";

export const LINE_API_READY = Boolean(TOKEN);

/**
 * A user's display name and app language, or nothing.
 *
 * Never throws: a profile is a nicety on top of a message we must store regardless, so a
 * missing token, a user LINE will not describe or LINE being slow all come back empty.
 */
export async function getProfile(userId: string): Promise<LineProfile> {
  if (!TOKEN) return {};
  try {
    const res = await fetch(`${API}/profile/${encodeURIComponent(userId)}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return {};
    const p = (await res.json()) as { displayName?: string; language?: string };
    return { name: p.displayName, language: p.language };
  } catch {
    return {};
  }
}

export type PushResult =
  | { ok: true; id: string }
  | { ok: false; duplicate: true }
  | { ok: false; duplicate?: false; status: number; error: string };

/**
 * Push one text message to one user.
 *
 * `retryKey` is a UUID the caller chooses. LINE answers 409 when a request it has already
 * accepted is retried under the same key, so a caller that retries after a timeout cannot
 * send the same follow-up twice. That 409 comes back as `duplicate`, not as a failure. How
 * long LINE remembers a key is in its documentation, not its published API definition,
 * and was not checked when this was written.
 */
export async function pushText(userId: string, text: string, retryKey?: string): Promise<PushResult> {
  if (!TOKEN) return { ok: false, status: 503, error: "LINE_CHANNEL_ACCESS_TOKEN is not set." };
  let res: Response;
  try {
    res = await fetch(`${API}/message/push`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
        ...(retryKey ? { "X-Line-Retry-Key": retryKey } : {}),
      },
      body: JSON.stringify({ to: userId, messages: [{ type: "text", text }] }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    // Safe to try again only under the same retry key, which is why every caller passes one.
    return { ok: false, status: 504, error: "LINE did not answer." };
  }
  if (res.status === 409) return { ok: false, duplicate: true };
  const json = (await res.json().catch(() => ({}))) as {
    sentMessages?: { id: string }[];
    message?: string;
  };
  const id = json.sentMessages?.[0]?.id;
  if (!res.ok || !id) return { ok: false, status: res.status, error: json.message ?? `LINE answered ${res.status}.` };
  return { ok: true, id };
}
