import { createHmac } from "node:crypto";
import { knownPeople } from "@/lib/cleaning/devices";
import { lineOf } from "@/lib/cleaning/line";
import { deleteDraftsTo, DRAFTS_READY, listDrafts } from "@/lib/drafts";
import { redis } from "@/lib/email/store";
import { deleteConversation as deleteLine, listConversations as listLine, STORE_READY } from "@/lib/line-store";
import { deleteConversation as deleteWhatsApp, getConversation as getWhatsApp, listConversations as listWhatsApp } from "@/lib/whatsapp-store";
import { phoneKey } from "./contact-keys";
import {
  chatKey,
  prefillOf,
  REMEMBER_SECONDS,
  sortChats,
  whatsAppNumber,
  type Chat,
  type Decision,
  type Entry,
  type EnquiryChannel,
  type WaitingChat,
} from "./enquiry-match";
import { readContactsIfAny, readOwnerLeads, readPartners } from "./store";
import type { WorkItem } from "./work-order";

/**
 * Enquiries to sort: everyone who wrote on LINE or WhatsApp and is in no CRM record, and the
 * leads whose newest message there is theirs.
 *
 * Worked out on every read from the conversations the two webhooks already store, so there is
 * no second list to fall behind them. All that is written is what a person decided: which
 * record a conversation belongs to, that it is not a lead, or that it was answered somewhere
 * this site cannot see. The first two are kept under `enquiry:decided`, the last under
 * `enquiry:answered`. No phone number reaches the CRM files from here.
 */

export { STORE_READY as ENQUIRIES_READY };

const DECIDED = "enquiry:decided";
const ANSWERED = "enquiry:answered";
/** More conversations than this and the oldest fall off the reads; far above today's count. */
const MOST = 1000;

type Stored = { name?: string; username?: string; lastInboundTs?: number; lastTs: number; lastBody: string };

function chatOf(channel: EnquiryChannel, id: string, stored: Stored): Chat {
  return {
    key: chatKey(channel, id),
    channel,
    id,
    name: stored.name ?? (stored.username ? `@${stored.username}` : ""),
    lastInboundTs: stored.lastInboundTs ?? 0,
    lastTs: stored.lastTs,
    lastBody: stored.lastBody,
  };
}

/** A conversation's name in an address or a request. A WhatsApp key is a phone number, and
 * addresses are kept in logs, so what travels is a keyed digest of it. */
export function chatRef(key: string): string {
  return createHmac("sha256", process.env.ADMIN_COOKIE_SECRET ?? "").update(`enquiry:${key}`).digest("hex").slice(0, 24);
}

async function readChats(): Promise<Chat[]> {
  const [line, whatsapp] = await Promise.all([listLine(MOST), listWhatsApp(MOST)]);
  return [
    ...line.map((one) => chatOf("line", one.userId, one)),
    ...whatsapp.map((one) => chatOf("whatsapp", one.waId, one)),
  ];
}

/** One conversation by its reference, or null. */
export async function readChat(ref: unknown): Promise<Chat | null> {
  if (typeof ref !== "string" || !/^[0-9a-f]{24}$/.test(ref) || !STORE_READY) return null;
  return (await readChats()).find((chat) => chatRef(chat.key) === ref) ?? null;
}

/** What a new record's form opens with when it is made from a conversation. Empty when there
 * is none or it cannot be read: the form is still a form. */
export async function prefillFrom(kind: "renter" | "owner" | "partner", ref: unknown): Promise<Record<string, string>> {
  const chat = await readChat(ref).catch(() => null);
  return chat ? prefillOf(kind, chat) : {};
}

async function hash(name: string): Promise<Map<string, string>> {
  const flat = await redis<string[]>(["HGETALL", name]);
  const map = new Map<string, string>();
  for (let i = 0; i + 1 < flat.length; i += 2) map.set(flat[i], flat[i + 1]);
  return map;
}

async function readDecisions(): Promise<Map<string, Decision>> {
  return new Map([...(await hash(DECIDED))].map(([key, value]) => [key, JSON.parse(value) as Decision]));
}

/** The LINE accounts of the cleaning team, who write to the same account. */
async function teamChats(): Promise<Set<string>> {
  const links = await Promise.all((await knownPeople()).map((person) => lineOf(person)));
  return new Set(links.flatMap((link) => (link ? [chatKey("line", link.userId)] : [])));
}

export type Enquiries = {
  unsorted: Entry[];
  waiting: (WaitingChat & { drafted: boolean })[];
  /** Decided in the last 30 days, newest first, so a wrong press can be undone. */
  sorted: (Decision & { key: string })[];
};

/** Throws when the store or a CRM file cannot be read, so a page says so rather than showing
 * an empty list. `items` are the work queue's own, all of them, closed ones included. */
export async function readEnquiries(items: WorkItem[]): Promise<Enquiries> {
  if (!STORE_READY) throw new Error("No message store on this deployment.");
  const [chats, decisions, answered, team, owners, partners, contacts, drafts] = await Promise.all([
    readChats(),
    readDecisions(),
    hash(ANSWERED),
    teamChats(),
    readOwnerLeads(),
    readPartners(),
    readContactsIfAny(),
    DRAFTS_READY ? listDrafts().catch(() => []) : Promise.resolve([]),
  ]);
  const { unsorted, waiting } = sortChats(
    chats,
    items,
    { owners, partners, contacts },
    decisions,
    new Map([...answered].map(([key, ts]) => [key, Number(ts)])),
    team,
  );
  // Only a draft written after their message answers it.
  const drafted = (chat: Chat) =>
    drafts.some(
      (draft) => draft.status === "pending" && chatKey(draft.channel, draft.to) === chat.key && draft.createdTs >= chat.lastInboundTs,
    );
  const cutoff = Math.floor(Date.now() / 1000) - REMEMBER_SECONDS;
  return {
    unsorted,
    waiting: waiting.map((entry) => ({ ...entry, drafted: drafted(entry.chat) })),
    sorted: [...decisions]
      .map(([key, decision]) => ({ key, ...decision }))
      .filter((decision) => decision.ts >= cutoff)
      .sort((a, b) => b.ts - a.ts),
  };
}

export async function decide(chat: Chat, what: Decision["what"], by: string, recordId?: string): Promise<void> {
  const decision: Decision = { what, by, ts: Math.floor(Date.now() / 1000), name: chat.name, ...(recordId ? { recordId } : {}) };
  await redis(["HSET", DECIDED, chat.key, JSON.stringify(decision)]);
}

export async function undoDecision(ref: string): Promise<boolean> {
  const key = [...(await readDecisions()).keys()].find((one) => chatRef(one) === ref);
  if (!key) return false;
  return (await redis<number>(["HDEL", DECIDED, key])) > 0;
}

/** Answered up to `ts`, the message the person was looking at: one that arrives after it waits. */
export async function markAnswered(key: string, ts: number): Promise<void> {
  await redis(["HSET", ANSWERED, key, ts]);
}

/** Puts back what `markAnswered` changed, when the history line could not be written. */
export async function answeredBefore(key: string): Promise<string | null> {
  return redis<string | null>(["HGET", ANSWERED, key]);
}

export async function restoreAnswered(key: string, before: string | null): Promise<void> {
  await redis(before === null ? ["HDEL", ANSWERED, key] : ["HSET", ANSWERED, key, before]);
}

/**
 * Delete the conversations of one lead, with their drafts and what was decided about them. Found
 * by the record they were joined to, the LINE account, or the phone number; `isTheirs` answers for
 * a guest, whose number is only ever kept as a fingerprint. Null when there is no message store.
 */
export async function forgetChats(person: {
  recordId: string;
  lineUserIds: string[];
  phones: string[];
  isTheirs: (number: string) => boolean;
}): Promise<number | null> {
  if (!STORE_READY) return null;
  const [chats, decisions] = await Promise.all([readChats(), readDecisions()]);
  const theirs = chats.filter((chat) => {
    // A conversation a person joined to another record is that record's, whatever its number.
    const joined = decisions.get(chat.key)?.recordId;
    if (joined) return joined === person.recordId;
    if (chat.channel === "line") return person.lineUserIds.includes(chat.id);
    const number = whatsAppNumber(chat.id);
    return Boolean(number) && (person.phones.includes(phoneKey(number) ?? "") || person.isTheirs(number));
  });
  if (DRAFTS_READY) {
    await deleteDraftsTo([
      ...theirs.map((chat) => ({ channel: chat.channel, to: chat.id })),
      ...person.lineUserIds.map((to) => ({ channel: "line" as const, to })),
    ]);
  }
  for (const chat of theirs) {
    if (chat.channel === "line") await deleteLine(chat.id);
    else await deleteWhatsApp({ waId: chat.id, userId: (await getWhatsApp(chat.id))?.userId });
    await redis(["HDEL", ANSWERED, chat.key]);
    // Last, because it is how the conversation is found if this stops part way.
    await redis(["HDEL", DECIDED, chat.key]);
  }
  return theirs.length;
}
