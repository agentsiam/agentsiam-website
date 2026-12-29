import { getJson, set } from "./cleaning/store";

/**
 * What Guest Service Agent is waiting for a colleague to answer, for the admin's Today page.
 *
 * The agent sends its whole list at the end of each check and whenever a colleague has answered,
 * so a list always replaces the one before it: nothing here is ticked off by hand, and what is
 * done is gone from the next list. The answer itself is still given in Buzz. What goes on the list
 * and in which order is agentsiam-consulting's guest-service-jobs.md.
 *
 * **No guest name, passport detail or code.** The screen reads the name live from the booking.
 * The list goes a week after the last one was sent.
 */

export type GuestWait = {
  /** The Beds24 booking, or null when there is none, such as a mail nobody could match. */
  booking: number | null;
  /** The job, in the words of the table in guest-service-jobs.md. */
  job: string;
  /** What a colleague has to do. */
  what: string;
  /** Something is wrong, or a guest cannot get in. */
  urgent: boolean;
  /** When it was first on a list. */
  since: string;
};
export type GuestWaits = { at: string; items: GuestWait[] };

const KEY = "guests:waiting";
const KEPT_SECONDS = 7 * 86_400;
const MAX_ITEMS = 60;
const PASSPORT = /\b[A-Z]{1,2}\d{6,9}\b/;

/** The check runs every 3 hours; past this a list is old and the screen says so. */
export const LATE_AFTER_MS = 4 * 3_600_000;

const line = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** What was sent, cleaned, or the sentence that says what is wrong with it. */
export function cleanWaits(sent: unknown): Omit<GuestWait, "since">[] | string {
  if (!Array.isArray(sent)) return "Send { items: [...] }, empty when nothing is waiting.";
  if (sent.length > MAX_ITEMS) return `At most ${MAX_ITEMS} items.`;
  const items: Omit<GuestWait, "since">[] = [];
  for (const [index, value] of sent.entries()) {
    const one = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const says = (what: string) => `Item ${index + 1}: ${what}`;
    const booking = one.booking ?? null;
    if (booking !== null && !(Number.isInteger(booking) && (booking as number) > 0)) {
      return says("booking is the Beds24 booking id, a number, or left out.");
    }
    const job = line(one.job);
    const what = line(one.what);
    if (!job || job.length > 60) return says("job is needed, in at most 60 characters.");
    if (!what || what.length > 240) return says("what is needed, in at most 240 characters.");
    if (PASSPORT.test(`${job} ${what}`)) return says("a passport number never goes on this list.");
    items.push({ booking: booking as number | null, job, what, urgent: one.urgent === true });
  }
  return items;
}

/** The last list sent, or null when there is none. */
export async function readWaits(): Promise<GuestWaits | null> {
  return (await getJson(KEY)) as GuestWaits | null;
}

export async function saveWaits(items: Omit<GuestWait, "since">[], now = new Date()): Promise<GuestWaits> {
  // An old list that cannot be read costs its "since" times and nothing else.
  const before = await readWaits().catch(() => null);
  const at = now.toISOString();
  const waits: GuestWaits = {
    at,
    items: items.map((item) => ({
      ...item,
      since: before?.items.find((old) => old.booking === item.booking && old.job === item.job)?.since ?? at,
    })),
  };
  await set(KEY, JSON.stringify(waits), KEPT_SECONDS);
  return waits;
}
