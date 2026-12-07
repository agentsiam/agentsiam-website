/**
 * When a pool house is booked or free, as its owner or its listing's calendar said: the rows of
 * as-salesmarketing/01-crm/property-availability.csv in agentsiam-consulting, and what they say
 * about one stay.
 *
 * Availability belongs to the house, not to one renter (Paul, 07/12/2026), so an answer given
 * while asking for one renter's dates is read for every renter after. Rows are only ever
 * added. For each night the newest answer that covers it is the one read, so a later "free"
 * overrides an earlier "booked" for the same nights and the earlier row stays as history.
 *
 * The rules, approved by Paul on 07/12/2026 with the plan:
 * - a `booked` answer holds until its dates pass;
 * - a `free` answer is current for FREE_CURRENT_DAYS from the day it was given, and reads as
 *   needing a recheck after that;
 * - a booking on any night of a stay makes the house unavailable for that stay.
 *
 * Houses in Beds24 never appear here: Beds24 is their calendar, and they are not pool rows.
 *
 * Pure, so a page, the ranking, the agent API and the tests read it alike. Today is passed in.
 */

import { addDaysIso, daysBetween, isRealDay, proseDate } from "./dates";
import { CONTACT_CHANNELS } from "./types";

export const AVAILABILITY_STATES = ["booked", "free"] as const;
export const AVAILABILITY_SOURCES = ["owner", "listing calendar"] as const;
export const AVAILABILITY_CHANNELS = CONTACT_CHANNELS;

/** How many days a "free" answer stays current. */
export const FREE_CURRENT_DAYS = 7;

/** The file's columns, in order. */
export const AVAILABILITY_COLUMNS = [
  "availability_id",
  "property_id",
  "from_date",
  "to_date",
  "state",
  "source",
  "channel",
  "told_on",
  "recorded_by",
  "note",
] as const;

export type AvailabilityEntry = Record<(typeof AVAILABILITY_COLUMNS)[number], string>;

/** What a person or an agent sends to add one answer. The id and recorded_by are the store's. */
export type AvailabilityInput = Omit<AvailabilityEntry, "availability_id" | "recorded_by">;

const LIMITS = { channel: 40, note: 600 };
const PROPERTY = /^P-\d{4,}$/;
/** The longest range one answer may cover, and the longest stay checked night by night. */
const MAX_NIGHTS = 400;

/** The input as text fields, trimmed, from whatever a request carried. */
export function availabilityInput(body: Record<string, unknown>): AvailabilityInput {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  return {
    property_id: text(body.property_id),
    from_date: text(body.from_date),
    to_date: text(body.to_date),
    state: text(body.state),
    source: text(body.source) || "owner",
    channel: text(body.channel),
    told_on: text(body.told_on),
    note: text(body.note),
  };
}

/** Why an answer cannot be added, in words a person can act on, or null. */
export function availabilityInputProblem(input: AvailabilityInput, today: string): string | null {
  if (!PROPERTY.test(input.property_id)) return "property_id must be a pool row, such as P-0015.";
  if (!isRealDay(input.from_date)) return "from_date must be the first night, as YYYY-MM-DD.";
  if (!isRealDay(input.to_date)) return "to_date must be the check-out day, as YYYY-MM-DD.";
  const nights = daysBetween(input.from_date, input.to_date) ?? 0;
  if (nights < 1) return "to_date is the check-out day, so it must be after from_date.";
  if (nights > MAX_NIGHTS) return `One answer covers at most ${MAX_NIGHTS} nights; add a row per range the owner gave.`;
  if (!(AVAILABILITY_STATES as readonly string[]).includes(input.state)) {
    return `state must be ${AVAILABILITY_STATES.join(" or ")}.`;
  }
  if (!(AVAILABILITY_SOURCES as readonly string[]).includes(input.source)) {
    return `source must be ${AVAILABILITY_SOURCES.join(" or ")}.`;
  }
  if (input.channel && !(AVAILABILITY_CHANNELS as readonly string[]).includes(input.channel)) {
    return `channel must be one of ${AVAILABILITY_CHANNELS.join(", ")}, or blank when nobody knows.`;
  }
  if (input.channel.length > LIMITS.channel) return "channel is too long.";
  if (!isRealDay(input.told_on)) return "told_on must be the day the answer was given, as YYYY-MM-DD.";
  if ((daysBetween(today, input.told_on) ?? 0) > 0) return "told_on cannot be after today.";
  if (input.note.length > LIMITS.note) return `note is longer than ${LIMITS.note} characters.`;
  return null;
}

/** A row that can be read: a real range and a known state. A hand edit that breaks one is
 * left out of every verdict and listed by the page as unreadable. */
export function isReadable(entry: AvailabilityEntry): boolean {
  return (
    PROPERTY.test(entry.property_id ?? "") &&
    isRealDay(entry.from_date ?? "") &&
    isRealDay(entry.to_date ?? "") &&
    (daysBetween(entry.from_date, entry.to_date) ?? 0) >= 1 &&
    (AVAILABILITY_STATES as readonly string[]).includes(entry.state ?? "") &&
    isRealDay(entry.told_on ?? "")
  );
}

/** Newest first: by the day it was said, then by the order it was added. */
function newestFirst(a: AvailabilityEntry, b: AvailabilityEntry): number {
  if (a.told_on !== b.told_on) return a.told_on < b.told_on ? 1 : -1;
  return a.availability_id < b.availability_id ? 1 : a.availability_id > b.availability_id ? -1 : 0;
}

/** One house's answers, newest first, unreadable rows left out. */
export function entriesOf(entries: AvailabilityEntry[], propertyId: string): AvailabilityEntry[] {
  return entries.filter((entry) => entry.property_id === propertyId && isReadable(entry)).sort(newestFirst);
}

/** "Booked 31/12/2026 to 02/01/2027", the check-out day as the end. */
export function rangeWords(entry: AvailabilityEntry): string {
  const state = entry.state === "booked" ? "Booked" : "Free";
  return `${state} ${proseDate(entry.from_date)} to ${proseDate(entry.to_date)}`;
}

/** Who said it, how and when: "owner, LINE, told 06/12/2026". */
export function toldWords(entry: AvailabilityEntry): string {
  return [entry.source, entry.channel, `told ${proseDate(entry.told_on)}`].filter(Boolean).join(", ");
}

/** Whether the range is over: its check-out day is today or earlier. */
export function isPast(entry: AvailabilityEntry, today: string): boolean {
  return (daysBetween(today, entry.to_date) ?? 1) <= 0;
}

/** Whether a "free" answer is still current on `today`. */
export function isCurrentFree(entry: AvailabilityEntry, today: string): boolean {
  return entry.state === "free" && (daysBetween(entry.told_on, today) ?? Infinity) <= FREE_CURRENT_DAYS;
}

export type AvailabilityVerdict = {
  /** booked: some night is booked. free: every night free, by current answers. recheck: every
   * night free, but an answer is older than FREE_CURRENT_DAYS. unknown: some night has no answer. */
  state: "booked" | "free" | "recheck" | "unknown";
  /** One line saying why, with the answer it rests on. */
  says: string;
  /** The answer the verdict rests on: the booking, or the oldest free answer. */
  entry: AvailabilityEntry | null;
};

const UNKNOWN: AvailabilityVerdict = { state: "unknown", says: "no answer on record for these dates", entry: null };

/**
 * What the record says about one house for a stay from `checkIn` to `checkOut` (the check-out
 * day, not a night). Night by night, the newest answer covering that night is read.
 */
export function verdictFor(
  entries: AvailabilityEntry[],
  propertyId: string,
  checkIn: string,
  checkOut: string,
  today: string,
): AvailabilityVerdict {
  const nights = daysBetween(checkIn, checkOut);
  if (nights === null || nights < 1) return { ...UNKNOWN, says: "no exact dates to check" };
  const own = entriesOf(entries, propertyId);
  if (own.length === 0) return UNKNOWN;

  let oldestFree: AvailabilityEntry | null = null;
  let unanswered = 0;
  for (let index = 0; index < Math.min(nights, MAX_NIGHTS); index += 1) {
    const night = addDaysIso(checkIn, index);
    const answer = own.find((entry) => entry.from_date <= night && night < entry.to_date);
    if (!answer) {
      unanswered += 1;
      continue;
    }
    if (answer.state === "booked") {
      return { state: "booked", says: `${rangeWords(answer)} (${toldWords(answer)})`, entry: answer };
    }
    if (!oldestFree || answer.told_on < oldestFree.told_on) oldestFree = answer;
  }
  if (unanswered > 0 || !oldestFree) {
    return oldestFree
      ? { state: "unknown", says: `free for some of these nights only (${toldWords(oldestFree)}); ask about the rest`, entry: oldestFree }
      : UNKNOWN;
  }
  if (isCurrentFree(oldestFree, today)) {
    return { state: "free", says: `free for these dates (${toldWords(oldestFree)})`, entry: oldestFree };
  }
  return {
    state: "recheck",
    says: `free as of ${proseDate(oldestFree.told_on)}, recheck (${toldWords(oldestFree)})`,
    entry: oldestFree,
  };
}
