import { findBlockedPoolRow } from "./blocked";
import { budgetAsked, matchHouses, needOf, type HouseMatches, type Need } from "./house-match";
import { introductionFee, requirementOf } from "./owner-delivery";
import { linkedHandles } from "./property-person";
import { readAvailability, readBlocked, readInquiry, readPeople, readPriceBook, readProperties, readShortlist } from "./store";
import { today, type Lead } from "./types";

/**
 * The house matches for one guest lead, read from the store, for the agent API. The lead's page
 * works them out from what it has already read, with the same two functions. Any file that cannot
 * be read refuses the whole answer: a list worked out without the bookings or the blocked list
 * would suggest a house that must not be.
 */
export async function matchesForLead(lead: Lead): Promise<{ need: Need; matches: HouseMatches }> {
  const [inquiry, houses, shortlist, availability, people, blocked, priceBook] = await Promise.all([
    readInquiry(lead.lead_id),
    readProperties(),
    readShortlist(lead.lead_id),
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
  const need = needOf(requirementOf(lead, inquiry), budgetAsked(lead, inquiry), inquiry);
  const matches = matchHouses({
    need,
    houses,
    shortlist: shortlist.candidates,
    availability,
    ratePct: priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null,
    refused,
    today: today(),
  });
  return { need, matches };
}
