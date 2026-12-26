/**
 * LINE conversations with the Official Account, kept in the same Upstash Redis as the
 * WhatsApp ones, under `line:` keys so the two never collide.
 *
 * Same shape as `src/lib/whatsapp-store.ts` on purpose: whatever reads one channel for the
 * sales agent reads the other the same way. Two differences, both LINE's:
 *
 * - **A LINE user ID is the key, and it is stable.** It is scoped to our provider, so it
 *   works only with us, and LINE never withholds it from a one-to-one chat. There is no
 *   phone number to fall back on and nothing like WhatsApp's username split to reconcile.
 * - **Following is state, not a message.** Whether someone has the account added decides
 *   whether a message can reach them at all, so it is a field on the conversation. Somebody
 *   who has blocked the account is refused by the send endpoint rather than pushed to.
 *
 * What is NOT here, and cannot be: anything a person types back from the LINE Official
 * Account app. LINE's webhook carries what users send, never what the account sends, so a
 * reply typed in that app is missing from this record. Only messages sent through
 * `/api/line/messages` are recorded as ours.
 */

const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

export const STORE_READY = Boolean(URL_ && TOKEN);

/** Messages kept per conversation. Older ones drop off the end of the list. */
const MAX_PER_CONVERSATION = 500;

/**
 * Twelve months from the most recent message or follow, the same period the privacy policy
 * publishes for WhatsApp and states for LINE. Pruned the same two ways and for the same
 * reasons as the WhatsApp store: a TTL on the message list, and the index pruned on read.
 */
const RETENTION_SECONDS = 60 * 60 * 24 * 365;

/** How long a webhook event id is remembered, so a redelivery is stored once. */
const SEEN_SECONDS = 60 * 60 * 24 * 30;

export type LineMessage = {
  id: string;
  userId: string;
  direction: "in" | "out";
  type: string;
  body: string;
  ts: number; // unix seconds
  sentBy?: string;
};

export type LineConversation = {
  userId: string;
  /** The display name on their LINE profile, as LINE gave it the last time we asked. */
  name?: string;
  /** The language their LINE app is set to, so a reply can be drafted in it. */
  language?: string;
  /** False once they have blocked the account. Undefined when no follow event was seen. */
  following?: boolean;
  followedTs?: number;
  unfollowedTs?: number;
  lastInboundTs?: number;
  lastTs: number;
  lastBody: string;
};

export type LineProfile = { name?: string; language?: string };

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

const messagesKey = (userId: string) => `line:msg:${userId}`;
const seenKey = (eventId: string) => `line:seen:${eventId}`;
const CONVERSATIONS = "line:conversations";

/**
 * Claim a webhook event. True the first time an id is seen, false on every redelivery.
 * Released with `releaseEvent` when storing it then fails, so the redelivery is not lost.
 */
export async function claimEvent(eventId: string): Promise<boolean> {
  return (await redis<string | null>(["SET", seenKey(eventId), "1", "NX", "EX", SEEN_SECONDS])) === "OK";
}

export async function releaseEvent(eventId: string): Promise<void> {
  await redis(["DEL", seenKey(eventId)]);
}

export async function getConversation(userId: string): Promise<LineConversation | undefined> {
  const raw = await redis<string | null>(["HGET", CONVERSATIONS, userId]);
  return raw ? (JSON.parse(raw) as LineConversation) : undefined;
}

async function putConversation(c: LineConversation): Promise<void> {
  await redis(["HSET", CONVERSATIONS, c.userId, JSON.stringify(c)]);
}

/** Store one message and move the conversation's index entry forward. */
export async function saveMessage(m: LineMessage, profile?: LineProfile): Promise<void> {
  await redis(["LPUSH", messagesKey(m.userId), JSON.stringify(m)]);
  await redis(["LTRIM", messagesKey(m.userId), 0, MAX_PER_CONVERSATION - 1]);
  await redis(["EXPIRE", messagesKey(m.userId), RETENTION_SECONDS]);

  const previous = await getConversation(m.userId);
  const newest = m.ts >= (previous?.lastTs ?? 0);
  await putConversation({
    ...previous,
    userId: m.userId,
    name: profile?.name ?? previous?.name,
    language: profile?.language ?? previous?.language,
    lastInboundTs:
      m.direction === "in" ? Math.max(m.ts, previous?.lastInboundTs ?? 0) : previous?.lastInboundTs,
    lastTs: Math.max(m.ts, previous?.lastTs ?? 0),
    lastBody: newest ? m.body : (previous?.lastBody ?? m.body),
  });
}

/**
 * Record that someone added, unblocked or blocked the account.
 *
 * A follow counts as activity for retention, because an owner who has just added the
 * account is exactly who the agent will write to next. A block does not: it is the person
 * stepping away, and it should not keep their record alive.
 */
export async function setFollowing(
  userId: string,
  following: boolean,
  ts: number,
  profile?: LineProfile,
): Promise<void> {
  const previous = await getConversation(userId);
  await putConversation({
    ...previous,
    userId,
    name: profile?.name ?? previous?.name,
    language: profile?.language ?? previous?.language,
    following,
    followedTs: following ? ts : previous?.followedTs,
    unfollowedTs: following ? previous?.unfollowedTs : ts,
    lastTs: following ? Math.max(ts, previous?.lastTs ?? 0) : (previous?.lastTs ?? ts),
    lastBody: previous?.lastBody ?? "",
  });
}

/**
 * The user took a message back. LINE asks that an unsent message be treated as gone, so
 * its text is replaced in place rather than kept. The notification email that already went
 * out cannot be recalled, which is why this is the one place it can be honoured.
 */
export async function markUnsent(userId: string, messageId: string): Promise<boolean> {
  const raw = await redis<string[]>(["LRANGE", messagesKey(userId), 0, -1]);
  const index = raw.findIndex((r) => (JSON.parse(r) as LineMessage).id === messageId);
  if (index < 0) return false;
  const m = JSON.parse(raw[index]) as LineMessage;
  await redis(["LSET", messagesKey(userId), index, JSON.stringify({ ...m, type: "unsent", body: "[unsent]" })]);

  const conversation = await getConversation(userId);
  if (conversation && index === 0) await putConversation({ ...conversation, lastBody: "[unsent]" });
  return true;
}

/** Delete one person's conversation and its messages, when they asked to be erased. */
export async function deleteConversation(userId: string): Promise<void> {
  await redis(["DEL", messagesKey(userId)]);
  await redis(["HDEL", CONVERSATIONS, userId]);
}

async function pruneExpired(entries: LineConversation[]): Promise<LineConversation[]> {
  const cutoff = Math.floor(Date.now() / 1000) - RETENTION_SECONDS;
  const expired = entries.filter((c) => c.lastTs < cutoff);
  if (expired.length === 0) return entries;
  for (const c of expired) await redis(["DEL", messagesKey(c.userId)]);
  await redis(["HDEL", CONVERSATIONS, ...expired.map((c) => c.userId)]);
  return entries.filter((c) => c.lastTs >= cutoff);
}

export async function listConversations(limit: number): Promise<LineConversation[]> {
  const flat = await redis<string[]>(["HGETALL", CONVERSATIONS]);
  const all: LineConversation[] = [];
  for (let i = 1; i < flat.length; i += 2) all.push(JSON.parse(flat[i]) as LineConversation);
  const live = await pruneExpired(all);
  return live.sort((a, b) => b.lastTs - a.lastTs).slice(0, limit);
}

/** The latest messages in one conversation, oldest first. */
export async function readMessages(userId: string, limit: number): Promise<LineMessage[]> {
  const raw = await redis<string[]>(["LRANGE", messagesKey(userId), 0, limit - 1]);
  return raw.map((r) => JSON.parse(r) as LineMessage).reverse();
}
