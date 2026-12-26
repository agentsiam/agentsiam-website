import { lineIdKey, phoneKey } from "./contact-keys";
import type { Contact } from "./types";

/**
 * Erasing a lead's personal data: what stays, and what is searched for afterwards. Pure.
 *
 * The row stays with its ID, because other records point at it and IDs are never reused. What it
 * keeps says nothing about who the person was. Everything not named here is emptied, so a column
 * added later is erased until someone decides otherwise.
 */
export const ERASED_NAME = "Erased";

export const KEPT: Record<"owner" | "renter", readonly string[]> = {
  owner: ["lead_id", "segment", "property_type", "units", "source", "origin", "qualification", "stage", "lost_reason", "received_date", "icp", "entry_ask", "type", "referred_by", "assigned_to"],
  renter: ["lead_id", "source", "received_date", "nights", "budget_thb", "stage", "lost_reason", "owner"],
};

const KEPT_CONTACT = ["contact_id", "roles", "created_on"];

export function isErased(row: { name?: string }): boolean {
  return (row.name ?? "").trim() === ERASED_NAME;
}

/** Why this lead cannot be erased, or null. A won owner's and a booked guest's records are the
 * ones the privacy policy says the accounting and tax rules make us keep. */
export function eraseRefusal(kind: "owner" | "renter", row: Record<string, string>): string | null {
  const stage = (row.stage ?? "").trim().toLowerCase();
  if (kind === "owner" && stage === "won") {
    return "This owner signed with us, so the privacy policy keeps their records for the accounting and tax periods. Nothing was erased.";
  }
  if (kind === "renter" && stage === "booked") {
    return "This guest booked, so the privacy policy keeps their records for the accounting and tax periods. Nothing was erased.";
  }
  return null;
}

/** The row once erased: every column, so nothing is left by being forgotten. */
export function erasedLead(kind: "owner" | "renter", row: Record<string, string>, history: string): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of Object.keys(row)) next[key] = KEPT[kind].includes(key) ? row[key] : "";
  next.name = ERASED_NAME;
  next.stage = "lost";
  if (!(next.lost_reason ?? "").trim()) next.lost_reason = "other";
  if ("history" in row) next.history = history;
  return next;
}

export function erasedContact(row: Record<string, string>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of Object.keys(row)) next[key] = KEPT_CONTACT.includes(key) ? row[key] : "";
  next.name = ERASED_NAME;
  next.status = "archived";
  return next;
}

export type Trace = { words: string[]; phones: string[] };

/** What to look for in the other records once the lead is erased. */
export function traceOf(rows: Partial<Record<keyof Contact | "contact_info", string>>[]): Trace {
  const words = new Set<string>();
  const phones = new Set<string>();
  for (const row of rows) {
    // What is in brackets is said about them, such as "(via an assistant)", and is not their name.
    const name = (row.name ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    if (name.length >= 3 && name !== ERASED_NAME.toLowerCase()) words.add(name);
    const text = [row.email, row.phone, row.contact_info, row.contact_notes].join(" ").toLowerCase();
    for (const email of text.match(/[^\s@;,<>()"']+@[^\s@;,<>()"']+\.[a-z]{2,24}/g) ?? []) words.add(email);
    for (const run of text.match(/\+?\d[\d\s().-]{6,}\d/g) ?? []) {
      const key = phoneKey(run);
      if (key) phones.add(key);
    }
    const line = lineIdKey(row.line_id ?? "");
    if (line) words.add(line);
    const account = (row.line_user_id ?? "").trim().toLowerCase();
    if (account) words.add(account);
  }
  return { words: [...words], phones: [...phones] };
}

/** Whether a text still holds one of them. A word is matched whole, so "Ann" is not found in
 * "planning"; Thai has no spaces between words, so a Thai name is matched wherever it stands. */
export function mentions(text: string, trace: Trace): boolean {
  const lower = text.toLowerCase();
  const hit = trace.words.some((word) => {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1)) {
      if (/\p{Script=Thai}/u.test(word)) return true;
      const around = [lower[at - 1] ?? " ", lower[at + word.length] ?? " "];
      if (!around.some((one) => /[\p{L}\p{N}]/u.test(one))) return true;
    }
    return false;
  });
  if (hit) return true;
  if (trace.phones.length === 0) return false;
  return (lower.match(/\+?\d[\d\s().-]{6,}\d/g) ?? []).some((run) => trace.phones.includes(phoneKey(run) ?? ""));
}
