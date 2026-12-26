/**
 * A pool house's Airbnb calendar, read the way the listing page reads it, so an agent can say
 * whether a house is free for a renter's dates without a person opening the listing
 * (Paul, 12/12/2026).
 *
 * Airbnb's listing page fetches its calendar from a public query, `PdpAvailabilityCalendar`,
 * with the web key the page itself carries. No login, no browser: one request returns every
 * night of up to twelve months, each one available or not. What it does not return is the
 * price (every night's price is empty), so rent still comes from the owner.
 *
 * What the calendar can and cannot say:
 * - a night that is not available is booked, closed by the owner, or inside the listing's
 *   notice window (today and tomorrow, typically). The file has only `booked` and `free`, so it
 *   is recorded as booked and the note says it was blocked on Airbnb;
 * - a free night is free on Airbnb only. A direct booking, or another platform not synced to
 *   Airbnb, does not show, which is why the renter is told "free, confirming with the owner";
 * - the listing's own minimum stay and check-in days do not stop a stay through AgentSiam, so
 *   they are reported, never read as booked.
 *
 * Airbnb changes the query's hash without notice. When it does, every check fails with
 * `changed`, the agent falls back to asking the owner, and the new hash goes in
 * AIRBNB_CALENDAR_QUERY_HASH without a code change.
 *
 * The reading is pure and tested (scripts/test-airbnb-calendar.mjs); only fetchAirbnbCalendar
 * touches the network.
 */

import { rangeWords, readForStay, toldWords, type AvailabilityEntry, type AvailabilityInput } from "./availability";
import { addDaysIso, daysBetween, isRealDay, proseDate } from "./dates";
import type { PoolProperty } from "./types";

/** The hash of the calendar query as Airbnb's own pages sent it on 12/12/2026. */
const DEFAULT_QUERY_HASH = "8f08e03c7bd16fcad3c92a3592c19a8b559a0d0855a84028d1163d4733ed9ade";
/** The key in the `api_config` of every public Airbnb page. Not a secret and not ours. */
const DEFAULT_WEB_KEY = "d306zoyjsyarp7ifhu67rjxn52tv0t20";
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
/** Airbnb answers at most twelve months in one request. */
export const MAX_MONTHS = 12;
const TIMEOUT_MS = 15_000;

/** The pool row's cells an Airbnb link is found in: where sourcing has been writing it.
 * `airbnb_url` is where the link belongs; the rest are read for rows written before it existed.
 * Not the contact cell: a pool row holds no contact details of its own, and every link that
 * sat there was already in `airbnb_url`. */
const LINK_COLUMNS = ["airbnb_url", "source", "notes"] as const;
const LISTING_LINK = /airbnb\.[a-z.]+\/rooms\/(?:plus\/)?(\d{5,})/i;

/** The Airbnb listing id in a pool row's link, or null when it has none. */
export function airbnbListingId(house: Partial<Pick<PoolProperty, (typeof LINK_COLUMNS)[number]>>): string | null {
  for (const column of LINK_COLUMNS) {
    const match = LISTING_LINK.exec(house[column] ?? "");
    if (match) return match[1];
  }
  return null;
}

export function listingUrl(listingId: string): string {
  return `https://www.airbnb.com/rooms/${listingId}`;
}

export type CalendarDay = {
  date: string;
  available: boolean;
  availableForCheckin: boolean;
  availableForCheckout: boolean;
  minNights: number | null;
};

export type CalendarFailure = "changed" | "refused" | "unreachable" | "not_found";

export class AirbnbCalendarError extends Error {
  constructor(
    readonly kind: CalendarFailure,
    message: string,
  ) {
    super(message);
  }
}

/** The first month and the number of months that cover a stay, `checkOut` included, capped
 * at what one request returns. */
export function monthsFor(checkIn: string, checkOut: string): { year: number; month: number; count: number } {
  const [year, month] = checkIn.split("-").map(Number);
  const [outYear, outMonth] = checkOut.split("-").map(Number);
  const count = (outYear - year) * 12 + (outMonth - month) + 1;
  return { year, month, count: Math.max(1, Math.min(MAX_MONTHS, count)) };
}

/**
 * The days in Airbnb's answer, or an AirbnbCalendarError. An answer whose shape is not the one
 * this reads means Airbnb changed the query: said as `changed`, never read as "nothing booked".
 */
export function readCalendarResponse(json: unknown): CalendarDay[] {
  const record = json as {
    errors?: { message?: string }[];
    data?: { merlin?: { pdpAvailabilityCalendar?: { calendarMonths?: { days?: unknown[] }[] } | null } };
  } | null;
  if (record?.errors?.length) {
    const said = record.errors.map((error) => error.message ?? "").join("; ");
    if (/persisted ?query/i.test(said)) {
      throw new AirbnbCalendarError("changed", `Airbnb no longer knows the calendar query (${said}).`);
    }
    throw new AirbnbCalendarError("refused", `Airbnb answered with an error: ${said.slice(0, 200)}`);
  }
  const months = record?.data?.merlin?.pdpAvailabilityCalendar?.calendarMonths;
  if (!Array.isArray(months)) {
    if (record?.data?.merlin && record.data.merlin.pdpAvailabilityCalendar === null) {
      throw new AirbnbCalendarError("not_found", "Airbnb has no calendar for that listing; it may have been taken down.");
    }
    throw new AirbnbCalendarError("changed", "Airbnb's calendar answer is not in the shape this reads.");
  }
  const days: CalendarDay[] = [];
  for (const month of months) {
    for (const raw of month.days ?? []) {
      const day = raw as Record<string, unknown>;
      if (typeof day.calendarDate !== "string" || !isRealDay(day.calendarDate) || typeof day.available !== "boolean") {
        throw new AirbnbCalendarError("changed", "Airbnb's calendar days are not in the shape this reads.");
      }
      days.push({
        date: day.calendarDate,
        available: day.available,
        availableForCheckin: day.availableForCheckin === true,
        availableForCheckout: day.availableForCheckout === true,
        minNights: typeof day.minNights === "number" ? day.minNights : null,
      });
    }
  }
  return days;
}

export type StayOnCalendar = {
  /** free: every night available. booked: some night blocked. unknown: some night outside
   * what the calendar returned. */
  state: "free" | "booked" | "unknown";
  /** The blocked runs inside the stay, each `to` the day after its last blocked night. */
  blocked: { from: string; to: string }[];
  /** One line saying why, for the agent and the note. */
  says: string;
  /** What Airbnb's own rules say about this stay that does not make the house unavailable. */
  remarks: string[];
};

/** What the calendar says about a stay from `checkIn` to `checkOut`, the check-out day. */
export function stayOnCalendar(days: CalendarDay[], checkIn: string, checkOut: string): StayOnCalendar {
  const nights = daysBetween(checkIn, checkOut) ?? 0;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const blocked: { from: string; to: string }[] = [];
  let missing = 0;
  for (let index = 0; index < nights; index += 1) {
    const night = addDaysIso(checkIn, index);
    const day = byDate.get(night);
    if (!day) {
      missing += 1;
      continue;
    }
    if (day.available) continue;
    const last = blocked[blocked.length - 1];
    if (last && last.to === night) last.to = addDaysIso(night, 1);
    else blocked.push({ from: night, to: addDaysIso(night, 1) });
  }

  const remarks: string[] = [];
  const first = byDate.get(checkIn);
  if (first?.available && !first.availableForCheckin) remarks.push("Airbnb does not take a check-in that day");
  if (first?.minNights && nights < first.minNights) {
    remarks.push(`the listing's minimum stay on Airbnb is ${first.minNights} nights`);
  }

  if (blocked.length > 0) {
    const runs = blocked.map((run) => `${proseDate(run.from)} to ${proseDate(run.to)}`).join(", ");
    return { state: "booked", blocked, says: `blocked on the Airbnb calendar ${runs}`, remarks };
  }
  if (missing > 0) {
    return {
      state: "unknown",
      blocked,
      says: `the Airbnb calendar covers only part of the stay (${missing} nights not returned); ask the owner`,
      remarks,
    };
  }
  return { state: "free", blocked, says: "every night free on the Airbnb calendar", remarks };
}

/**
 * The availability rows one check adds: a `booked` row per blocked run, or one `free` row for
 * the whole stay. Nothing for `unknown`, which is not an answer.
 */
export function rowsFromCheck(
  propertyId: string,
  listingId: string,
  checkIn: string,
  checkOut: string,
  stay: StayOnCalendar,
  today: string,
): AvailabilityInput[] {
  const base = { property_id: propertyId, source: "listing calendar", channel: "Airbnb", told_on: today };
  const extra = stay.remarks.length ? ` ${stay.remarks.join("; ")}.` : "";
  if (stay.state === "booked") {
    return stay.blocked.map((run) => ({
      ...base,
      from_date: run.from,
      to_date: run.to,
      state: "booked",
      note: `Blocked on the Airbnb calendar of ${listingUrl(listingId)}: booked, closed by the owner or inside the notice window. ${readForStay(checkIn, checkOut)}.${extra}`,
    }));
  }
  if (stay.state === "free") {
    return [
      {
        ...base,
        from_date: checkIn,
        to_date: checkOut,
        state: "free",
        note: `Free on the Airbnb calendar of ${listingUrl(listingId)}. Bookings made elsewhere do not show there; confirm with the owner.${extra}`,
      },
    ];
  }
  return [];
}

/**
 * An owner's own `booked` answer that covers some night of the stay, or null. Owners take
 * bookings Airbnb never sees, so a calendar that shows those nights free must not be recorded
 * over what the owner said: a newer `free` row would be read over the older `booked` one.
 * Found on the first live run, 12/12/2026: P-0015's owner had it booked to 31/12, and Airbnb
 * showed 29/12 and 30/12 free.
 */
export function ownerBooking(
  entries: AvailabilityEntry[],
  propertyId: string,
  checkIn: string,
  checkOut: string,
): AvailabilityEntry | null {
  return (
    entries.find(
      (entry) =>
        entry.property_id === propertyId &&
        entry.source === "owner" &&
        entry.state === "booked" &&
        entry.from_date < checkOut &&
        (!entry.to_date || checkIn < entry.to_date),
    ) ?? null
  );
}

/** The line an agent reads when the owner's booking stands over a free calendar. */
export function ownerBookingSays(entry: AvailabilityEntry): string {
  return `free on the Airbnb calendar, but the owner said ${rangeWords(entry).toLowerCase()} (${toldWords(entry)}); not recorded as free`;
}

/** Fetch a listing's calendar for the months covering a stay. Throws AirbnbCalendarError. */
export async function fetchAirbnbCalendar(listingId: string, checkIn: string, checkOut: string): Promise<CalendarDay[]> {
  const hash = process.env.AIRBNB_CALENDAR_QUERY_HASH?.trim() || DEFAULT_QUERY_HASH;
  const key = process.env.AIRBNB_WEB_KEY?.trim() || DEFAULT_WEB_KEY;
  const { year, month, count } = monthsFor(checkIn, checkOut);
  const params = new URLSearchParams({
    operationName: "PdpAvailabilityCalendar",
    locale: "en",
    currency: "THB",
    variables: JSON.stringify({ request: { count, listingId, month, year } }),
    extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: hash } }),
  });
  let response: Response;
  try {
    response = await fetch(`https://www.airbnb.com/api/v3/PdpAvailabilityCalendar/${hash}?${params}`, {
      headers: { "X-Airbnb-API-Key": key, "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new AirbnbCalendarError("unreachable", `Airbnb did not answer: ${(error as Error).message}`);
  }
  if (response.status === 403 || response.status === 429) {
    throw new AirbnbCalendarError("refused", `Airbnb refused the request (HTTP ${response.status}); it may be blocking this server.`);
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new AirbnbCalendarError(
      response.ok ? "changed" : "refused",
      `Airbnb answered HTTP ${response.status} with something other than JSON.`,
    );
  }
  return readCalendarResponse(json);
}
