import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import {
  availabilityInput,
  availabilityInputProblem,
  entriesOf,
  isReadable,
  periodsOf,
  sourcesWords,
  verdictFor,
  WITHDRAWN,
} from "@/lib/admin/availability";
import { CsvError } from "@/lib/admin/csv";
import { isRealDay } from "@/lib/admin/dates";
import { isWorked } from "@/lib/admin/readiness";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { wantedBy, type WantedBy } from "@/lib/admin/shortlist-answers";
import {
  addAvailability,
  PROPERTY_ID,
  readAvailability,
  readLeads,
  readProperties,
  readProperty,
  readShortlists,
  RefusedError,
  storeProblem,
  StoreError,
} from "@/lib/admin/store";
import { today } from "@/lib/admin/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * When pool houses are booked or free, for agents: property-availability.csv, with the same key
 * and the same rules as /api/agent/leads, and the same rules as the house's page in the admin.
 *
 * GET  ?from=YYYY-MM-DD&to=YYYY-MM-DD   every pool house, with what its record says about that
 *                                       stay: booked, free, recheck or unknown, and why. `to` is
 *                                       the check-out day. Read this before proposing houses.
 * GET  ?property=P-0015                 one house's combined calendar from today (`periods`), then
 *                                       every answer behind it, newest first
 * POST { property_id, from_date, to_date, state, source?, channel?, told_on, note?, dryRun? }
 *                                       add one answer. Leave to_date out when no end was given,
 *                                       and a period with no end comes back with `to` blank. For a
 *                                       booking, to_date is the first day it is free again.
 *                                       Rows are only added; a later answer for
 *                                       the same nights is read over an earlier one.
 *                                       A note with a date in it is refused.
 *                                       `wanted_by` answers with every open guest lead the house is
 *                                       on, and what is now on record for each one's nights.
 *                                       Correcting an answer or taking it back (`replaces`,
 *                                       `withdrawn`) is a person's, on the house's page.
 *
 * Rules in src/lib/admin/availability.ts: a booked night anywhere in a stay makes the house
 * unavailable for it, and a free answer is current for 7 days.
 */

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function gate(request: Request): { who: string } | NextResponse {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  const agent = agentOf(request);
  if (!agent) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  return { who: `${agent} through the agent API` };
}

function storeFailure(error: unknown) {
  if (error instanceof RefusedError || error instanceof CsvError) return refuse(error.message, 400);
  if (error instanceof StoreError) return refuse(error.message, 409);
  throw error;
}

export async function GET(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const url = new URL(request.url);
  const property = (url.searchParams.get("property") ?? "").trim();
  const from = (url.searchParams.get("from") ?? "").trim();
  const to = (url.searchParams.get("to") ?? "").trim();
  const day = today();

  try {
    const entries = await readAvailability();
    if (property) {
      if (!PROPERTY_ID.test(property)) return refuse(`${property} is not a property ID, such as P-0015.`, 400);
      return NextResponse.json({
        property_id: property,
        today: day,
        periods: periodsOf(entries, property, day).map((period) => ({
          state: period.kind,
          from: period.from,
          to: period.to,
          says: sourcesWords(period),
          listing_shows_free: period.listingOpen,
        })),
        availability: entriesOf(entries, property),
        unreadable: entries
          .filter((entry) => entry.property_id === property && !isReadable(entry))
          .map((entry) => entry.availability_id),
      });
    }
    if (from || to) {
      if (!isRealDay(from) || !isRealDay(to) || to <= from) {
        return refuse("from and to must be YYYY-MM-DD, to being the check-out day after from.", 400);
      }
      const houses = (await readProperties()).map((house) => {
        const verdict = verdictFor(entries, house.property_id, from, to, day);
        return { property_id: house.property_id, name: house.name, state: verdict.state, says: verdict.says };
      });
      return NextResponse.json({ from, to, today: day, houses });
    }
    return NextResponse.json({ today: day, availability: entries });
  } catch (error) {
    return storeFailure(error);
  }
}

/** The open guest leads this house is on, each with the answer for its own nights. The answer is
 * already saved when this is read, so a failure here never fails the call. */
async function openLeadsFor(propertyId: string): Promise<WantedBy[] | null> {
  try {
    const open = (await readLeads()).filter(isWorked);
    const [lists, entries] = await Promise.all([readShortlists(open.map((lead) => lead.lead_id)), readAvailability()]);
    return wantedBy(propertyId, open, new Map(lists.map((list) => [list.lead_id, list.candidates])), entries, today());
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;
  if (body.dryRun !== undefined && typeof body.dryRun !== "boolean") return refuse("dryRun must be true or false.", 400);

  const input = availabilityInput(body);
  if (input.replaces || input.state === WITHDRAWN) {
    return refuse("Correcting an answer or taking it back is done by a person, on the house's page in the admin.", 403);
  }
  try {
    if (body.dryRun === true) {
      const problem = availabilityInputProblem(input, today());
      if (problem) return refuse(problem, 400);
      const house = await readProperty(input.property_id);
      if (!house) return refuse(`${input.property_id} is not in the property pool.`, 400);
      return NextResponse.json({ dryRun: true, house: house.name, wouldAdd: { ...input, recorded_by: gated.who } });
    }
    const id = await addAvailability(input, gated.who);
    return NextResponse.json({ id, wanted_by: await openLeadsFor(input.property_id) });
  } catch (error) {
    return storeFailure(error);
  }
}
