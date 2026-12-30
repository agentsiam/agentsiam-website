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
 * An answer that was written down wrong is corrected (Paul, 28/12/2026): a new row names it in
 * `replaces`, and from then on the old one counts for nothing, whatever nights or day it gives.
 * A new row in the state `withdrawn` says only that: the old answer was a mistake, and nothing
 * takes its place. `standingAnswers` drops both, and the store reads the file through it.
 *
 * The rules, approved by Paul on 07/12/2026 with the plan:
 * - a `booked` answer holds until its dates pass;
 * - a `free` answer is current for FREE_CURRENT_DAYS from the day it was given, and reads as
 *   needing a recheck after that;
 * - a booking on any night of a stay makes the house unavailable for that stay.
 *
 * The answers are combined into one calendar per house (Paul, 26/12/2026), `periodsOf`, and
 * every reader uses it: the house's page, the guest lead's verdicts and the agent API. Two more
 * rules come with combining:
 * - a listing calendar that shows a night free never undoes the owner's booking, because owners
 *   take bookings the listing never sees. The night stays booked and is marked to ask about;
 * - a calendar check that found some nights blocked also saw the others free. Those nights are
 *   read from the stay the check's note names, so a cancelled booking stops counting at the
 *   next check.
 *
 * An owner's booking that ends says the house is free from that day (Paul, 30/12/2026): "booked
 * till 14 January" is a `to_date` of 15 January, and from the 15th the nights read as free after
 * the booking until another answer covers them. The owner has not confirmed them for a stay, so
 * they are asked. FREE_CURRENT_DAYS after the booking has ended it says nothing any more.
 *
 * `to_date` is blank when the owner gave no end ("free from 1 February onwards", Paul,
 * 26/12/2026). Such an answer runs until a newer one covers the nights.
 *
 * Houses in Beds24 never appear here: Beds24 is their calendar, and they are not pool rows.
 *
 * Pure, so a page, the ranking, the agent API and the tests read it alike. Today is passed in.
 */

import { addDaysIso, daysBetween, isRealDay, proseDate } from "./dates";
import { CONTACT_CHANNELS } from "./types";

export const AVAILABILITY_STATES = ["booked", "free"] as const;
/** The state of a row that only takes an earlier answer back. Never an answer itself. */
export const WITHDRAWN = "withdrawn";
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
  "replaces",
] as const;

/** `replaces` is the id of the answer this one corrects, blank or missing on every other row. */
export type AvailabilityEntry = Record<Exclude<(typeof AVAILABILITY_COLUMNS)[number], "replaces">, string> & {
  replaces?: string;
};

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
    replaces: text(body.replaces),
  };
}

/** The answers that still count: not corrected by a later row, and not a row that only takes
 * another back. */
export function standingAnswers(rows: AvailabilityEntry[]): AvailabilityEntry[] {
  const replaced = new Set(rows.map((row) => row.replaces).filter(Boolean));
  return rows.filter((row) => row.state !== WITHDRAWN && !replaced.has(row.availability_id));
}

/**
 * Why a correction cannot be made, or null, against every row of the file as it stands. The
 * answer it corrects must be the same house's and still count: two people correcting one answer
 * would otherwise leave two corrections standing.
 */
export function correctionProblem(input: AvailabilityInput, rows: AvailabilityEntry[]): string | null {
  if (!input.replaces) return null;
  const old = rows.find((row) => row.availability_id === input.replaces);
  if (!old || old.property_id !== input.property_id) return `${input.replaces} is not an answer about ${input.property_id}.`;
  if (!standingAnswers(rows).includes(old)) return `${input.replaces} was already corrected or taken back. Reload the page.`;
  // The form does not carry the old note over, so an empty one is not a difference.
  const same = (["from_date", "to_date", "state", "source", "channel", "told_on", "note"] as const).every(
    (column) => (old[column] ?? "").trim() === input[column] || (column === "note" && !input.note),
  );
  return same ? `Nothing is different from ${input.replaces}, so nothing was saved.` : null;
}

const MONTH =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
/** A date in words or figures: 31/12, 31/12/2026, 2026-12-31, 9 Jan, 1st of February, January 11th.
 * The month in figures has two digits, so "24/7" is not one. "may" in lower case is the verb. */
const DATE_IN_TEXT = [
  /(?<![\d/])\d{1,2}[/.](?:0[1-9]|1[0-2])(?:[/.]\d{2,4})?(?![\d/%])/,
  /(?<!\d)20\d{2}-\d{2}-\d{2}(?!\d)/,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b`),
  new RegExp(`\\b${MONTH} \\d{1,2}(?:st|nd|rd|th)?\\b`),
];
const MONTHS_LOWER = /\b(january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/g;

/**
 * Whether a note repeats a date. The dates of an answer have their own columns, and a copy in the
 * note is the one nobody corrects (Paul, 28/12/2026). A file's path or a web address may hold one.
 */
export function noteHoldsDate(note: string): boolean {
  const words = note
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\S+\.(?:png|jpe?g|webp|heic|pdf)\b/gi, " ")
    .replace(MONTHS_LOWER, (month) => month[0].toUpperCase() + month.slice(1));
  return DATE_IN_TEXT.some((pattern) => pattern.test(words));
}

/** Why an answer cannot be added, in words a person can act on, or null. */
export function availabilityInputProblem(input: AvailabilityInput, today: string): string | null {
  if (!PROPERTY.test(input.property_id)) return "property_id must be a pool row, such as P-0015.";
  if (!isRealDay(input.from_date)) return "from_date must be the first night, as YYYY-MM-DD.";
  if (input.to_date) {
    if (!isRealDay(input.to_date)) return "to_date must be the check-out day, as YYYY-MM-DD, or blank when no end was given.";
    const nights = daysBetween(input.from_date, input.to_date) ?? 0;
    if (nights < 1) return "to_date is the check-out day, so it must be after from_date.";
    if (nights > MAX_NIGHTS) return `One answer covers at most ${MAX_NIGHTS} nights; add a row per range the owner gave.`;
  }
  if (input.state === WITHDRAWN) {
    if (!input.replaces) return "replaces must name the answer being taken back, such as AV-0101.";
  } else if (!(AVAILABILITY_STATES as readonly string[]).includes(input.state)) {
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
  // The calendar check's own note names the stay it read, which `claimsOf` needs and no column holds.
  if (!READ_FOR_STAY.test(input.note) && noteHoldsDate(input.note)) {
    return "The note has a date in it. Dates go in the date fields only, so take it out of the note. The note is for what has no field here, such as where the screenshot is.";
  }
  return null;
}

/** A row that can be read: a real range and a known state. A hand edit that breaks one is
 * left out of every verdict and listed by the page as unreadable. */
export function isReadable(entry: AvailabilityEntry): boolean {
  return (
    PROPERTY.test(entry.property_id ?? "") &&
    isRealDay(entry.from_date ?? "") &&
    (!entry.to_date || (isRealDay(entry.to_date) && (daysBetween(entry.from_date, entry.to_date) ?? 0) >= 1)) &&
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

/** "31/12/2026 to 02/01/2027", the check-out day as the end, or "01/02/2027 onwards". */
export function spanWords(from: string, to: string): string {
  return to ? `${proseDate(from)} to ${proseDate(to)}` : `${proseDate(from)} onwards`;
}

/** "Booked 31/12/2026 to 02/01/2027". */
export function rangeWords(entry: AvailabilityEntry): string {
  const state = entry.state === "booked" ? "Booked" : "Free";
  return `${state} ${spanWords(entry.from_date, entry.to_date)}`;
}

/** Who said it, how and when: "owner, LINE, told 06/12/2026". */
export function toldWords(entry: AvailabilityEntry): string {
  return [entry.source, entry.channel, `told ${proseDate(entry.told_on)}`].filter(Boolean).join(", ");
}

/** Whether a "free" answer is still current on `today`. */
export function isCurrentFree(entry: AvailabilityEntry, today: string): boolean {
  return entry.state === "free" && isRecent(entry, today);
}

function isRecent(entry: AvailabilityEntry, today: string): boolean {
  return (daysBetween(entry.told_on, today) ?? Infinity) <= FREE_CURRENT_DAYS;
}

/* ---------------------------------------------------------------------------------------
 * One calendar per house, out of every answer.
 * ------------------------------------------------------------------------------------- */

/** How one night reads. free: the owner said so within FREE_CURRENT_DAYS. listing: only the
 * listing's calendar said so, as recently. after: nobody spoke of it, and the owner's booking
 * before it has ended. recheck: said free, but longer ago. unknown: nobody
 * has said. */
export type NightKind = "booked" | "free" | "listing" | "after" | "recheck" | "unknown";

export type AvailabilityPeriod = {
  kind: NightKind;
  /** The first night. */
  from: string;
  /** The check-out day. Blank on a last period that has no end. */
  to: string;
  /** The answers these nights rest on, newest first. */
  entries: AvailabilityEntry[];
  /** Nights in a booked period that the listing's calendar has since shown free. */
  listingOpen: { from: string; to: string }[];
};

/** The part of a calendar check's note that names the stay it read. airbnb-calendar.ts writes
 * it with `readForStay`, so the writer and the reader cannot drift apart. */
const READ_FOR_STAY = /Read for a stay (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})/;

export function readForStay(checkIn: string, checkOut: string): string {
  return `Read for a stay ${checkIn} to ${checkOut}`;
}

/** Later than any day a file holds: where an answer with no end stops. */
const NO_END = "9999-12-31";

type Claim = { from: string; to: string; state: "booked" | "free"; entry: AvailabilityEntry };
type Night = { kind: NightKind; entry: AvailabilityEntry | null; listingOpen: boolean };

const isOwners = (entry: AvailabilityEntry) => entry.source !== "listing calendar";
const covers = (range: { from: string; to: string }, night: string) => range.from <= night && night < range.to;

/** One house's answers as claims about nights, newest first: each row as written, plus the
 * nights a calendar check read and did not find blocked. */
function claimsOf(own: AvailabilityEntry[]): Claim[] {
  const claims: Claim[] = own.map((entry) => ({
    from: entry.from_date,
    to: entry.to_date || NO_END,
    state: entry.state as Claim["state"],
    entry,
  }));
  for (const entry of own) {
    if (isOwners(entry) || entry.state !== "booked") continue;
    const stay = READ_FOR_STAY.exec(entry.note ?? "");
    if (!stay || !isRealDay(stay[1]) || !isRealDay(stay[2])) continue;
    claims.push({ from: stay[1], to: stay[2], state: "free", entry });
  }
  // Within one day every blocked night stands over that day's free ones: a check does not write
  // again a row it already added the same day, so the second check's rows can look incomplete.
  const rank = (claim: Claim) => (claim.state === "free" && claim.entry.state === "booked" ? 1 : 0);
  return claims.sort((a, b) =>
    a.entry.told_on !== b.entry.told_on
      ? a.entry.told_on < b.entry.told_on
        ? 1
        : -1
      : rank(a) - rank(b) || newestFirst(a.entry, b.entry),
  );
}

/** The owner's booking that ended last before `night`, when nothing the owner said since ends
 * later. Null once that booking is FREE_CURRENT_DAYS past. */
function bookingBefore(claims: Claim[], night: string, today: string): AvailabilityEntry | null {
  let last: Claim | null = null;
  for (const claim of claims) {
    if (isOwners(claim.entry) && claim.to <= night && (!last || claim.to > last.to)) last = claim;
  }
  if (last?.state !== "booked") return null;
  return (daysBetween(last.to, today) ?? 0) <= FREE_CURRENT_DAYS ? last.entry : null;
}

function readNight(claims: Claim[], night: string, today: string): Night {
  const said = claims.filter((claim) => covers(claim, night));
  const newest = said[0];
  if (!newest) {
    const booking = bookingBefore(claims, night, today);
    return { kind: booking ? "after" : "unknown", entry: booking, listingOpen: false };
  }
  if (newest.state === "booked") return { kind: "booked", entry: newest.entry, listingOpen: false };
  const free = (claim: Claim): Night => ({
    kind: !isRecent(claim.entry, today) ? "recheck" : isOwners(claim.entry) ? "free" : "listing",
    entry: claim.entry,
    listingOpen: false,
  });
  if (isOwners(newest.entry)) return free(newest);
  // The listing shows it free. The owner's own word about the night is worth more.
  const index = said.findIndex((claim) => isOwners(claim.entry));
  const owners = said[index];
  if (owners?.state === "booked") return { kind: "booked", entry: owners.entry, listingOpen: true };
  const blockedSince = said.slice(0, Math.max(index, 0)).some((claim) => claim.state === "booked");
  if (owners && !blockedSince && isRecent(owners.entry, today)) return free(owners);
  return free(newest);
}

function periodsBetween(own: AvailabilityEntry[], from: string, to: string, today: string): AvailabilityPeriod[] {
  const claims = claimsOf(own);
  const periods: AvailabilityPeriod[] = [];
  for (let night = from; night < to; night = addDaysIso(night, 1)) {
    const read = readNight(claims, night, today);
    const next = addDaysIso(night, 1);
    let period = periods[periods.length - 1];
    if (period?.kind === read.kind) period.to = next;
    else {
      period = { kind: read.kind, from: night, to: next, entries: [], listingOpen: [] };
      periods.push(period);
    }
    if (read.entry && !period.entries.includes(read.entry)) period.entries.push(read.entry);
    if (read.listingOpen) {
      const open = period.listingOpen[period.listingOpen.length - 1];
      if (open?.to === night) open.to = next;
      else period.listingOpen.push({ from: night, to: next });
    }
  }
  for (const period of periods) period.entries.sort(newestFirst);
  return periods;
}

/** The day from which nothing changes any more, `floor` when that is earlier: the last end any
 * claim gives, or the start of one that has no end. */
function lastDay(own: AvailabilityEntry[], floor: string): string {
  return claimsOf(own).reduce((last, claim) => {
    const day = claim.to === NO_END ? claim.from : claim.to;
    return day > last ? day : last;
  }, floor);
}

/** Every period from `from` on. An answer with no end leaves the last one open. */
function allPeriods(own: AvailabilityEntry[], from: string, today: string): AvailabilityPeriod[] {
  const last = lastDay(own, from);
  // One night past the last change stands for all the nights after it.
  const periods = periodsBetween(own, from, addDaysIso(last, 1), today);
  const tail = periods[periods.length - 1];
  if (tail.kind !== "unknown") {
    tail.to = "";
    const open = tail.listingOpen[tail.listingOpen.length - 1];
    if (open && open.to > last) open.to = "";
  } else if (tail.from === last) periods.pop();
  else tail.to = last;
  return periods;
}

/**
 * One house's calendar from `today` on, every answer combined: periods in order, back to back,
 * ending on the last night anyone has spoken of, or open when an answer has no end. Nights already past are not in it. Empty when
 * nothing on record reaches today.
 */
export function periodsOf(entries: AvailabilityEntry[], propertyId: string, today: string): AvailabilityPeriod[] {
  const own = entriesOf(entries, propertyId);
  return allPeriods(own, today, today);
}

const KIND_WORDS: Record<NightKind, string> = {
  booked: "Booked",
  free: "Free",
  listing: "Free on the listing, ask the owner",
  after: "Free after the booking, ask the owner",
  recheck: "Was free, recheck",
  unknown: "Not known, ask",
};

/** What a period's nights are, in the words every page uses. */
export function kindWords(kind: NightKind): string {
  return KIND_WORDS[kind];
}

/** Who a period rests on: each source once, with the day that matters. For a booking that is
 * the latest time it was said; for free nights the oldest, since that one goes stale first. */
export function sourcesWords(period: AvailabilityPeriod): string {
  const bySource = new Map<string, AvailabilityEntry>();
  for (const entry of period.entries) {
    const key = `${entry.source} ${entry.channel}`;
    if (!bySource.has(key) || period.kind !== "booked") bySource.set(key, entry);
  }
  return [...bySource.values()].map(toldWords).join("; ");
}

/** The house's calendar in one line, for the top of its page: where it stands today and what
 * comes next. */
export function headline(periods: AvailabilityPeriod[]): string {
  const [now, next] = periods;
  if (!now) return "no current answer";
  if (!now.to) return `${KIND_WORDS[now.kind]}, no end date given`;
  const until = proseDate(now.to);
  if (now.kind === "unknown") {
    return next ? `Not known until ${until}, then ${KIND_WORDS[next.kind].toLowerCase()}` : "no current answer";
  }
  const first = `${KIND_WORDS[now.kind]}, to ${until}`;
  if (now.kind !== "booked") return first;
  if (next?.kind === "after") return `Booked, free from ${until}, ask the owner`;
  return `Booked to ${until}, then ${next ? KIND_WORDS[next.kind].toLowerCase() : "not known"}`;
}

/**
 * The longest run of nights nobody has said are booked, out of what is on record: free, free on
 * the listing, free after a booking, or free when last asked. `to` is blank when it has no end, which beats any
 * length. `only` says there is no other. Null when there is none.
 */
export function longestOpening(periods: AvailabilityPeriod[]): { from: string; to: string; only: boolean } | null {
  const runs: { from: string; to: string }[] = [];
  for (const { kind, from, to } of periods) {
    if (kind === "booked" || kind === "unknown") continue;
    const last = runs[runs.length - 1];
    if (last?.to === from) last.to = to;
    else runs.push({ from, to });
  }
  const length = (run: { from: string; to: string }) => daysBetween(run.from, run.to || NO_END) ?? 0;
  const [first, ...rest] = runs;
  if (!first) return null;
  const longest = rest.reduce((best, run) => (length(run) > length(best) ? run : best), first);
  return { ...longest, only: rest.length === 0 };
}

export type AvailabilityVerdict = {
  /** booked: some night is booked. free: every night free, by current answers. recheck: every
   * night free, but an answer is older than FREE_CURRENT_DAYS. unknown: some night has no answer. */
  state: "booked" | "free" | "recheck" | "unknown";
  /** One line saying why, with the answers it rests on. */
  says: string;
  /** Set when free or recheck: whether the owner said so for every night. False when a night rests on the
   * listing's calendar, or on a booking that ends before it. */
  byOwner?: boolean;
};

const UNKNOWN: AvailabilityVerdict = { state: "unknown", says: "no answer on record for these dates" };

/**
 * What the combined calendar says about one house for a stay from `checkIn` to `checkOut` (the
 * check-out day, not a night).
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
  const end = nights > MAX_NIGHTS ? addDaysIso(checkIn, MAX_NIGHTS) : checkOut;
  const stay = periodsBetween(own, checkIn, end, today);

  const booked = stay.find((period) => period.kind === "booked");
  if (booked) {
    // Said whole, not cut to the stay: a renter who can move is helped by when it ends.
    const start = checkIn < today ? checkIn : today;
    const whole =
      allPeriods(own, start, today).find(
        (period) => period.kind === "booked" && covers({ from: period.from, to: period.to || NO_END }, booked.from),
      ) ?? booked;
    const open = whole.listingOpen.length > 0 ? ", though the listing shows some of it free: ask the owner" : "";
    return { state: "booked", says: `Booked ${spanWords(whole.from, whole.to)} (${sourcesWords(whole)})${open}` };
  }
  const answered = stay.filter((period) => period.kind !== "unknown");
  if (answered.length === 0) return UNKNOWN;
  const sources = sourcesWords({
    ...answered[0],
    entries: answered.flatMap((period) => period.entries).sort(newestFirst),
  });
  if (answered.length < stay.length) {
    return { state: "unknown", says: `free for some of these nights only (${sources}); ask about the rest` };
  }
  if (answered.some((period) => period.kind === "recheck")) {
    const byOwner = answered.every((period) => period.kind !== "after" && period.entries.every(isOwners));
    return { state: "recheck", says: `was free for these dates, recheck (${sources})`, byOwner };
  }
  if (answered.some((period) => period.kind === "after")) {
    return { state: "free", says: `free after the booking before it, not confirmed by the owner for these dates (${sources})`, byOwner: false };
  }
  return answered.some((period) => period.kind === "listing")
    ? { state: "free", says: `free on the listing's calendar, not confirmed by the owner (${sources})`, byOwner: false }
    : { state: "free", says: `free for these dates (${sources})`, byOwner: true };
}
