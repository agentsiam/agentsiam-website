/**
 * Which houses belong to which owner lead, across the two places a house can be recorded.
 *
 * A pool house names its owner lead in its own `owner_lead_id` column. A house listed on
 * agentsiam.com for enquiry is named here, by its site slug, because src/lib/property.ts ships
 * to the browser and a CRM ID has no business in the public JavaScript. The pairs below are
 * the ones each house's operations folder in agentsiam-consulting names
 * (`as-operations/properties/pending_<name>/`, the `owner_id` note in its property profile).
 * Add a line when a listed house gains an owner lead.
 */

import { PROPERTIES, type Property } from "@/lib/property";
import { SITE_HOUSE_POOL_ROWS } from "./site-house-rows";
import type { PoolProperty } from "./types";

export const SITE_HOUSE_OWNER_LEADS: Record<string, string> = {
  cosmoshouse: "L-0002",
  atriumvilla: "L-0004",
  courtyardvilla: "L-0004",
  gardenvilla: "L-0004",
  jasminevilla: "L-0004",
  midcenturyvilla: "L-0004",
  silveroakvilla: "L-0004",
  changkhlanpoolvilla: "L-0007",
  gardenpavilion: "L-0006",
  thaigardenhouse: "L-0006",
  arisecharoenmueang: "L-0012",
  saraphitinyhouse: "L-0012",
  saraphitinyhouse2: "L-0012",
  changkhlantownhouse: "L-0008",
  hangdonggardenhouse: "L-0015",
  bantawaigardenestate: "L-0026",
};

export type OwnerHouses = { pool: PoolProperty[]; site: Property[] };

/** Every house an owner lead is linked to: pool rows by their column, listed houses by the
 * list above. A listed house that is also one of those pool rows is shown once, as the pool
 * row, whose own page links to its listing. */
export function housesOfOwner(leadId: string, pool: PoolProperty[]): OwnerHouses {
  const poolRows = pool.filter((row) => (row.owner_lead_id ?? "").trim() === leadId);
  const poolIds = new Set(poolRows.map((row) => row.property_id));
  return {
    pool: poolRows,
    site: PROPERTIES.filter(
      (house) =>
        SITE_HOUSE_OWNER_LEADS[house.slug] === leadId &&
        !poolIds.has(SITE_HOUSE_POOL_ROWS[house.slug] ?? ""),
    ),
  };
}

/** The house on agentsiam.com that is this pool row, if it has a page. */
export function siteHouseOfPoolRow(propertyId: string): Property | undefined {
  return PROPERTIES.find((house) => SITE_HOUSE_POOL_ROWS[house.slug] === propertyId);
}
