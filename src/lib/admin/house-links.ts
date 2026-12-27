/**
 * Which houses belong to which owner lead. A house names its owner lead in its own pool row, in
 * `owner_lead_id`, whether or not it is on agentsiam.com.
 *
 * The villas below are the exception: their rows name the partner who offers them, and the lead
 * they came with is only here. Not a list to add to.
 */

import { PROPERTIES, type Property } from "@/lib/property";
import { SITE_HOUSE_POOL_ROWS } from "./site-house-rows";
import type { PoolProperty } from "./types";

const VILLA_OWNER_LEAD: Record<string, string> = {
  atriumvilla: "L-0004",
  courtyardvilla: "L-0004",
  gardenvilla: "L-0004",
  jasminevilla: "L-0004",
  midcenturyvilla: "L-0004",
  silveroakvilla: "L-0004",
};

export type OwnerHouses = { pool: PoolProperty[]; site: Property[] };

/** Every house an owner lead is linked to: pool rows by their column, listed villas by the
 * list above. A listed house that is also one of those pool rows is shown once, as the pool
 * row, whose own page links to its listing. */
export function housesOfOwner(leadId: string, pool: PoolProperty[]): OwnerHouses {
  const poolRows = pool.filter((row) => (row.owner_lead_id ?? "").trim() === leadId);
  const poolIds = new Set(poolRows.map((row) => row.property_id));
  return {
    pool: poolRows,
    site: PROPERTIES.filter(
      (house) =>
        VILLA_OWNER_LEAD[house.slug] === leadId &&
        !poolIds.has(SITE_HOUSE_POOL_ROWS[house.slug] ?? ""),
    ),
  };
}

/** The house on agentsiam.com that is this pool row, if it has a page. */
export function siteHouseOfPoolRow(propertyId: string): Property | undefined {
  return PROPERTIES.find((house) => SITE_HOUSE_POOL_ROWS[house.slug] === propertyId);
}
