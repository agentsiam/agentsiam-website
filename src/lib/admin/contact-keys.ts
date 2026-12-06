/**
 * How two contact cells are compared: the email addresses, phone numbers and LINE IDs in
 * them, as keys. Moved out of store.ts so the duplicate check on a new owner lead can use the
 * same rules the enquiry route uses to find a returning owner, rather than a second copy.
 * Pure, and safe in a browser bundle, though the check itself runs on the server so contact
 * details never leave it.
 */

import type { OwnerLead } from "./types";

const EMAIL_IN_TEXT = /[^\s@;,<>()"']+@[^\s@;,<>()"']+\.[a-z]{2,}/g;
const PHONE_IN_TEXT = /\+?\d[\d\s().-]{6,}\d/g;

/**
 * The handles in a contact cell, as keys two cells can be compared on: each email address,
 * whole and in lower case, and each phone number as its last nine digits, so +66 81 234 5678
 * and 081 234 5678 are one number. A run of fewer than eight digits is not a phone number,
 * and neither is an ISO date someone typed beside a handle.
 */
export function handleKeys(text: string): string[] {
  const keys = new Set<string>();
  const lower = text.toLowerCase();
  for (const email of lower.match(EMAIL_IN_TEXT) ?? []) keys.add(`email:${email}`);
  for (const run of lower.replace(EMAIL_IN_TEXT, " ").match(PHONE_IN_TEXT) ?? []) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(run)) continue;
    const digits = run.replace(/\D/g, "");
    if (digits.length >= 8) keys.add(`phone:${digits.slice(-9)}`);
  }
  return [...keys];
}

/** A LINE ID typed into the owner form's "phone / LINE" box, when what was typed is not a
 * number. Five characters at the least and one letter, so a stray word cannot match. */
export function lineHandle(value: string): string | null {
  const handle = value
    .trim()
    .toLowerCase()
    .replace(/^line(\s*id)?\s*[:：]?\s*/, "")
    .replace(/^@/, "");
  if (/^\+?[\d\s().-]+$/.test(handle)) return null;
  return /^[a-z0-9._-]{5,}$/.test(handle) && /[a-z]/.test(handle) ? handle : null;
}

/** The words of a contact cell a LINE ID could be, `@` dropped, an email address never. */
export function handleWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(EMAIL_IN_TEXT, " ")
    .split(/[^a-z0-9._@-]+/)
    .map((word) => word.replace(/^@/, ""))
    .filter(Boolean);
}

/**
 * A name as the words it is made of, for comparing two names: folded to one form and lower
 * case, anything in brackets dropped (the cells say "Flukie (Airbnb host name; real name not
 * yet known)"), and split on anything that is not a letter, a mark or a digit. Unicode-aware,
 * so a Thai name keeps its vowels and tone marks and does not fold to nothing. Words under
 * three characters are left out: "K." and "Mr" tell no two owners apart.
 */
export function nameWords(name: string): string[] {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word.length >= 3);
}

export type DuplicateMatch = { id: string; name: string; stage: string; why: string };

/**
 * The owner leads a new one may be a second copy of, strongest first: the same LINE account,
 * phone number, email address or LINE ID, then the same name, then a name that starts with the
 * same word. A hint before a save, never a refusal: two owners can share a first name, and
 * the person adding the lead is the one who knows.
 */
export function ownerDuplicates(
  leads: OwnerLead[],
  typed: { name: string; contact: string; line: string },
): DuplicateMatch[] {
  const keys = new Set(handleKeys(typed.contact));
  const handle = typed.contact
    .split(/[\s,;/]+/)
    .map(lineHandle)
    .filter((value): value is string => value !== null);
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
    if (handle.some((value) => handleWords(lead.contact_info ?? "").includes(value))) why.push("the same LINE ID");
    if (shared.length > 0 || why.includes("the same LINE ID")) strength = Math.max(strength, 3);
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
