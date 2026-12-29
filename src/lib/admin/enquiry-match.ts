import { handleKeys, leadHandleKeys, phoneKey } from "./contact-keys";
import type { WorkItem } from "./work-order";
import type { Contact, OwnerLead, Partner } from "./types";

/**
 * Who a LINE or WhatsApp conversation belongs to, and what is waiting because of it.
 *
 * Pure, and kept free of the stores so scripts/test-crm-enquiries.mjs can load it. Reading the
 * conversations and the decisions is src/lib/admin/enquiries.ts.
 */

export type EnquiryChannel = "line" | "whatsapp";
export const CHANNEL_LABEL: Record<EnquiryChannel, string> = { line: "LINE", whatsapp: "WhatsApp" };

export type Chat = {
  /** `line:<user ID>` or `whatsapp:<conversation key>`, the name a decision is kept under. */
  key: string;
  channel: EnquiryChannel;
  /** The LINE user ID, or the WhatsApp conversation key, which is the number when there is one. */
  id: string;
  name: string;
  /** Unix seconds. */
  lastInboundTs: number;
  lastTs: number;
  lastBody: string;
};

export const NOT_LEAD_KINDS = ["guest", "supplier", "other"] as const;
export type NotLead = (typeof NOT_LEAD_KINDS)[number];

/** What somebody decided about one conversation. `lead` joins it to a record. */
export type Decision = {
  what: "lead" | NotLead;
  recordId?: string;
  by: string;
  /** Unix seconds. */
  ts: number;
  /** Who it was, for the list of what was sorted. */
  name: string;
};

/** Where a reply this site cannot see was given. `none` is a message that needed no answer. */
export const ANSWERED_ON = ["LINE", "WhatsApp", "email", "phone", "Facebook", "in person"] as const;

/** A guest or "other" is remembered this long: a guest can come back as a renter. */
export const REMEMBER_SECONDS = 60 * 60 * 24 * 30;

/** Messages before this day are not brought up: the 30 days before this list existed. */
export const ENQUIRIES_SINCE = Date.UTC(2026, 10, 23) / 1000;

/** From this day a lead closed as lost who writes again is shown. Older messages from closed
 * leads were settled before anything here recorded it (Paul, 23/12/2026). */
export const LOST_SINCE = "2026-12-24";

export function chatKey(channel: EnquiryChannel, id: string): string {
  return `${channel}:${id}`;
}

/** The number behind a WhatsApp conversation, or "" for a sender whose number Meta withholds. */
export function whatsAppNumber(id: string): string {
  return /^\d{8,15}$/.test(id) ? id : "";
}

/** Whether a decision still holds for the newest message. */
export function decisionHolds(decision: Decision | undefined, chat: Chat): boolean {
  if (!decision) return false;
  if (decision.what === "lead" || decision.what === "supplier") return true;
  return chat.lastInboundTs <= decision.ts + REMEMBER_SECONDS;
}

export type People = { owners: OwnerLead[]; partners: Partner[]; contacts: Contact[] };

/** Every record a chat can belong to, by handle: `line:<user ID>` and `phone:<key>`. */
export function indexPeople(items: WorkItem[], people: People): {
  records: Map<string, WorkItem[]>;
  contacts: Map<string, Contact>;
} {
  const byId = new Map(items.map((entry) => [entry.id, entry]));
  const records = new Map<string, WorkItem[]>();
  const add = (key: string, entry: WorkItem | undefined) => {
    if (!entry) return;
    const held = records.get(key) ?? [];
    if (!held.includes(entry)) records.set(key, [...held, entry]);
  };
  for (const entry of items) if (entry.lineUserId.trim()) add(`line:${entry.lineUserId.trim()}`, entry);

  const phones = (keys: string[]) => keys.filter((key) => key.startsWith("phone:"));
  for (const entry of items) for (const key of phones(handleKeys(entry.phone ?? ""))) add(key, entry);
  const ofContact = new Map<string, string[]>();
  for (const lead of people.owners) {
    for (const key of phones(leadHandleKeys(lead))) add(key, byId.get(lead.lead_id));
    const contact = (lead.contact_id ?? "").trim();
    if (contact) ofContact.set(contact, [...(ofContact.get(contact) ?? []), lead.lead_id]);
  }
  for (const partner of people.partners) {
    for (const key of phones(handleKeys(`${partner.contact_info ?? ""} ${partner.email ?? ""}`))) add(key, byId.get(partner.partner_id));
    const contact = (partner.contact_id ?? "").trim();
    if (contact) ofContact.set(contact, [...(ofContact.get(contact) ?? []), partner.partner_id]);
  }

  // A person whose record is not a lead or a partner is still somebody the CRM knows, so the
  // chat is sorted by a person and says who they are.
  const contacts = new Map<string, Contact>();
  for (const contact of people.contacts) {
    if ((contact.status ?? "").trim() !== "active") continue;
    const keys = phones(handleKeys(contact.phone ?? ""));
    const account = (contact.line_user_id ?? "").trim();
    if (account) keys.push(`line:${account}`);
    for (const key of keys) {
      contacts.set(key, contact);
      for (const id of ofContact.get(contact.contact_id) ?? []) add(key, byId.get(id));
    }
  }
  return { records, contacts };
}

function handleOf(chat: Chat): string {
  if (chat.channel === "line") return `line:${chat.id}`;
  const key = whatsAppNumber(chat.id) ? phoneKey(chat.id) : null;
  return key ? `phone:${key}` : "";
}

export type Entry = { chat: Chat; contact: { id: string; name: string } | null };
export type WaitingChat = { item: WorkItem; chat: Chat; lost: boolean };

/**
 * Splits the conversations into the ones nobody has placed and the ones whose lead wrote last.
 *
 * A record joined by hand comes first, then the LINE account or the phone number. Where a
 * person has several records, an open one is meant. A closed record takes the conversation out
 * of the list, and only a lead closed as lost who writes after their last recorded day is
 * still waiting.
 */
export function sortChats(
  chats: Chat[],
  items: WorkItem[],
  people: People,
  decisions: Map<string, Decision>,
  answered: Map<string, number>,
  team: Set<string>,
): { unsorted: Entry[]; waiting: WaitingChat[] } {
  const index = indexPeople(items, people);
  const byId = new Map(items.map((entry) => [entry.id, entry]));
  const unsorted: Entry[] = [];
  const waiting: WaitingChat[] = [];

  for (const chat of chats) {
    if (!chat.lastInboundTs || team.has(chat.key)) continue;
    const decision = decisions.get(chat.key);
    const joined = decision?.what === "lead" && decision.recordId ? byId.get(decision.recordId) : undefined;
    const handle = handleOf(chat);
    const matches = joined ? [joined] : handle ? (index.records.get(handle) ?? []) : [];

    if (matches.length > 0) {
      const item = matches.find((entry) => !entry.closed) ?? matches[matches.length - 1];
      const theirsLast = chat.lastInboundTs >= chat.lastTs && chat.lastInboundTs > (answered.get(chat.key) ?? 0);
      if (!theirsLast) continue;
      if (!item.closed) waiting.push({ item, chat, lost: false });
      else if (item.stage.trim().toLowerCase() === "lost") {
        const day = bangkokDay(chat.lastInboundTs);
        if (day >= LOST_SINCE && day > item.lastRecorded) waiting.push({ item, chat, lost: true });
      }
      continue;
    }

    if (chat.lastInboundTs < ENQUIRIES_SINCE) continue;
    // Joined to a record that is no longer in the files: it is nobody's again.
    if (decision?.what !== "lead" && decisionHolds(decision, chat)) continue;
    const contact = handle ? index.contacts.get(handle) : undefined;
    unsorted.push({ chat, contact: contact ? { id: contact.contact_id, name: contact.name } : null });
  }

  const oldest = (a: { chat: Chat }, b: { chat: Chat }) => a.chat.lastInboundTs - b.chat.lastInboundTs;
  return { unsorted: unsorted.sort(oldest), waiting: waiting.sort(oldest) };
}

/** The day a moment fell on in Chiang Mai, ISO. */
export function bangkokDay(ts: number): string {
  return new Date((ts + 7 * 60 * 60) * 1000).toISOString().slice(0, 10);
}

/** "24/12/2026, 09:05", in Chiang Mai. */
export function bangkokTime(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** The newest day a record's history or last contact names, ISO, or "". */
export function lastRecordedDay(history: string, lastContact = ""): string {
  const days = [...history.matchAll(/(?:^|\|\|)\s*(?:(\d{4}-\d{2}-\d{2})|(\d{2})\/(\d{2})\/(\d{4}))/g)].map(
    (found) => found[1] ?? `${found[4]}-${found[3]}-${found[2]}`,
  );
  if (/^\d{4}-\d{2}-\d{2}$/.test(lastContact.trim())) days.push(lastContact.trim());
  return days.sort().at(-1) ?? "";
}

/** What an add form opens with for this conversation, their number included. */
export function prefillOf(kind: "renter" | "owner" | "partner", chat: Chat): Record<string, string> {
  const line = chat.channel === "line";
  const number = line ? "" : whatsAppNumber(chat.id);
  const main = line ? "LINE OA" : "WhatsApp Official";
  const day = bangkokDay(chat.lastInboundTs);
  const shared = { name: chat.name, line_user_id: line ? chat.id : "" };
  if (kind === "renter") {
    return { ...shared, phone: number ? `+${number}` : "", contact_channel: CHANNEL_LABEL[chat.channel], main_channel: main, source: `inbound ${CHANNEL_LABEL[chat.channel]}`, received_date: day };
  }
  const theirs = { ...shared, contact_channel: CHANNEL_LABEL[chat.channel], contact_info: number ? `WhatsApp +${number}` : "" };
  return kind === "partner"
    ? { ...theirs, main_channel: main }
    : { ...theirs, main_channel: main, origin: "inbound", source: line ? "line" : "", received_date: day };
}
