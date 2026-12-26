/**
 * Where each renter introduction (S7) with one owner stands, read off the records that already
 * hold it, so that what the next message to the owner has to close can be read rather than
 * guessed (Paul, 07/12/2026).
 *
 * Nothing here is stored. One owner can be asked about several renters at once, so the step
 * is not a field on the owner lead or partner (an agent who supplies houses is asked the same
 * way, so a partner's houses are read by `partner_id`): it is worked out for each of the owner's pool houses and
 * each guest lead in that house's `offered_to`, from three places.
 *
 *   the renter's shortlist entry for the house  asked_on, available, total_price_thb, status
 *   the pool row                                g2_terms_agreed
 *   the guest lead                             whether it is still open, and its dates
 *   the house's availability answers           what the owner has already said about those dates
 *
 * The last is read because the owner's answer is recorded on the house, once, for every renter
 * (product-system.md, "Availability answer"). Without it an owner who had said the house was
 * booked was still down to be asked (P-0015 for G-0022, 26/12/2026). Only the owner's own word
 * counts here: a listing's calendar never answers for them.
 *
 * Whether the owner has been reached and is replying is the owner lead's own `stage`, not
 * this. A house offered to a renter with no shortlist entry for it says so, because then
 * nothing about the introduction can be read and it has to be added under Houses offered on
 * the guest lead first.
 */

import { verdictFor, type AvailabilityEntry } from "./availability";
import { addDaysIso, proseDate, proseDates } from "./dates";
import { isoDay, isWorked } from "./readiness";
import { readAvailability, readLeads, readProperties, readShortlist } from "./store";
import { offeredTo, today, type Candidate, type Lead, type PoolProperty } from "./types";

/** Days after asking before an unanswered owner is chased (Paul, 07/12/2026). */
export const CHASE_AFTER_DAYS = 3;

export type S7StepKind =
  | "not on shortlist"
  | "ask"
  | "waiting"
  | "rent"
  | "terms"
  | "ready"
  | "not available"
  | "ruled out"
  | "booked"
  | "renter closed";

export type S7Step = {
  propertyId: string;
  propertyName: string;
  renterId: string;
  renterName: string;
  dates: string;
  kind: S7StepKind;
  /** Still to do: false for an introduction that has ended one way or another. */
  open: boolean;
  /** The step in one sentence, as the lead page and the agent read it. */
  says: string;
  /** For "waiting": the day the owner is chased if still silent, ISO. */
  chaseOn: string;
};

/** What the owner has said about one house for one stay. */
export type OwnerAnswer = { state: "booked" | "free"; says: string };

/**
 * The owner's own current answer for a renter's dates, or null when they have not given one. Only
 * two exact dates and nothing else are read: a renter who can move is not turned down on a guess.
 */
export function ownerAnswer(
  entries: AvailabilityEntry[],
  propertyId: string,
  datesRequested: string,
  day: string,
): OwnerAnswer | null {
  const stay = /^\s*(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})\s*$/.exec(datesRequested);
  if (!stay) return null;
  const own = entries.filter((entry) => entry.source === "owner");
  const verdict = verdictFor(own, propertyId, stay[1], stay[2], day);
  return verdict.state === "booked" || verdict.state === "free" ? { state: verdict.state, says: verdict.says } : null;
}

export function s7StepFor(
  house: Pick<PoolProperty, "property_id" | "name" | "g2_terms_agreed">,
  renter: Pick<Lead, "lead_id" | "name" | "stage" | "next_action" | "dates_requested"> | null,
  renterId: string,
  candidate: Pick<Candidate, "asked_on" | "available" | "total_price_thb" | "status"> | null,
  answer: OwnerAnswer | null = null,
): S7Step {
  const base = {
    propertyId: house.property_id,
    propertyName: house.name,
    renterId,
    renterName: renter?.name ?? "",
    dates: proseDates((renter?.dates_requested ?? "").trim()),
    chaseOn: "",
  };
  const step = (kind: S7StepKind, open: boolean, says: string, chaseOn = ""): S7Step => ({
    ...base,
    kind,
    open,
    says,
    chaseOn,
  });
  const forDates = base.dates ? ` for ${base.dates}` : "";

  if (!renter) return step("renter closed", false, `${renterId} is not in the guest leads.`);
  if (!isWorked(renter)) return step("renter closed", false, `${renterId} is closed.`);
  if (!candidate) {
    return step(
      "not on shortlist",
      true,
      `Not on ${renterId}'s shortlist, so nothing about this introduction can be read. Add it under Houses offered on ${renterId} before asking the owner.`,
    );
  }
  if (candidate.status === "booked") return step("booked", false, `Booked by ${renterId}.`);
  if (candidate.status === "rejected") return step("ruled out", false, `Ruled out for ${renterId}.`);

  // The shortlist's own yes or no stands; where it has none, the house's record answers.
  const typed = (candidate.available ?? "").trim().toLowerCase();
  const available = typed === "yes" || typed === "no" ? typed : answer?.state === "free" ? "yes" : typed;
  if (available !== "yes" && available !== "no" && answer?.state === "booked") {
    return step("not available", false, `Not available${forDates}. ${answer.says}.`);
  }
  if (available === "no") return step("not available", false, `Not available${forDates}.`);

  const askedOn = isoDay(candidate.asked_on ?? "") ?? "";
  if (!askedOn && available !== "yes") {
    return step("ask", true, `Ask the owner: is it available${forDates}, and the total rent.`);
  }
  if (available !== "yes") {
    const chaseOn = addDaysIso(askedOn, CHASE_AFTER_DAYS);
    return step("waiting", true, `Asked ${proseDate(askedOn)}; waiting for availability and rent. Chase on ${proseDate(chaseOn)}.`, chaseOn);
  }
  if (candidate.total_price_thb === null || candidate.total_price_thb === undefined) {
    return step("rent", true, `Available${forDates}; the owner's total rent is next.`);
  }
  const price = `${candidate.total_price_thb.toLocaleString("en-US")} THB`;
  if ((house.g2_terms_agreed ?? "").trim().toLowerCase() !== "yes") {
    return step("terms", true, `Available${forDates} at ${price}; the owner accepting the introduction terms is next.`);
  }
  return step("ready", true, `Available at ${price}, terms accepted: ${renterId}'s details can go to the owner.`);
}

/** Every introduction for the owner's pool houses, open ones first. */
export function s7Steps(
  houses: PoolProperty[],
  renters: Lead[],
  shortlists: Map<string, Candidate[]>,
  availability: AvailabilityEntry[] = [],
  day: string = today(),
): S7Step[] {
  const byId = new Map(renters.map((lead) => [lead.lead_id, lead]));
  const steps: S7Step[] = [];
  for (const house of houses) {
    for (const renterId of offeredTo(house.offered_to ?? "")) {
      const candidate =
        (shortlists.get(renterId) ?? []).find((entry) => entry.property_id === house.property_id) ?? null;
      const renter = byId.get(renterId) ?? null;
      const answer = ownerAnswer(availability, house.property_id, renter?.dates_requested ?? "", day);
      steps.push(s7StepFor(house, renter, renterId, candidate, answer));
    }
  }
  return steps.sort((a, b) => Number(b.open) - Number(a.open));
}

/** The houses an introduction runs through for one person: an owner lead's by
 * `owner_lead_id`, a partner's (`PT-####`) by `partner_id`. A house with both is on both. */
export function housesOf(personId: string, rows: PoolProperty[]): PoolProperty[] {
  const column = personId.startsWith("PT-") ? "partner_id" : "owner_lead_id";
  return rows.filter((row) => (row[column] ?? "").trim() === personId);
}

/** The steps for one owner lead or partner, from the files as they are now. */
export async function readS7Steps(personId: string, pool?: PoolProperty[]): Promise<S7Step[]> {
  const rows = pool ?? (await readProperties());
  const houses = housesOf(personId, rows);
  const renterIds = [...new Set(houses.flatMap((row) => offeredTo(row.offered_to ?? "")))];
  if (renterIds.length === 0) return [];
  const [renters, availability, ...lists] = await Promise.all([
    readLeads(),
    // Soft: without the answers the steps read as the shortlists alone say.
    readAvailability().catch(() => [] as AvailabilityEntry[]),
    ...renterIds.map((id) => readShortlist(id)),
  ]);
  const shortlists = new Map(renterIds.map((id, index) => [id, (lists[index] as { candidates: Candidate[] }).candidates]));
  return s7Steps(houses, renters as Lead[], shortlists, availability as AvailabilityEntry[]);
}
