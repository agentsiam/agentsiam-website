/**
 * Day arithmetic on the ISO dates the CRM files hold, and the words the admin says them in.
 *
 * Pure, so a client component can use it as well as a page. Every date here is a calendar day
 * with no time and no zone: the files hold `YYYY-MM-DD`, the work queue judges what is due by
 * the day it is in Chiang Mai, and that day is passed in rather than read from a clock here,
 * so the server and the browser cannot disagree about it.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The day as a count of days since 1970, or null when it is not `YYYY-MM-DD` or is not a day
 * the calendar has. Date.UTC quietly rolls 2026-02-31 into March and 2026-13-01 into the next
 * year, so the parts are checked against what it made of them: a cell typed by hand can hold
 * either, and a page has to read it as "not a date" rather than as some other day.
 */
function epochDay(iso: string): number | null {
  const match = ISO_DAY.exec(iso.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  if (Number.isNaN(time)) return null;
  const made = new Date(time);
  if (made.getUTCFullYear() !== year || made.getUTCMonth() !== month - 1 || made.getUTCDate() !== day) {
    return null;
  }
  return Math.round(time / 86_400_000);
}

/** Whether a value is `YYYY-MM-DD` and a day the calendar has: 2026-02-28 is, 2026-02-31 is not. */
export function isRealDay(value: string): boolean {
  return epochDay(value) !== null;
}

function fromEpochDay(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`, negative when `to` is earlier. Null if either is not ISO. */
export function daysBetween(from: string, to: string): number | null {
  const a = epochDay(from);
  const b = epochDay(to);
  return a === null || b === null ? null : b - a;
}

/** The ISO day `days` after `iso`, or before it when negative. */
export function addDaysIso(iso: string, days: number): string {
  const day = epochDay(iso);
  if (day === null) throw new Error(`Not an ISO date: ${iso}`);
  return fromEpochDay(day + days);
}

/** The same day of the month `months` later, held to the month's last day, so 31 January plus
 * one month is the last day of February rather than a day in March. */
export function addMonthsIso(iso: string, months: number): string {
  const match = ISO_DAY.exec(iso.trim());
  if (!match || epochDay(iso) === null) throw new Error(`Not an ISO date: ${iso}`);
  const year = Number(match[1]);
  const month = Number(match[2]) - 1 + months;
  const target = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(Number(match[3]), lastDay));
  return target.toISOString().slice(0, 10);
}

/** Today as the day it is in Chiang Mai. For a client component; a page passes its own. */
export function bangkokToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** "today", "tomorrow", "in 3 days", "yesterday", "3 days ago". */
export function relativeDay(iso: string, today: string): string {
  const days = daysBetween(today, iso);
  if (days === null) return "";
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** How long ago a day was, for a contact already made: "today", "yesterday", "3 days ago".
 * A day after today has not happened yet, so it reads "in the future" rather than "today".
 * Empty when the value is not a real day. */
export function agoWords(iso: string, today: string): string {
  const days = daysBetween(iso, today);
  if (days === null) return "";
  if (days < 0) return "in the future";
  if (days === 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** An ISO day as the house prose format, DD/MM/YYYY. Anything else, an impossible day such as
 * 2026-13-01 included, comes back unchanged, so it cannot pass for a real one. */
export function proseDate(iso: string): string {
  const match = ISO_DAY.exec(iso.trim());
  return match && epochDay(iso) !== null ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

/** Every real ISO day inside a line of text written as DD/MM/YYYY, the rest left as it is: a
 * cell such as "2026-12-29 to 2027-01-05 (a few days either way)" reads in the house format
 * on screen while the file keeps ISO. */
export function proseDates(text: string): string {
  return text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (day) => proseDate(day));
}

/** The quick dates offered beside a next action date, worked out from today. */
export const RESCHEDULE_CHOICES: { label: string; from: (today: string) => string }[] = [
  { label: "Tomorrow", from: (today) => addDaysIso(today, 1) },
  { label: "In 3 days", from: (today) => addDaysIso(today, 3) },
  { label: "In a week", from: (today) => addDaysIso(today, 7) },
  { label: "In a month", from: (today) => addMonthsIso(today, 1) },
];
