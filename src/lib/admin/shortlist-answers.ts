/**
 * What a house's owner has already said about a guest lead's own nights, and which other open
 * guest leads want the same house for some of them (Paul, 29/12/2026).
 *
 * An answer is recorded once, on the house. It used to be copied by hand onto each guest lead
 * with that house, and a copy was missed: P-0019 was free from 06/01/2027 on one lead and "no answer yet"
 * on two others. So it is worked out here, each time a shortlist is read, and stored nowhere.
 *
 * Nights already past are left out. A stay is read from the two dates a lead's dates start with,
 * whatever words follow them; a lead with no exact dates has no answer here.
 *
 * Pure, so the agent API and the tests read it alike. Today is passed in.
 */

import { kindWords, periodsOf, sourcesWords, spanWords, type AvailabilityEntry } from "./availability";
import { proseDates } from "./dates";
import { isWorked } from "./readiness";
import type { Candidate, Lead } from "./types";

type Stay = { from: string; to: string };
type Guest = Pick<Lead, "lead_id" | "name" | "stage" | "next_action" | "dates_requested">;
type Listed = Pick<Candidate, "property_id" | "status">;

export type WantedBy = { lead_id: string; name: string; dates: string; answer: string };
export type HouseAnswer = { property_id: string; answer: string; also_wanted_by: WantedBy[] };

export function stayOf(dates: string | undefined): Stay | null {
  const found = /^\s*(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})(?!\d)/.exec(dates ?? "");
  return found && found[1] < found[2] ? { from: found[1], to: found[2] } : null;
}

/** The house's record cut to one stay, in one line: "Free 06/01/2027 to 01/04/2027 (owner, ...)". */
export function answerFor(entries: AvailabilityEntry[], propertyId: string, stay: Stay | null, today: string): string {
  if (!stay) return "The guest has given no exact dates.";
  const nights = periodsOf(entries, propertyId, today).filter(
    (period) => period.from < stay.to && (!period.to || period.to > stay.from),
  );
  if (nights.every((period) => period.kind === "unknown")) return "No answer on record for these dates.";
  const last = nights[nights.length - 1].to;
  if (last && last < stay.to) nights.push({ kind: "unknown", from: last, to: stay.to, entries: [], listingOpen: [] });
  return nights
    .map((period) => {
      const from = period.from > stay.from ? period.from : stay.from;
      const to = period.to && period.to < stay.to ? period.to : stay.to;
      const told = sourcesWords(period);
      return `${kindWords(period.kind)}: ${spanWords(from, to)}${told ? ` (${told})` : ""}.`;
    })
    .join(" ");
}

/** Every open guest lead with the house still in play on its shortlist, and the answer for its own nights. */
export function wantedBy(
  propertyId: string,
  leads: Guest[],
  shortlists: Map<string, Listed[]>,
  entries: AvailabilityEntry[],
  today: string,
): WantedBy[] {
  return leads
    .filter(
      (lead) =>
        isWorked(lead) &&
        (shortlists.get(lead.lead_id) ?? []).some((entry) => entry.property_id === propertyId && entry.status !== "rejected"),
    )
    .map((lead) => ({
      lead_id: lead.lead_id,
      name: lead.name,
      dates: proseDates((lead.dates_requested ?? "").trim()),
      answer: answerFor(entries, propertyId, stayOf(lead.dates_requested), today),
    }));
}

/** One line per house on a lead's shortlist. `also_wanted_by` holds only the leads whose nights overlap. */
export function houseAnswers(
  lead: Guest,
  leads: Guest[],
  shortlists: Map<string, Listed[]>,
  entries: AvailabilityEntry[],
  today: string,
): HouseAnswer[] {
  const stay = stayOf(lead.dates_requested);
  const rivals = leads.filter((other) => {
    const theirs = stayOf(other.dates_requested);
    return other.lead_id !== lead.lead_id && stay && theirs && theirs.from < stay.to && stay.from < theirs.to;
  });
  return (shortlists.get(lead.lead_id) ?? [])
    .filter((entry) => entry.property_id && entry.status !== "rejected")
    .map((entry) => ({
      property_id: entry.property_id,
      answer: answerFor(entries, entry.property_id, stay, today),
      also_wanted_by: wantedBy(entry.property_id, rivals, shortlists, entries, today),
    }));
}
