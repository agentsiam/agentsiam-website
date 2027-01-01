import { CleaningStoreError, getJson, keysUnder, set, setIfAbsent, withLock } from "../cleaning/store";
import { MAX_ISSUE_PHOTOS, MAX_ISSUE_TEXT } from "./routes";

/**
 * The issue log: what went wrong at a house, who is fixing it, what it cost, and when it closed.
 *
 * **Kept for good, and read by the admin alone.** Paul, 16/12/2026, so there is a history for a
 * deposit dispute or a repair that keeps coming back. The one exception is the few fields
 * monthly.ts sends for the KPI count. So nothing here has an expiry, nothing
 * deletes an issue, and no route the team can reach reads one. The keys are under `guests:`
 * rather than `cleaning:` because `npm run cleaning:wipe` empties that prefix.
 *
 * An issue has its own id and carries the booking's, because one stay can have several. One
 * found in an empty house has no booking, and always has the property.
 *
 * **An issue that cannot be read is an error and not a gap.** A log that quietly shows one
 * fewer than it holds is wrong on the day somebody needs it.
 */

export type Issue = {
  id: string;
  property: number;
  booking: number | null;
  what: string;
  where: string;
  fixer: string;
  /** Whole baht, or null while nobody knows. */
  cost: number | null;
  /** Pathnames in the private store, under `issues/`. */
  photos: string[];
  /** The team's message it was logged from, so the same one is not logged twice. */
  source: string | null;
  at: string;
  by: string;
  closedAt: string | null;
};

const PREFIX = "guests:issue:";
export const ISSUE_ID = /^\d{13}-[a-z0-9]{6}$/;

const line = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export type Typed = Pick<Issue, "what" | "where" | "fixer" | "cost">;

/** What was typed, cleaned, or the sentence that says what is wrong with it. */
export function cleanIssue(sent: Record<string, unknown>): Typed | string {
  const what = typeof sent.what === "string" ? sent.what.replace(/\r\n/g, "\n").trim().slice(0, MAX_ISSUE_TEXT) : "";
  if (!what) return "Say what is wrong.";
  const typed = line(sent.cost, 12).replace(/,/g, "");
  if (typed && !/^\d{1,7}$/.test(typed)) return "The cost is whole baht, like 1500.";
  return { what, where: line(sent.where, 80), fixer: line(sent.fixer, 80), cost: typed ? Number(typed) : null };
}

async function read(id: string): Promise<Issue | null> {
  const stored = await getJson(`${PREFIX}${id}`);
  if (stored === null) return null;
  const one = stored as Issue;
  if (typeof stored !== "object" || typeof one.what !== "string" || typeof one.property !== "number") {
    throw new CleaningStoreError(`issue ${id} is not readable.`);
  }
  return { ...one, id };
}

/** Every issue, open ones first, then newest first. */
export async function listIssues(): Promise<Issue[]> {
  const ids = (await keysUnder(PREFIX)).map((key) => key.slice(PREFIX.length));
  const issues = await Promise.all(ids.map(read));
  return issues
    .filter((one): one is Issue => one !== null)
    .sort((a, b) => Number(a.closedAt !== null) - Number(b.closedAt !== null) || b.id.localeCompare(a.id));
}

export async function addIssue(
  issue: Typed & Pick<Issue, "property" | "booking" | "by"> & { photos?: string[]; source?: string },
): Promise<Issue> {
  const at = new Date();
  const id = `${at.getTime()}-${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`;
  const { property, booking, by, what, where, fixer, cost } = issue;
  const stored: Issue = {
    id, property, booking, by, what, where, fixer, cost,
    photos: (issue.photos ?? []).slice(0, MAX_ISSUE_PHOTOS),
    source: issue.source ?? null,
    at: at.toISOString(),
    closedAt: null,
  };
  await set(`${PREFIX}${id}`, JSON.stringify(stored));
  return stored;
}

/** Claim a team message for one issue, so two taps log it once. False when it is taken. */
export function claimSource(source: string): Promise<boolean> {
  return setIfAbsent(`guests:issue-claim:${source}`, "1", 60);
}

/** Change an issue. Who reported it, when, and its photographs stay as they were. */
export async function changeIssue(id: string, typed: Typed, closed: boolean): Promise<Issue | null> {
  if (!ISSUE_ID.test(id)) return null;
  return withLock(`issue:${id}`, async () => {
    const before = await read(id);
    if (!before) return null;
    const after: Issue = {
      ...before,
      what: typed.what, where: typed.where, fixer: typed.fixer, cost: typed.cost,
      closedAt: closed ? (before.closedAt ?? new Date().toISOString()) : null,
    };
    await set(`${PREFIX}${id}`, JSON.stringify(after));
    return after;
  });
}
