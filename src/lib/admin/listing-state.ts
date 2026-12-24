import { PROPERTY_FACTS } from "@/lib/property-facts.generated";
import type { PublicFacts } from "@/lib/property-facts";
import { LISTING_TEXT_TO_CHECK } from "./listing-text.generated";
import { factsChanged, mergeLive, publicFacts, textToCheck } from "./public-facts";
import { SITE_HOUSE_POOL_ROWS } from "./site-house-rows";
import type { PoolProperty } from "./types";

/** What this deployment's pages show, by site slug. */
const LIVE: Record<string, PublicFacts> = PROPERTY_FACTS;

export type ListingState = {
  /** Facts changed in the CRM that the next build puts on the page. */
  updating: string[];
  /** What the CRM says that the page does not take, and why. */
  held: string[];
  /** Facts the page's own text may still say the old way. */
  text: string[];
};

/** One listed house's CRM row against its page, or null for a house with no page. */
export function listingState(row: PoolProperty, ratePct: number | null): ListingState | null {
  const slug = Object.keys(SITE_HOUSE_POOL_ROWS).find((one) => SITE_HOUSE_POOL_ROWS[one] === row.property_id);
  const live = slug ? LIVE[slug] : undefined;
  if (!slug || !live) return null;
  const next = mergeLive(live, publicFacts(row, ratePct));
  return {
    updating: factsChanged(live, next.facts),
    held: next.held,
    text: [...new Set([...(LISTING_TEXT_TO_CHECK[slug] ?? []), ...textToCheck(live, next.facts)])],
  };
}

/** What every page would show if it were built now, and whether that differs from what is live. */
export function pendingFacts(rows: PoolProperty[], ratePct: number | null) {
  const next: Record<string, PublicFacts> = {};
  const changes: string[] = [];
  for (const [slug, id] of Object.entries(SITE_HOUSE_POOL_ROWS)) {
    const live = LIVE[slug];
    const row = rows.find((one) => one.property_id === id);
    if (!live) continue;
    next[slug] = row ? mergeLive(live, publicFacts(row, ratePct)).facts : live;
    const changed = factsChanged(live, next[slug]);
    if (changed.length > 0) changes.push(`${id} ${slug}: ${changed.join(", ")}`);
  }
  return { next, changes };
}
