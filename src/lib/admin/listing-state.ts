import { PROPERTY_FACTS } from "@/lib/property-facts.generated";
import type { PublicFacts } from "@/lib/property-facts";
import { HOUSE_PHOTOS } from "./house-photos.generated";
import { LISTING_TEXT_TO_CHECK } from "./listing-text.generated";
import { photosChanged, type LivePhoto } from "./page-photos";
import { factsChanged, mergeLive, publicFacts, textToCheck } from "./public-facts";
import { SITE_HOUSE_POOL_ROWS } from "./site-house-rows";
import type { PagePhotos } from "./store";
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

/** The photos this deployment's pages show, by site slug. */
const LIVE_PHOTOS: Record<string, LivePhoto[]> = HOUSE_PHOTOS;

/** One listed house's CRM row and photos against its page, or null for a house with no page.
 * `photos` is null when they could not be read, and then nothing is said about them. */
export function listingState(row: PoolProperty, ratePct: number | null, photos: PagePhotos | null): ListingState | null {
  const slug = Object.keys(SITE_HOUSE_POOL_ROWS).find((one) => SITE_HOUSE_POOL_ROWS[one] === row.property_id);
  const live = slug ? LIVE[slug] : undefined;
  if (!slug || !live) return null;
  const next = mergeLive(live, publicFacts(row, ratePct));
  return {
    updating: [
      ...factsChanged(live, next.facts),
      ...(photos && !photos.problem ? photosChanged(LIVE_PHOTOS[slug] ?? [], photos.photos) : []),
    ],
    held: [
      ...next.held,
      ...(photos?.problem ? [`its photo changes, because ${photos.problem}`] : []),
      ...(photos?.gone ?? []).map((file) => `the photo ${file}, which is no longer in the folder`),
    ],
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

/** The same for the photos: every page's list as it would be built now, and what differs. A list
 * that cannot be used changes nothing, since no build could be made from it. */
export function pendingPhotos(read: Record<string, PagePhotos>) {
  const next: Record<string, LivePhoto[]> = {};
  const changes: string[] = [];
  const problems: string[] = [];
  for (const [slug, id] of Object.entries(SITE_HOUSE_POOL_ROWS)) {
    const live = LIVE_PHOTOS[slug] ?? [];
    const now = read[slug];
    next[slug] = now && !now.problem ? now.photos : live;
    if (now?.problem) problems.push(`${id} ${slug}: ${now.problem}`);
    const changed = photosChanged(live, next[slug]);
    if (changed.length > 0) changes.push(`${id} ${slug}: ${changed.join(", ")}`);
  }
  return { next, changes, problems };
}
