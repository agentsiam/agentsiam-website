import { HOUSE_PHOTOS } from "./house-photos.generated";
import { houseChanged, nextHouse, nextHouses, type SiteHouse } from "./house-page";
import { LIVE_HOUSES } from "./live-houses";
import { photosChanged, type LivePhoto } from "./page-photos";
import type { PagePhotos } from "./store";
import type { PoolProperty } from "./types";

export type ListingState = {
  /** What changed in the CRM that the next build puts on the page. */
  updating: string[];
  /** What the CRM says that the page does not take, and why. */
  held: string[];
  /** Facts the page's own text may still say the old way. */
  text: string[];
};

/** The photos this deployment's pages show, by address. */
const LIVE_PHOTOS: Record<string, LivePhoto[]> = HOUSE_PHOTOS;

/** One listed house's row, page.json and photos against its page, or null for a house with no page
 * and none on the way. `photos` is null when they could not be read, and then nothing is said
 * about them; `file` is what readPageJson gave. */
export function listingState(
  row: PoolProperty,
  ratePct: number | null,
  photos: PagePhotos | null,
  file: unknown,
): ListingState | null {
  const live = LIVE_HOUSES.find((one) => one.row === row.property_id) ?? null;
  const next = nextHouse(row, file, ratePct, live);
  if (!live) return next.site ? { updating: ["the page goes up"], held: next.held, text: [] } : null;
  if (!next.site) return { updating: ["the page is taken down"], held: [], text: [] };
  return {
    updating: [
      ...houseChanged(live, next.site),
      ...(photos && !photos.problem ? photosChanged(LIVE_PHOTOS[live.house.slug] ?? [], photos.photos) : []),
    ],
    held: [
      ...next.held,
      ...(photos?.problem ? [`its photo changes, because ${photos.problem}`] : []),
      ...(photos?.gone ?? []).map((file) => `the photo ${file}, which is no longer in the folder`),
    ],
    text: next.text,
  };
}

/** What every page would show if it were built now, and whether that differs from what is live. */
export function pendingHouses(rows: PoolProperty[], files: Record<string, unknown>, ratePct: number | null) {
  const next = nextHouses(rows, files, ratePct, LIVE_HOUSES);
  const changes: string[] = [];
  const say = (one: SiteHouse, words: string) => changes.push(`${one.row} ${one.house.slug}: ${words}`);
  for (const live of LIVE_HOUSES) {
    const now = next.houses.find((one) => one.row === live.row);
    const changed = now ? houseChanged(live, now) : ["the page is taken down"];
    if (changed.length > 0) say(live, changed.join(", "));
  }
  for (const now of next.houses) {
    if (!LIVE_HOUSES.some((one) => one.row === now.row)) say(now, "the page goes up");
  }
  return { next: next.houses, changes, held: next.held };
}

/** The same for the photos: every page's list as it would be built now, and what differs. A list
 * that cannot be used changes nothing, since no build could be made from it. */
export function pendingPhotos(houses: SiteHouse[], read: Record<string, PagePhotos>) {
  const next: Record<string, LivePhoto[]> = {};
  const changes: string[] = [];
  const problems: string[] = [];
  for (const { row: id, house: { slug } } of houses) {
    const live = LIVE_PHOTOS[slug] ?? [];
    const now = read[slug];
    next[slug] = now && !now.problem ? now.photos : live;
    if (now?.problem) problems.push(`${id} ${slug}: ${now.problem}`);
    const changed = photosChanged(live, next[slug]);
    if (changed.length > 0) changes.push(`${id} ${slug}: ${changed.join(", ")}`);
  }
  return { next, changes, problems };
}
