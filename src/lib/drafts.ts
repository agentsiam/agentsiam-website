import { randomUUID } from "node:crypto";
import { LINE_API_READY, pushText } from "@/lib/line-api";
import { getConversation as getLineConversation, saveMessage as saveLineMessage } from "@/lib/line-store";
import { sendWhatsAppText, WA_SEND_READY } from "@/lib/whatsapp-api";
import {
  getConversation as getWhatsAppConversation,
  saveMessage as saveWhatsAppMessage,
} from "@/lib/whatsapp-store";

/**
 * Follow-ups the sales-support agent has drafted, waiting for a colleague signed in to the admin.
 *
 * The rule this file exists to hold: every message to an owner or a guest lead is drafted
 * by the agent and sent by a person. The agent's connector can create and withdraw a draft
 * through `/api/drafts` with the bridge's read secret, and nothing else. Sending happens only
 * in `sendDraft`, and only `/api/admin/drafts` calls it, behind an admin session, so the
 * person who approved is whoever signed in, not a name somebody typed.
 *
 * Kept in the same Upstash store as the conversations, under `draft:` keys. A draft is gone
 * thirty days after it was decided, or thirty days after it was written if nobody decided:
 * a follow-up that old should be drafted again against the conversation as it now stands.
 *
 * Sending twice is what the design guards hardest against, because a duplicate follow-up to
 * an owner costs more than a late one. A lock stops two people pressing Send on the same
 * draft at once. On LINE the draft's id is also LINE's retry key, so a send that timed out
 * can be pressed again and LINE refuses the repeat. Meta has no such key, so a WhatsApp send
 * whose outcome is unknown is marked unknown and the site never sends it again.
 */

const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

export const DRAFTS_READY = Boolean(URL_ && TOKEN);

const KEEP_SECONDS = 60 * 60 * 24 * 30;
const LOCK_SECONDS = 120;
/** WhatsApp's customer service window: free text only within this of their last message. */
export const WHATSAPP_WINDOW_SECONDS = 60 * 60 * 24;
const MAX_TEXT = 5000;

/**
 * Who may send or discard a draft: the names in DRAFT_APPROVERS, comma-separated, matched
 * against the name the admin sign-in carries, ignoring case and the space around it. Any
 * colleague in ADMIN_PEOPLE can sign in and read the drafts, and only these can decide them,
 * because every message to an owner or a guest lead is Paul's or Nils's to approve. Unset,
 * nobody can, and the screen says so: a list nobody wrote must not mean everyone.
 */
const APPROVERS = (process.env.DRAFT_APPROVERS ?? "")
  .split(",")
  .map((name) => name.trim())
  .filter(Boolean);

/** Why `who` may not send or discard drafts, or null when they may. */
export function decisionRefusal(who: string): string | null {
  if (APPROVERS.length === 0) {
    return "Nobody can send follow-ups on this deployment yet: DRAFT_APPROVERS is not set.";
  }
  const key = who.trim().toLowerCase();
  if (APPROVERS.some((name) => name.toLowerCase() === key)) return null;
  const names =
    APPROVERS.length === 1 ? APPROVERS[0] : `${APPROVERS.slice(0, -1).join(", ")} and ${APPROVERS[APPROVERS.length - 1]}`;
  return `Only ${names} can send or discard follow-ups.`;
}

/** Why this person may not erase a lead's personal data, or null. The same names as above. */
export function eraserRefusal(who: string): string | null {
  return decisionRefusal(who) ? "Only the people who may send follow-ups, the names in DRAFT_APPROVERS, can erase personal data." : null;
}

export type DraftChannel = "line" | "whatsapp";
export type DraftStatus = "pending" | "sent" | "discarded" | "unknown";

export type Draft = {
  /** A UUID, and on LINE the retry key too. */
  id: string;
  channel: DraftChannel;
  /** The LINE user ID, or the WhatsApp conversation key, which is the number when there is one. */
  to: string;
  text: string;
  /** Which agent wrote it. */
  author: string;
  /** What the agent wants the person approving to know: why now, what it is answering. */
  note?: string;
  createdTs: number;
  status: DraftStatus;
  decidedBy?: string;
  decidedTs?: number;
  /** What was sent, when the person changed the draft before sending it. */
  sentText?: string;
  sentId?: string;
  /** The last refusal, on a draft that is still pending, or the reason it is unknown. */
  error?: string;
};

type Command = (string | number)[];

async function redis<T = unknown>(command: Command): Promise<T> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const json = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || json.error) throw new Error(`redis ${command[0]}: ${json.error ?? res.status}`);
  return json.result as T;
}

const DRAFTS = "draft:all";
const lockKey = (id: string) => `draft:lock:${id}`;
const now = () => Math.floor(Date.now() / 1000);

const CHANNELS: readonly string[] = ["line", "whatsapp"];
const STATUSES: readonly string[] = ["pending", "sent", "discarded", "unknown"];

/** A stored draft, or null when the entry is not one: not JSON, or missing what the screen
 * and a send rely on. The store is written by this file alone, but an entry edited by hand
 * or cut short must cost that one draft, not every draft on the screen. */
function parseDraft(raw: string): Draft | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const d = value as Record<string, unknown>;
  const readable =
    typeof d.id === "string" &&
    typeof d.channel === "string" &&
    CHANNELS.includes(d.channel) &&
    typeof d.to === "string" &&
    typeof d.text === "string" &&
    typeof d.author === "string" &&
    typeof d.createdTs === "number" &&
    typeof d.status === "string" &&
    STATUSES.includes(d.status);
  return readable ? (value as Draft) : null;
}

/** Thrown for a draft whose entry cannot be read, so nobody sends or discards it blind. */
export class UnreadableDraft extends Error {
  constructor() {
    super("This draft's entry in the store cannot be read, so it cannot be sent or discarded from here.");
  }
}

export async function getDraft(id: string): Promise<Draft | undefined> {
  const raw = await redis<string | null>(["HGET", DRAFTS, id]);
  if (!raw) return undefined;
  const draft = parseDraft(raw);
  if (!draft) throw new UnreadableDraft();
  return draft;
}

async function putDraft(d: Draft): Promise<void> {
  await redis(["HSET", DRAFTS, d.id, JSON.stringify(d)]);
}

/**
 * Every draft still kept, newest first, and the ids of any entry that could not be read. Prunes
 * on the way, like the conversation stores. An unreadable entry is left where it is, for a
 * person to look at: its age cannot be read either, so it is not pruned.
 */
export async function readDrafts(): Promise<{ drafts: Draft[]; unreadable: string[] }> {
  const flat = await redis<string[]>(["HGETALL", DRAFTS]);
  const all: Draft[] = [];
  const unreadable: string[] = [];
  for (let i = 1; i < flat.length; i += 2) {
    const draft = parseDraft(flat[i]);
    if (draft) all.push(draft);
    else unreadable.push(flat[i - 1]);
  }
  const cutoff = now() - KEEP_SECONDS;
  const expired = all.filter((d) => (d.decidedTs ?? d.createdTs) < cutoff);
  if (expired.length > 0) await redis(["HDEL", DRAFTS, ...expired.map((d) => d.id)]);
  return { drafts: all.filter((d) => !expired.includes(d)).sort((a, b) => b.createdTs - a.createdTs), unreadable };
}

/** Every readable draft still kept, newest first. */
export async function listDrafts(): Promise<Draft[]> {
  return (await readDrafts()).drafts;
}

/** Delete every draft to these people, sent or not, when they asked to be erased. */
export async function deleteDraftsTo(people: { channel: DraftChannel; to: string }[]): Promise<void> {
  const ids = (await listDrafts())
    .filter((draft) => people.some((one) => one.channel === draft.channel && one.to === draft.to))
    .map((draft) => draft.id);
  if (ids.length > 0) await redis(["HDEL", DRAFTS, ...ids]);
}

export type Result<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

/** Why a draft to this person cannot be sent right now, or null when it can. */
export async function sendBlocker(channel: DraftChannel, to: string): Promise<string | null> {
  if (channel === "line") {
    if (!LINE_API_READY) return "LINE sending is not configured on this deployment: LINE_CHANNEL_ACCESS_TOKEN is not set.";
    const c = await getLineConversation(to);
    if (!c) return "Nobody with this LINE user ID has added the account or written to it.";
    if (c.following === false) return "This person has blocked the LINE account.";
    return null;
  }
  if (!WA_SEND_READY) {
    return "WhatsApp sending is not configured on this deployment: WA_ACCESS_TOKEN or WA_PHONE_NUMBER_ID is not set.";
  }
  const c = await getWhatsAppConversation(to);
  if (!c) return "There is no WhatsApp conversation with this person.";
  if (!/^\d+$/.test(to)) {
    return "This person writes under a WhatsApp username and we hold no number for them, so the site cannot send to them.";
  }
  if (!c.lastInboundTs || now() - c.lastInboundTs > WHATSAPP_WINDOW_SECONDS) {
    return "Their last WhatsApp message is more than 24 hours old, so only an approved template can be sent, and the site sends no templates.";
  }
  return null;
}

/**
 * A new draft from an agent. Refused when the person cannot be written to at all, so a
 * draft nobody could ever send never reaches the screen. A WhatsApp draft whose window has
 * closed is still refused here, for the same reason.
 */
export async function createDraft(input: {
  channel: unknown;
  to: unknown;
  text: unknown;
  author: unknown;
  note?: unknown;
}): Promise<Result<Draft>> {
  const channel = input.channel;
  if (channel !== "line" && channel !== "whatsapp") return { ok: false, status: 400, error: "channel is line or whatsapp." };
  const to = typeof input.to === "string" ? input.to.replace(/^\+/, "").trim() : "";
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const author = typeof input.author === "string" ? input.author.trim() : "";
  const note = typeof input.note === "string" && input.note.trim() ? input.note.trim() : undefined;
  if (!to || !text || !author) return { ok: false, status: 400, error: "to, text and author are required." };
  if (text.length > MAX_TEXT) return { ok: false, status: 400, error: `A draft is at most ${MAX_TEXT} characters.` };

  const blocker = await sendBlocker(channel, to);
  if (blocker) return { ok: false, status: 409, error: blocker };

  const draft: Draft = { id: randomUUID(), channel, to, text, author, note, createdTs: now(), status: "pending" };
  await putDraft(draft);
  return { ok: true, value: draft };
}

/**
 * Hold a draft's lock while `act` runs, or refuse when someone else holds it. Sending and
 * discarding both take it. A discard that landed while a send was out was written over by the
 * send's own record a moment later, so the draft went back to pending, or to sent, after the
 * person had been told it was discarded. With the lock, a discard during a send is refused and
 * says so, and one that is accepted stays.
 */
async function holdingLock<T>(id: string, who: string, act: () => Promise<Result<T>>): Promise<Result<T>> {
  // The lock holds this request's own value, so the release can tell it from a lock somebody
  // took after this one expired. Until 06/12/2026 it held the person's name and the release
  // deleted the key whoever held it: a send that outlived LOCK_SECONDS let a second one start,
  // and then took that one's lock away from it too.
  const token = `${who}:${crypto.randomUUID()}`;
  const locked = await redis<string | null>(["SET", lockKey(id), token, "NX", "EX", LOCK_SECONDS]);
  if (locked !== "OK") {
    return {
      ok: false,
      status: 409,
      error: "Someone else is sending or discarding this draft right now. Reload in a moment to see how it ended.",
    };
  }
  try {
    return await act();
  } catch (error) {
    if (error instanceof UnreadableDraft) return { ok: false, status: 409, error: error.message };
    throw error;
  } finally {
    await releaseLock(id, token).catch(() => undefined);
  }
}

/** Delete a draft's lock while it is still the one this request took; otherwise it is left to
 * whoever holds it now. A lock that cannot be released here runs out on its own. */
async function releaseLock(id: string, token: string): Promise<void> {
  if ((await redis<string | null>(["GET", lockKey(id)])) === token) await redis(["DEL", lockKey(id)]);
}

/** Withdraw or decline a draft that has not been sent. */
export async function discardDraft(id: string, who: string): Promise<Result<Draft>> {
  if (!id) return { ok: false, status: 400, error: "Which draft? The id is missing." };
  return holdingLock(id, who, async () => {
    // Read after the lock, so a draft just sent is seen as sent.
    const draft = await getDraft(id);
    if (!draft) return { ok: false, status: 404, error: "No draft with that id." };
    if (draft.status !== "pending") return { ok: false, status: 409, error: `This draft is already ${draft.status}.` };
    const decided: Draft = { ...draft, status: "discarded", decidedBy: who, decidedTs: now() };
    await putDraft(decided);
    return { ok: true, value: decided };
  });
}

/**
 * Send a draft, as `who`, with the text they approved, which may differ from the draft.
 * Called only from the admin. Answers with the draft as it now stands.
 */
export async function sendDraft(id: string, who: string, approvedText: string): Promise<Result<Draft>> {
  const refusal = decisionRefusal(who);
  if (refusal) return { ok: false, status: 403, error: refusal };
  const text = approvedText.trim();
  if (!text) return { ok: false, status: 400, error: "There is nothing to send." };
  if (text.length > MAX_TEXT) return { ok: false, status: 400, error: `A message is at most ${MAX_TEXT} characters.` };

  if (!id) return { ok: false, status: 400, error: "Which draft? The id is missing." };
  return holdingLock(id, who, async () => {
    // Read after the lock, so a draft the other person has just sent or discarded is seen so.
    const draft = await getDraft(id);
    if (!draft) return { ok: false, status: 404, error: "No draft with that id." };
    if (draft.status !== "pending") return { ok: false, status: 409, error: `This draft is already ${draft.status}.` };

    const blocker = await sendBlocker(draft.channel, draft.to);
    if (blocker) {
      await putDraft({ ...draft, error: blocker });
      return { ok: false, status: 409, error: blocker };
    }

    const decided = { decidedBy: who, decidedTs: now(), ...(text !== draft.text ? { sentText: text } : {}) };

    if (draft.channel === "line") {
      const sent = await pushText(draft.to, text, draft.id);
      if (!sent.ok && sent.duplicate) {
        const done: Draft = { ...draft, ...decided, status: "sent", error: "LINE had already accepted this draft." };
        await putDraft(done);
        return { ok: true, value: done };
      }
      if (!sent.ok) {
        await putDraft({ ...draft, error: sent.error });
        return { ok: false, status: 502, error: sent.error };
      }
      const done: Draft = { ...draft, ...decided, status: "sent", sentId: sent.id, error: undefined };
      await putDraft(done);
      return { ok: true, value: await recorded(done, () =>
        saveLineMessage({ id: sent.id, userId: draft.to, direction: "out", type: "text", body: text, ts: now(), sentBy: who }),
      ) };
    }

    // Marked unknown before Meta is asked, so that if anything fails between Meta accepting
    // it and this record saying so, the draft cannot be pressed again. Only a definite
    // refusal puts it back to pending.
    const inFlight: Draft = { ...draft, ...decided, status: "unknown", error: "Sending did not finish." };
    await putDraft(inFlight);
    const sent = await sendWhatsAppText(draft.to, text);
    if (!sent.ok && sent.sent === false) {
      await putDraft({ ...draft, error: sent.error });
      return { ok: false, status: 502, error: sent.error };
    }
    if (!sent.ok) {
      await putDraft({ ...inFlight, error: sent.error });
      return { ok: false, status: 502, error: sent.error };
    }
    const done: Draft = { ...inFlight, status: "sent", sentId: sent.id, error: undefined };
    await putDraft(done);
    return { ok: true, value: await recorded(done, () =>
      saveWhatsAppMessage({ id: sent.id, waId: draft.to, direction: "out", type: "text", body: text, ts: now(), sentBy: who }),
    ) };
  });
}

/** Write the sent message into its conversation, and say so on the draft when that fails:
 * the message has gone either way, and a missing line in the thread is what to fix. */
async function recorded(done: Draft, save: () => Promise<unknown>): Promise<Draft> {
  try {
    await save();
    return done;
  } catch {
    const marked = { ...done, error: "Sent, but not written into the conversation." };
    await putDraft(marked).catch(() => undefined);
    return marked;
  }
}
