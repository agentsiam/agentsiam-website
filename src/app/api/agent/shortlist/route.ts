import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { isRealDay } from "@/lib/admin/dates";
import {
  addPoolPropertyToShortlist,
  PoolToShortlistError,
  refuseHouse,
} from "@/lib/admin/pool-to-shortlist";
import { isWorked } from "@/lib/admin/readiness";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { houseAnswers, type HouseAnswer } from "@/lib/admin/shortlist-answers";
import {
  LEAD_ID,
  PROPERTY_ID,
  readAvailability,
  readLead,
  readLeads,
  readProperty,
  readShortlist,
  readShortlists,
  RefusedError,
  storeProblem,
  StoreError,
  updateShortlist,
} from "@/lib/admin/store";
import { today, YES_NO_UNKNOWN, type Candidate, type Lead } from "@/lib/admin/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A guest lead's shortlist for agents (Paul, 26/12/2026), with the same key as /api/agent/leads.
 *
 * GET   ?lead=G-0022                    the shortlist as it is, and in `houses`, per house, what its
 *                                       record says about this guest's nights and which other open
 *                                       guest leads want it for some of them
 * POST  { lead_id, property_id, dryRun? }
 *                                       put a pool property on it and record the offer on the
 *                                       pool row: Houses offered on the lead's page, by the same
 *                                       function, closed houses and blocked operators refused
 * PATCH { lead_id, property_id, asked_on?, available?, told_on?, total_price_thb?, dryRun? }
 *                                       what the owner was asked and answered for this stay
 * PATCH { lead_id, property_id, offered_on, dryRun? }
 *                                       the day the house went to the guest as an offer
 * PATCH { lead_id, property_id, guest_declined, dryRun? }
 *                                       the guest said no to this house, with their reason: it is
 *                                       marked rejected and stays on the shortlist
 *
 * Nothing else. Quoting, marking a house ready, sent or booked, recording the owner's
 * terms and taking a house off stay with a person in the admin, and a house already at one of
 * those points is changed here only by the guest's no.
 */

const MAX_PRICE_THB = 50_000_000;

/** The statuses an owner's answer may still change without a person looking. */
const OPEN_STATUSES: readonly string[] = ["to contact", "contacted", "quoted"];

/** The statuses a guest's no may still change. A booked house is a person's to undo. */
const DECLINABLE_STATUSES: readonly string[] = [...OPEN_STATUSES, "ready to send", "sent to guest"];

const MAX_REASON = 1000;

const ADD_KEYS = ["lead_id", "property_id", "dryRun"];
const CHANGE_KEYS = [...ADD_KEYS, "asked_on", "available", "told_on", "total_price_thb", "offered_on", "guest_declined"];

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

function failure(error: unknown) {
  if (error instanceof PoolToShortlistError) return refuse(error.message, error.status);
  if (error instanceof RefusedError) return refuse(error.message, 400);
  if (error instanceof StoreError) return refuse(error.message, 409);
  throw error;
}

type Named = { leadId: string; propertyId: string; dryRun: boolean; body: Record<string, unknown> };

/** The body, held to the keys this call takes, and the lead and property it names. */
async function named(request: Request, keys: string[]): Promise<Named | NextResponse> {
  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;
  const unknown = Object.keys(body).filter((key) => !keys.includes(key));
  if (unknown.length > 0) return refuse(`This call does not take ${unknown.join(", ")}.`, 400);
  if (body.dryRun !== undefined && typeof body.dryRun !== "boolean") {
    return refuse("dryRun must be true or false.", 400);
  }
  const leadId = typeof body.lead_id === "string" ? body.lead_id.trim() : "";
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";
  if (!LEAD_ID.test(leadId)) return refuse("lead_id must be a guest lead ID, such as G-0022.", 400);
  if (!PROPERTY_ID.test(propertyId)) return refuse("property_id must be a pool property ID, such as P-0041.", 400);
  return { leadId, propertyId, dryRun: body.dryRun === true, body };
}

/** Why this lead's shortlist cannot be changed by an agent, or null. */
async function leadProblem(leadId: string): Promise<NextResponse | null> {
  const lead = await readLead(leadId);
  if (!lead) return refuse(`${leadId} is not in the guest leads.`, 404);
  if (!isWorked(lead)) return refuse(`${leadId} is closed (${lead.stage}), so its shortlist is not changed.`, 400);
  return null;
}

/** Per house, the answer for this guest and who else wants it. Worked out, never stored. */
async function housesFor(lead: Lead): Promise<HouseAnswer[]> {
  const open = (await readLeads()).filter((other) => other.lead_id === lead.lead_id || isWorked(other));
  const [lists, availability] = await Promise.all([
    readShortlists(open.map((one) => one.lead_id)),
    readAvailability(),
  ]);
  const shortlists = new Map(lists.map((list) => [list.lead_id, list.candidates]));
  return houseAnswers(lead, open, shortlists, availability, today());
}

export async function GET(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const leadId = (new URL(request.url).searchParams.get("lead") ?? "").trim();
  if (!LEAD_ID.test(leadId)) return refuse("lead must be a guest lead ID, such as G-0022.", 400);
  try {
    const lead = await readLead(leadId);
    if (!lead) return refuse(`${leadId} is not in the guest leads.`, 404);
    const shortlist = await readShortlist(leadId);
    try {
      return NextResponse.json({ shortlist, houses: await housesFor(lead) });
    } catch {
      // The shortlist itself was read, so it is still answered, saying what is missing.
      return NextResponse.json({ shortlist, houses: null, problem: "The houses' own answers could not be read. Use house_availability." });
    }
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const input = await named(request, ADD_KEYS);
  if (input instanceof NextResponse) return input;
  const { leadId, propertyId, dryRun } = input;

  try {
    const problem = await leadProblem(leadId);
    if (problem) return problem;
    const property = await readProperty(propertyId);
    if (!property) return refuse(`${propertyId} is not in the property pool.`, 404);

    if (dryRun) {
      await refuseHouse(property);
      const { candidates } = await readShortlist(leadId);
      const already = candidates.some((entry) => entry.property_id === propertyId);
      return NextResponse.json({
        dryRun: true,
        lead_id: leadId,
        property_id: propertyId,
        house: property.name,
        wouldAdd: !already,
        alreadyOnShortlist: already,
      });
    }

    const { added } = await addPoolPropertyToShortlist(leadId, property, gated.who, gated.who);
    return NextResponse.json({
      lead_id: leadId,
      property_id: propertyId,
      house: property.name,
      added,
      alreadyOnShortlist: !added,
    });
  } catch (error) {
    return failure(error);
  }
}

type Answer = Partial<
  Pick<Candidate, "asked_on" | "available" | "availability_confirmed_on" | "total_price_thb" | "offered_on" | "rejected_reason">
>;

/** What the owner was asked and said, checked, or why it is refused. */
function answerOf(body: Record<string, unknown>): Answer | string {
  if (body.guest_declined !== undefined) {
    if (["asked_on", "available", "told_on", "total_price_thb", "offered_on"].some((key) => body[key] !== undefined)) {
      return "guest_declined goes alone. Send anything else in its own call.";
    }
    const reason = typeof body.guest_declined === "string" ? body.guest_declined.trim() : "";
    if (!reason || reason.length > MAX_REASON) {
      return `guest_declined must be why the guest said no, in up to ${MAX_REASON} characters.`;
    }
    return { rejected_reason: reason };
  }

  const day = today();
  const dayIn = (key: "asked_on" | "told_on" | "offered_on"): string | null | undefined => {
    if (body[key] === undefined) return undefined;
    const value = typeof body[key] === "string" ? (body[key] as string).trim() : "";
    return isRealDay(value) && value <= day ? value : null;
  };

  const answer: Answer = {};
  const askedOn = dayIn("asked_on");
  if (askedOn === null) return "asked_on must be the day the owner was asked, YYYY-MM-DD, not after today.";
  if (askedOn) answer.asked_on = askedOn;

  const offeredOn = dayIn("offered_on");
  if (offeredOn === null) return "offered_on must be the day the guest was offered the house, YYYY-MM-DD, not after today.";
  if (offeredOn) answer.offered_on = offeredOn;

  const toldOn = dayIn("told_on");
  if (toldOn === null) return "told_on must be the day the owner answered, YYYY-MM-DD, not after today.";
  if (body.available !== undefined) {
    const available = body.available;
    if (typeof available !== "string" || !(YES_NO_UNKNOWN as readonly string[]).includes(available)) {
      return `available must be ${YES_NO_UNKNOWN.join(", ")}, for the lead's exact dates.`;
    }
    if (available === "unknown") {
      if (toldOn) return "told_on goes with available yes or no.";
      answer.availability_confirmed_on = "";
    } else {
      if (!toldOn) return "available yes or no needs told_on, the day the owner answered.";
      answer.availability_confirmed_on = toldOn;
    }
    answer.available = available;
  } else if (toldOn) {
    return "told_on goes with available yes or no.";
  }

  if (body.total_price_thb !== undefined) {
    const price = body.total_price_thb;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0 || price > MAX_PRICE_THB) {
      return "total_price_thb must be the owner's total rent for the whole stay, a number of baht.";
    }
    answer.total_price_thb = Math.round(price);
  }
  if (Object.keys(answer).length === 0) return "Send asked_on, available with told_on, total_price_thb, offered_on, or guest_declined.";
  return answer;
}

/** The candidate with the answer on it. Asked, answered or priced, it is no longer to contact. */
function changed(candidate: Candidate, answer: Answer): Candidate {
  if (answer.rejected_reason) return { ...candidate, ...answer, status: "rejected" };
  // Offering it to the guest says nothing about the owner, so that alone does not move the status.
  const ownerSide = Object.keys(answer).some((key) => key !== "offered_on");
  return { ...candidate, ...answer, status: ownerSide && candidate.status === "to contact" ? "contacted" : candidate.status };
}

/** The one candidate this property is on this shortlist, or a refusal. */
function openCandidate(candidates: Candidate[], leadId: string, propertyId: string, answer: Answer): Candidate {
  const found = candidates.filter((entry) => entry.property_id === propertyId);
  if (found.length === 0) {
    throw new RefusedError(`${propertyId} is not on ${leadId}'s shortlist. Add it first; nothing was saved.`);
  }
  if (found.length > 1) {
    throw new RefusedError(`${propertyId} is on ${leadId}'s shortlist ${found.length} times. A person removes one in the admin first.`);
  }
  if (!(answer.rejected_reason ? DECLINABLE_STATUSES : OPEN_STATUSES).includes(found[0].status)) {
    throw new RefusedError(`${propertyId} is "${found[0].status}" on ${leadId}'s shortlist, so a person changes it in the admin.`);
  }
  return found[0];
}

export async function PATCH(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const input = await named(request, CHANGE_KEYS);
  if (input instanceof NextResponse) return input;
  const { leadId, propertyId, dryRun, body } = input;
  const answer = answerOf(body);
  if (typeof answer === "string") return refuse(answer, 400);

  try {
    const problem = await leadProblem(leadId);
    if (problem) return problem;

    const before = openCandidate((await readShortlist(leadId)).candidates, leadId, propertyId, answer);
    const after = changed(before, answer);
    const keys = [...Object.keys(answer), "status"] as (keyof Candidate)[];
    const moved = keys.filter((key) => before[key] !== after[key]);
    if (moved.length === 0) return refuse("Nothing would change, so nothing was saved.", 400);
    const pick = (from: Candidate) => Object.fromEntries(moved.map((key) => [key, from[key]]));
    const result = { lead_id: leadId, property_id: propertyId, before: pick(before), after: pick(after) };
    if (dryRun) return NextResponse.json({ dryRun: true, ...result });

    const now = today();
    await updateShortlist(
      leadId,
      (current) => {
        // Checked again on the file as this attempt read it.
        const held = openCandidate(current.candidates, leadId, propertyId, answer);
        return {
          lead_id: leadId,
          updated_on: now,
          candidates: current.candidates.map((entry) =>
            entry === held
              ? { ...changed(entry, answer), updated_by: gated.who, updated_on: now }
              : entry,
          ),
        };
      },
      `Shortlist ${leadId}: ${propertyId} ${moved.map((key) => key.replace(/_/g, " ")).join(", ")} (${gated.who})`,
    );
    return NextResponse.json(result);
  } catch (error) {
    return failure(error);
  }
}
