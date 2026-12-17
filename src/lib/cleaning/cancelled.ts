import { acceptedBy, dropAccepted, withAnswers } from "./accept";
import { scheduleFor } from "./assign";
import { addDays, propertyFromSlug, todayInBangkok, visitSlug, type TeamDocument } from "./document";
import { forgetAhead, pastVisits } from "./history";
import { cancelledKey, getJson, set } from "./store";
import { dayWordsOf } from "./thai-date";

/**
 * The cleans she had accepted that are no longer hers, until she says she knows, and after.
 *
 * Paul, 16/12/2026: a clean somebody accepted cannot just disappear. They are freelancers who turn
 * other work down for it, so the cleaner and the laundry person each acknowledge a cancellation,
 * and can look it up afterwards. Until then a cancelled booking took the clean off her phone at the
 * next publish with nothing said.
 *
 * **Nobody has to report a cancellation.** It is worked out: a clean she said yes to, still ahead of
 * her, that is not on her schedule. That covers a cancelled booking, a booking that moved to other
 * dates, whose new date also reaches her as new work, and a clean Paul gave to somebody else. A
 * clean she had not answered, or had turned down, was never in her plans and goes quietly.
 *
 * **A clean that comes back is not cancelled.** A run that left a house out and the run that put it
 * right give her back the same clean: the row goes, and her yes still stands unless she had already
 * acknowledged losing it, when she is asked again. **She is also asked again when LINE had told her**,
 * because she may have read that message and taken other work without opening the app.
 *
 * **Written down before its day passes**, because after it a clean that was cancelled and a clean
 * that was done look the same. Her own screens, Paul's board and a nightly job all call
 * `syncCancelled`, so one of them has by then whether or not she opened the app.
 */

export type Cancelled = {
  slug: string;
  date: string;
  time: string;
  /** The day as the skill rendered it, or composed in the skill's own words. Empty when neither. */
  label: string;
  house: string;
  acceptedAt: string;
  /** When this app found it gone, ISO. */
  at: string;
  /** When she said she knows, ISO, or null. */
  seenAt: string | null;
  /** When LINE accepted the message telling her, ISO. src/lib/cleaning/line.ts. */
  toldAt?: string;
  /** Why the last attempt to tell her did not go, in words for Paul's board. */
  tellError?: string;
};

const CANCELLED_TTL = 60 * 60 * 24 * 400;
/** The same as her past cleans: long enough to settle last month. */
const KEPT_DAYS = 90;

async function read(person: string): Promise<Cancelled[]> {
  const record = (await getJson(cancelledKey(person))) as { rows?: unknown } | null;
  return Array.isArray(record?.rows) ? (record.rows as Cancelled[]) : [];
}

async function write(person: string, rows: Cancelled[]): Promise<void> {
  const floor = addDays(todayInBangkok(), -KEPT_DAYS);
  const kept = rows.filter((one) => one.date >= floor).sort((a, b) => a.slug.localeCompare(b.slug));
  await set(cancelledKey(person), JSON.stringify({ rows: kept }), CANCELLED_TTL);
}

/**
 * Whether a clean missing from this schedule was cancelled rather than done.
 *
 * A day ahead, yes. Today, only when the schedule was published before the clean was due to start:
 * a run in the afternoon may leave out the clean she did at noon.
 */
function wasAhead(date: string, time: string, document: TeamDocument, today: string): boolean {
  if (date !== today) return date > today;
  const start = Date.parse(`${date}T${time.replace(".", ":").padStart(5, "0")}:00+07:00`);
  const built = Date.parse(document.built_at ?? "");
  return Number.isFinite(start) && Number.isFinite(built) && built < start;
}

/** Her cancelled cleans, brought up to date with her schedule as it stands now. */
export async function syncCancelled(person: string): Promise<Cancelled[]> {
  const gone: string[] = [];
  const rows = await withAnswers(person, async () => {
    const before = await read(person);
    // No schedule at all is one that expired or was never published, not a month of cancellations.
    const document = await scheduleFor(person);
    if (!document) return before;

    const today = todayInBangkok();
    const live = new Set(document.visits.map(visitSlug));
    for (const one of before) {
      if (live.has(one.slug) && one.toldAt) await dropAccepted(person, one.slug);
    }
    const after = new Map(before.filter((one) => !live.has(one.slug)).map((one) => [one.slug, one]));
    const lost = (await acceptedBy(person)).filter((one) => {
      if (live.has(one.slug) || !wasAhead(one.date, one.time, document, today)) return false;
      const known = after.get(one.slug);
      return !known || (known.seenAt !== null && one.at > known.seenAt);
    });
    if (lost.length > 0) {
      const ledger = new Map((await pastVisits(person)).map((one) => [one.slug, one]));
      const words = dayWordsOf(document);
      for (const one of lost) {
        const kept = ledger.get(one.slug);
        const property = propertyFromSlug(one.slug);
        after.set(one.slug, {
          slug: one.slug,
          date: one.date,
          time: one.time,
          label: (kept?.date === one.date ? kept.label : "") || words?.(one.date) || "",
          house: kept?.house || document.properties.find((house) => house.id === property)?.name || "",
          acceptedAt: one.at,
          at: new Date().toISOString(),
          seenAt: null,
        });
        gone.push(one.slug);
      }
    }
    const next = [...after.values()];
    if (lost.length > 0 || next.length !== before.length) await write(person, next);
    return next;
  });
  // Out of the ledger of cleans done, or it would turn into one when its day passes. Every screen
  // that lists her past cleans leaves the cancelled ones out as well, so a failure here shows nothing.
  for (const slug of gone) await forgetAhead(person, slug, todayInBangkok()).catch(() => {});
  return [...rows].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

/** The ones she has not said she knows about. */
export const unseen = (rows: Cancelled[]): Cancelled[] => rows.filter((one) => one.seenAt === null);

/** Write down what came of telling her, on the rows the message was about. */
export async function recordTold(person: string, slugs: string[], error: string | null): Promise<void> {
  await withAnswers(person, async () => {
    const rows = await read(person);
    await write(
      person,
      rows.map((one) => {
        if (!slugs.includes(one.slug)) return one;
        return error ? { ...one, tellError: error } : { ...one, toldAt: new Date().toISOString(), tellError: undefined };
      }),
    );
  });
}

/** She knows this one is cancelled. False when it is not one of hers. Tapping twice is once. */
export async function acknowledge(person: string, slug: string): Promise<boolean> {
  return withAnswers(person, async () => {
    const rows = await read(person);
    const row = rows.find((one) => one.slug === slug);
    if (!row) return false;
    if (row.seenAt) return true;
    await write(person, rows.map((one) => (one === row ? { ...row, seenAt: new Date().toISOString() } : one)));
    // Her yes goes with it, so the same clean coming back later is a question again.
    await dropAccepted(person, slug);
    return true;
  });
}
