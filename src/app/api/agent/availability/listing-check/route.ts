import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import {
  AirbnbCalendarError,
  airbnbListingId,
  fetchAirbnbCalendar,
  listingUrl,
  ownerBooking,
  ownerBookingSays,
  rowsFromCheck,
  stayOnCalendar,
} from "@/lib/admin/airbnb-calendar";
import { otaCheckLinks } from "@/lib/admin/ota-links";
import type { AvailabilityEntry } from "@/lib/admin/availability";
import { CsvError } from "@/lib/admin/csv";
import { daysBetween, isRealDay } from "@/lib/admin/dates";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import {
  addAvailability,
  PROPERTY_ID,
  readAvailability,
  readProperties,
  RefusedError,
  storeProblem,
  StoreError,
} from "@/lib/admin/store";
import { today } from "@/lib/admin/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** One Airbnb request per house plus one commit per row added: well past the default. */
export const maxDuration = 120;

/**
 * Check pool houses' Airbnb calendars for one stay, and record what they say, for agents
 * (Paul, 12/12/2026). Behind the same key as /api/agent/availability.
 *
 * POST { from, to, property_ids?, dryRun?, adults? }
 *   from: the first night, to: the check-out day, both YYYY-MM-DD, from not before today.
 *   property_ids: the pool rows to check; every pool house with an Airbnb link when left out.
 *   dryRun: true reads the calendars and says what would be added, and writes nothing.
 *
 * Each house comes back as free, booked, unknown or failed, with why. Free and booked add
 * rows to property-availability.csv with source `listing calendar` and channel `Airbnb`, so
 * GET /api/agent/availability and the admin read them like any answer. A row identical to one
 * already added today is not added twice. A house with no Airbnb link is listed under
 * `not_checkable`: ask its owner. Where it has a Booking.com or Agoda listing, its entry
 * carries `check_links`, those listings opened with the stay's dates (and `adults`, when
 * given) filled in, for a person to check by eye. A failed check is never read as free.
 *
 * The calendar's limits are in src/lib/admin/airbnb-calendar.ts.
 */

const CONCURRENT_FETCHES = 3;
/** Inside the twelve months one calendar read returns, whatever day of the month it starts. */
const MAX_STAY_NIGHTS = 330;

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

type Checked = {
  property_id: string;
  name: string;
  listing: string;
  state: "free" | "booked" | "unknown" | "failed";
  says: string;
  remarks: string[];
  failure?: string;
  added: string[];
  wouldAdd?: Record<string, string>[];
};

function sameAnswer(existing: AvailabilityEntry, row: Record<string, string>): boolean {
  return (
    existing.property_id === row.property_id &&
    existing.from_date === row.from_date &&
    existing.to_date === row.to_date &&
    existing.state === row.state &&
    existing.source === row.source &&
    existing.told_on === row.told_on
  );
}

export async function POST(request: Request) {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  const agent = agentOf(request);
  if (!agent) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  const who = `${agent} through the agent API, Airbnb calendar check`;

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;
  const from = typeof body.from === "string" ? body.from.trim() : "";
  const to = typeof body.to === "string" ? body.to.trim() : "";
  const day = today();
  if (!isRealDay(from) || !isRealDay(to) || to <= from) {
    return refuse("from and to must be YYYY-MM-DD, to being the check-out day after from.", 400);
  }
  if (from < day) return refuse("from is in the past; a calendar says nothing useful about it.", 400);
  if ((daysBetween(from, to) ?? 0) > MAX_STAY_NIGHTS) {
    return refuse(`One check covers at most ${MAX_STAY_NIGHTS} nights; check a longer stay in parts.`, 400);
  }
  if (body.dryRun !== undefined && typeof body.dryRun !== "boolean") return refuse("dryRun must be true or false.", 400);
  const dryRun = body.dryRun === true;
  if (body.adults !== undefined && (typeof body.adults !== "number" || !Number.isInteger(body.adults) || body.adults < 1 || body.adults > 50)) {
    return refuse("adults must be a whole number from 1 to 50.", 400);
  }
  const adults = typeof body.adults === "number" ? body.adults : null;
  let wanted: string[] | null = null;
  if (body.property_ids !== undefined) {
    if (!Array.isArray(body.property_ids) || body.property_ids.some((id) => typeof id !== "string" || !PROPERTY_ID.test(id))) {
      return refuse("property_ids must be a list of pool rows, such as [\"P-0015\"].", 400);
    }
    wanted = body.property_ids as string[];
  }

  try {
    const houses = await readProperties();
    if (wanted) {
      const unknown = wanted.filter((id) => !houses.some((house) => house.property_id === id));
      if (unknown.length) return refuse(`${unknown.join(", ")} not in the property pool.`, 400);
    }
    const chosen = houses.filter((house) => !wanted || wanted.includes(house.property_id));
    const checkable = chosen
      .map((house) => ({ house, listingId: airbnbListingId(house) }))
      .filter((entry): entry is { house: (typeof chosen)[number]; listingId: string } => entry.listingId !== null);
    const notCheckable = chosen
      .filter((house) => airbnbListingId(house) === null)
      .map((house) => {
        const links = otaCheckLinks(house, { checkIn: from, checkOut: to, adults });
        return {
          property_id: house.property_id,
          name: house.name,
          says:
            links.length > 0
              ? "no Airbnb link on the pool row. check_links open its other listings with these dates filled in, for a person to check by eye; until one has, ask the owner"
              : "no OTA listing link on the pool row; ask the owner",
          ...(links.length > 0 ? { check_links: links } : {}),
        };
      });

    // Read the calendars a few at a time: fast enough, and not a burst at Airbnb.
    const results: Checked[] = new Array(checkable.length);
    const rowsOf: ReturnType<typeof rowsFromCheck>[] = checkable.map(() => []);
    let next = 0;
    async function worker() {
      while (next < checkable.length) {
        const index = next++;
        const { house, listingId } = checkable[index];
        const base = { property_id: house.property_id, name: house.name, listing: listingUrl(listingId), added: [] as string[] };
        try {
          const stay = stayOnCalendar(await fetchAirbnbCalendar(listingId, from, to), from, to);
          results[index] = { ...base, state: stay.state, says: stay.says, remarks: stay.remarks };
          rowsOf[index] = rowsFromCheck(house.property_id, listingId, from, to, stay, day);
        } catch (error) {
          if (!(error instanceof AirbnbCalendarError)) throw error;
          results[index] = {
            ...base,
            state: "failed",
            says: `could not read the Airbnb calendar: ${error.message} Ask the owner.`,
            remarks: [],
            failure: error.kind,
          };
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENT_FETCHES, checkable.length) }, worker));

    // Record, one row at a time: each is its own commit to the document store. An owner's
    // booking is never written over with a free calendar.
    const existing = await readAvailability();
    for (const [index, result] of results.entries()) {
      if (result.state === "free") {
        const booking = ownerBooking(existing, result.property_id, from, to);
        if (booking) {
          result.state = "booked";
          result.says = ownerBookingSays(booking);
          rowsOf[index] = [];
        }
      }
      const fresh = rowsOf[index].filter((row) => !existing.some((entry) => sameAnswer(entry, row)));
      if (dryRun) {
        result.wouldAdd = fresh.map((row) => ({ ...row, recorded_by: who }));
        continue;
      }
      for (const row of fresh) result.added.push(await addAvailability(row, who));
    }

    const changed = results.filter((result) => result.failure === "changed").length;
    return NextResponse.json({
      from,
      to,
      today: day,
      dryRun,
      houses: results,
      not_checkable: notCheckable,
      ...(changed > 0 && changed === results.length
        ? { warning: "Every check failed the same way: Airbnb has changed its calendar query. Ask the owners, and tell Paul the check needs AIRBNB_CALENDAR_QUERY_HASH updated." }
        : {}),
    });
  } catch (error) {
    if (error instanceof RefusedError || error instanceof CsvError) return refuse(error.message, 400);
    if (error instanceof StoreError) return refuse(error.message, 409);
    throw error;
  }
}
