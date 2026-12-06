/**
 * How two contact cells are compared: the email addresses and phone numbers in them, as keys.
 * Moved out of store.ts so the duplicate check on a new owner lead can use the same rules the
 * enquiry route uses to find a returning owner, rather than a second copy. Pure, and safe in a
 * browser bundle, though the check itself runs on the server so contact details never leave it.
 *
 * Only whole handles are compared, never the words around them. Until 06/12/2026 a LINE ID was
 * looked for as any word of a contact cell, so an owner who typed "Facebook" in the owner
 * form's phone box was filed onto the first lead whose cell mentioned Facebook, and their own
 * name and email were stored nowhere.
 */

import type { OwnerLead } from "./types";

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
 * phone number or email address, then the same name, then a name that starts with the same
 * word. A hint before a save, never a refusal: two owners can share a first name, and the
 * person adding the lead is the one who knows.
 */
export function ownerDuplicates(
  leads: OwnerLead[],
  typed: { name: string; contact: string; line: string },
): DuplicateMatch[] {
  const keys = new Set(handleKeys(typed.contact));
  const line = typed.line.trim();
  const words = nameWords(typed.name);
  const found: { match: DuplicateMatch; strength: number }[] = [];
  for (const lead of leads) {
    const why: string[] = [];
    let strength = 0;
    if (line && (lead.line_user_id ?? "").trim() === line) {
      why.push("the same LINE account");
      strength = 3;
    }
    const shared = handleKeys(lead.contact_info ?? "").filter((key) => keys.has(key));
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
