/**
 * How two leads' contact details are compared: the email addresses and phone numbers in their
 * cells, as keys, and the LINE ID in its own field.
 * Moved out of store.ts so the duplicate check on a new owner lead can use the same rules the
 * enquiry route uses to find a returning owner, rather than a second copy. Pure, and safe in a
 * browser bundle, though the check itself runs on the server so contact details never leave it.
 *
 * Only whole handles are compared, never the words around them. Until 06/12/2026 a LINE ID was
 * looked for as any word of a contact cell, so an owner who typed "Facebook" in the owner
 * form's phone box was filed onto the first lead whose cell mentioned Facebook, and their own
 * name and email were stored nowhere.
 */

import type { Contact, OwnerLead } from "./types";

/**
 * An email address inside free text. Every part has a length limit, which is what keeps the
 * search fast: without one, a long cell with no @ in it took over a second, and the search runs
 * once per lead on every enquiry.
 */
const EMAIL_IN_TEXT = /[^\s@;,<>()"']{1,64}@[^\s@;,<>()"']{1,253}\.[a-z]{2,24}/g;

/**
 * A phone number inside free text: digits joined by single separators, a space, a dot or a
 * hyphen, with brackets allowed round a short group such as an area code or the (0) after +66.
 * Anything else ends the number, so "081 234 5678 - 089 999 9999" is two numbers rather than
 * one long one, and "081 234 5678 (24h)" keeps its own digits.
 */
const PHONE_IN_TEXT = /\+?(?:\(\+?\d{1,4}\)[ .-]?)?\d+(?:(?:[ .-]|[ .-]?\(\d{1,4}\)[ .-]?)\d+)*/g;

/** Runs of digits that are dates or times rather than numbers: 2026-12-05, 05.12.2026,
 * 10.00-12.00. */
const NOT_A_PHONE = [
  /^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/,
  /^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}$/,
  /^\d{1,2}[.:]\d{2} ?- ?\d{1,2}[.:]\d{2}$/,
];

/**
 * A phone number as the key two cells are compared on: the number without the country code or
 * the 0 a Thai number is dialled with, then its last nine digits. So +66 81 234 5678,
 * 081 234 5678 and +66 (0)81 234 5678 are one number, and so are 053 777 888 and
 * +66 53 777 888, a landline, which comparing the last nine digits alone kept apart. Fewer
 * than eight digits is not a phone number, and more than fifteen is an ID, such as the one at
 * the end of a profile link.
 */
export function phoneKey(run: string): string | null {
  if (NOT_A_PHONE.some((shape) => shape.test(run.trim()))) return null;
  let digits = run.replace(/\D/g, "");
  if (digits.length > 15) return null;
  if (digits.startsWith("66") && digits.length >= 10) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.length >= 8 ? digits.slice(-9) : null;
}

/**
 * The handles in a contact cell, as keys two cells can be compared on: each email address,
 * whole and in lower case, and each phone number as phoneKey writes it.
 */
export function handleKeys(text: string): string[] {
  const keys = new Set<string>();
  let lower = text.toLowerCase();
  if (lower.includes("@")) {
    for (const email of lower.match(EMAIL_IN_TEXT) ?? []) keys.add(`email:${email}`);
    lower = lower.replace(EMAIL_IN_TEXT, " ");
  }
  for (const run of lower.match(PHONE_IN_TEXT) ?? []) {
    const key = phoneKey(run);
    if (key) keys.add(`phone:${key}`);
  }
  return [...keys];
}

/**
 * Free text with each email address and phone number in it replaced by a note that one was
 * there. For a renter's own words, which are kept where a property owner may be shown them:
 * the handles stay in the email the words arrived in. Read the way handleKeys reads, so a
 * date, a time or a number under eight digits, such as a budget, is left as written.
 */
export function withoutHandles(text: string): string {
  return text
    .replace(new RegExp(EMAIL_IN_TEXT.source, "gi"), "[email address removed]")
    .replace(PHONE_IN_TEXT, (run) => (phoneKey(run) ? "[phone number removed]" : run));
}

/**
 * A lead's email addresses and phone numbers as keys: the Email field and whatever the Contact
 * cell holds, which is free text worked by hand.
 */
export function leadHandleKeys(lead: Pick<OwnerLead, "contact_info" | "email">): string[] {
  return handleKeys(`${lead.contact_info ?? ""} ${lead.email ?? ""}`);
}

/**
 * A LINE ID as it is compared: lower case, without an @ in front or the word LINE before it.
 * Null for anything that is not one word of the letters, digits, dots, hyphens and underscores
 * a LINE ID is made of, or is under four characters, so a sentence or a stray word never
 * matches. Compared only with the LINE ID field, never with the words of a contact cell.
 */
export function lineIdKey(value: string): string | null {
  const id = value.trim().replace(LINE_LABEL, "").toLowerCase().replace(/^@/, "");
  return /^[a-z0-9._-]{4,40}$/.test(id) ? id : null;
}

/** "LINE: ", "LINE ID " and the like, typed in front of the ID itself. */
const LINE_LABEL = /^line(?:\s*id)?(?:\s*[:：]\s*|\s+)/i;

/** A phone number as it goes into a lead's Phone field: as they gave it, or blank when what was
 * typed is not one number the field takes. */
export function phoneAsWritten(value: string): string {
  const number = value.trim().replace(/\./g, " ");
  return /^\+?[0-9][0-9 ()-]{6,24}$/.test(number) && phoneKey(number) ? number : "";
}

/** A LINE ID as it goes into a lead's LINE ID field: as they gave it, without the word LINE in
 * front. Blank when what was typed is not a LINE ID. */
export function lineIdAsWritten(value: string): string {
  return lineIdKey(value) ? value.trim().replace(LINE_LABEL, "") : "";
}

/**
 * Words that say how a person is addressed rather than who they are. "Khun Somchai" and
 * "Khun Malee" are two owners, and a first word in common is no hint that they are one.
 * Shorter ones (Mr, Ms, Dr, K.) are already left out by length.
 */
const HONORIFICS = new Set([
  "mrs",
  "miss",
  "mister",
  "madam",
  "madame",
  "sir",
  "prof",
  "khun",
  "คุณ",
  "นาย",
  "นาง",
  "นางสาว",
  "พี่",
  "น้อง",
  "ดร",
]);

/**
 * A name as the words it is made of, for comparing two names: folded to one form and lower
 * case, accents taken off Latin letters (José and Jose are one name), anything in brackets
 * dropped (the cells say "Flukie (Airbnb host name; real name not yet known)"), and split on
 * anything that is not a letter, a mark or a digit. Unicode-aware, so a Thai name keeps its
 * vowels and tone marks and does not fold to nothing: only the combining accents Latin letters
 * take are removed. Words under three characters and honorifics are left out: "K." and "Khun"
 * tell no two owners apart.
 */
export function nameWords(name: string): string[] {
  return name
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !HONORIFICS.has(word));
}

export type DuplicateMatch = { id: string; name: string; stage: string; why: string };

/**
 * The owner leads a new one may be a second copy of, strongest first: the same LINE account,
 * LINE ID, phone number or email address, then the same name, then a name that starts with the
 * same word. A hint before a save, never a refusal: two owners can share a first name, and the
 * person adding the lead is the one who knows.
 */
export function ownerDuplicates(
  leads: OwnerLead[],
  typed: { name: string; contact: string; line: string; email?: string; lineId?: string },
): DuplicateMatch[] {
  const keys = new Set(handleKeys(`${typed.contact} ${typed.email ?? ""}`));
  const line = typed.line.trim();
  const lineId = lineIdKey(typed.lineId ?? "");
  const words = nameWords(typed.name);
  const found: { match: DuplicateMatch; strength: number }[] = [];
  for (const lead of leads) {
    const why: string[] = [];
    let strength = 0;
    if (line && (lead.line_user_id ?? "").trim() === line) {
      why.push("the same LINE account");
      strength = 3;
    }
    if (lineId && lineIdKey(lead.line_id ?? "") === lineId) {
      why.push("the same LINE ID");
      strength = 3;
    }
    const shared = leadHandleKeys(lead).filter((key) => keys.has(key));
    if (shared.some((key) => key.startsWith("phone:"))) why.push("the same phone number");
    if (shared.some((key) => key.startsWith("email:"))) why.push("the same email address");
    if (shared.length > 0) strength = Math.max(strength, 3);
    const theirs = nameWords(lead.name ?? "");
    if (words.length > 0 && theirs.length > 0) {
      if (words.join(" ") === theirs.join(" ")) {
        why.push("the same name");
        strength = Math.max(strength, 2);
      } else if (words[0] === theirs[0]) {
        why.push(`a name starting "${theirs[0]}"`);
        strength = Math.max(strength, 1);
      }
    }
    if (why.length > 0) {
      found.push({
        match: { id: lead.lead_id, name: lead.name, stage: lead.stage, why: why.join(" and ") },
        strength,
      });
    }
  }
  return found.sort((a, b) => b.strength - a.strength).map((item) => item.match);
}

/**
 * A contact's handles as keys: its email and phone as handleKeys writes them, its LINE ID as
 * lineIdKey does, and its LINE account as it is. The Contact is where a duplicate is caught
 * (target architecture 6.2), so these are what two contacts are compared on.
 */
export function contactHandleKeys(
  contact: Pick<Contact, "email" | "phone" | "line_id" | "line_user_id">,
): string[] {
  const keys = new Set(handleKeys(`${contact.email ?? ""} ${contact.phone ?? ""}`));
  const lineId = lineIdKey(contact.line_id ?? "");
  if (lineId) keys.add(`line:${lineId}`);
  const account = (contact.line_user_id ?? "").trim();
  if (account) keys.add(`line-account:${account}`);
  return [...keys];
}

const HANDLE_WORDS: Record<string, string> = {
  email: "email address",
  phone: "phone number",
  line: "LINE ID",
  "line-account": "LINE account",
};

/**
 * The active contacts that hold one of these handles, each with what is shared. `except` is
 * the contact being saved, which never matches itself. Archived and merged contacts are left
 * out: a merged one's handles live on in the contact it was merged into.
 */
export function contactsSharingHandle(
  contacts: Contact[],
  candidate: Pick<Contact, "email" | "phone" | "line_id" | "line_user_id">,
  except = "",
): { contact_id: string; name: string; shared: string[] }[] {
  const keys = new Set(contactHandleKeys(candidate));
  if (keys.size === 0) return [];
  const found: { contact_id: string; name: string; shared: string[] }[] = [];
  for (const contact of contacts) {
    if (contact.contact_id === except || (contact.status ?? "").trim() !== "active") continue;
    const shared = contactHandleKeys(contact).filter((key) => keys.has(key));
    if (shared.length === 0) continue;
    const words = [...new Set(shared.map((key) => HANDLE_WORDS[key.slice(0, key.indexOf(":"))] ?? key))];
    found.push({ contact_id: contact.contact_id, name: contact.name, shared: words });
  }
  return found;
}
