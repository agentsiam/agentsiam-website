import { findBlockedPoolRow } from "./blocked";
import { houseBoard, type HouseBoard } from "./house-board";
import { budgetAsked, matchHouses, needOf, type HouseMatches, type Need } from "./house-match";
import { introductionFee, requirementOf } from "./owner-delivery";
import { linkedHandles } from "./property-person";
import { byDue, isWorked } from "./readiness";
import {
  readAvailability,
  readBlocked,
  readInquiry,
  readLeads,
  readPeople,
  readPriceBook,
  readProperties,
  readShortlist,
  readShortlists,
} from "./store";
import { today, type Candidate, type Lead } from "./types";

/**
 * The house matches read from the store: for one guest lead, for the agent API, and for every open
 * one, for the list of which house goes to whom. A lead's page works its own out from what it has
 * already read, with the same functions. Any file that cannot be read refuses the whole answer: a
 * list worked out without the bookings or the blocked list would suggest a house that must not be.
 */
async function matcher() {
  const [houses, availability, people, blocked, priceBook] = await Promise.all([
    readProperties(),
    readAvailability(),
    readPeople(),
    readBlocked(),
    readPriceBook(),
  ]);
  const refused = new Map<string, string>();
  for (const house of houses) {
    const match = findBlockedPoolRow(blocked, house, linkedHandles(house, people));
    if (match) refused.set(house.property_id, `blocked operator: ${match.operator}`);
  }
  const ratePct = priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null;
  const day = today();
  const match = async (lead: Lead, shortlist: Candidate[]): Promise<{ need: Need; matches: HouseMatches }> => {
    const inquiry = await readInquiry(lead.lead_id);
    const need = needOf(requirementOf(lead, inquiry), budgetAsked(lead, inquiry), inquiry);
    return { need, matches: matchHouses({ need, houses, shortlist, availability, ratePct, refused, today: day }) };
  };
  return { houses, people, match };
}

export async function matchesForLead(lead: Lead): Promise<{ need: Need; matches: HouseMatches }> {
  const [{ match }, shortlist] = await Promise.all([matcher(), readShortlist(lead.lead_id)]);
  return match(lead, shortlist.candidates);
}

/** Every open guest lead against every pool house, the leads in the order their work is due. */
export async function readHouseBoard(): Promise<HouseBoard> {
  const [{ houses, people, match }, leads] = await Promise.all([matcher(), readLeads()]);
  const open = byDue(leads.filter(isWorked));
  const shortlists = await readShortlists(open.map((lead) => lead.lead_id));
  const all = await Promise.all(
    open.map(async (lead, index) => ({ lead, ...(await match(lead, shortlists[index].candidates)) })),
  );
  return houseBoard(all, houses, people);
}
