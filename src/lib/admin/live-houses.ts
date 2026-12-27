import { HOUSE_PAGES } from "@/lib/house-pages.generated";
import { LISTED_HOUSES } from "@/lib/listed-houses.generated";
import type { SiteHouse } from "./house-page";
import { SITE_HOUSE_ROWS } from "./site-house-rows.generated";

/** The listed houses as this deployment's pages show them. */
export const LIVE_HOUSES: SiteHouse[] = LISTED_HOUSES.map((house) => ({
  ...SITE_HOUSE_ROWS[house.slug],
  house,
  page: HOUSE_PAGES[house.slug],
}));
