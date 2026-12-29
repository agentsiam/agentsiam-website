import type { PoolProperty } from "./types";

/**
 * How many guests a pool house takes, for its page, its PDF, matching and the admin alike.
 *
 * The rule is `max_guests` in the CRM's fields.md in agentsiam-consulting (Paul, 28/12/2026): the
 * number the owner or a colleague gave always wins, and while there is none it is worked out from
 * the beds, two to a bed and one to a single. Change it there first. Pure, and used in the browser.
 */

export type GuestLimit = {
  /** Null when neither a number, beds nor bedrooms are on the row, or the number is unreadable. */
  guests: number | null;
  /** What it was worked out from, or "" when the row holds the number itself. */
  from: "" | "beds" | "bedrooms";
};

/** The people one bed counts for. A sofa bed, a pull-out and a floor mattress count for nobody. */
const SLEEPS: [RegExp, number][] = [
  [/^(single|twin)/, 1],
  [/^(king|queen|double|bunk|bed)/, 2],
];

export function guestLimit(row: Partial<Pick<PoolProperty, "max_guests" | "bed_setup" | "bedrooms">>): GuestLimit {
  const given = String(row.max_guests ?? "").trim();
  if (given && !/^unknown\b/i.test(given)) {
    return { guests: /^[1-9]\d?$/.test(given) ? Number(given) : null, from: "" };
  }
  const words = String(row.bed_setup ?? "").toLowerCase().replace(/\([^)]*\)/g, " ");
  let guests = 0;
  for (const [, count, kind] of words.matchAll(/(\d+)\s+(king|queen|double|single|twin|bunk|beds?\b)/g)) {
    guests += Number(count) * (SLEEPS.find(([pattern]) => pattern.test(kind))?.[1] ?? 0);
  }
  if (guests > 0) return { guests, from: "beds" };
  const rooms = String(row.bedrooms ?? "").trim().toLowerCase();
  const bedrooms = rooms === "studio" ? 1 : /^[1-9]\d?$/.test(rooms) ? Number(rooms) : 0;
  return bedrooms > 0 ? { guests: bedrooms * 2, from: "bedrooms" } : { guests: null, from: "" };
}
