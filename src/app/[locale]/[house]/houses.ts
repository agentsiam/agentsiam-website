import { LOCALES } from "@/i18n/config";
import { HOUSE_PAGES } from "@/lib/house-pages.generated";
import { LISTED_HOUSES } from "@/lib/listed-houses.generated";
import type { Property } from "@/lib/property";

/** Every listed house in every language, for the page and its share card to be built once. */
export function houseParams() {
  return LISTED_HOUSES.flatMap(({ slug }) => LOCALES.map((locale) => ({ locale, house: slug })));
}

/** What the share card shows, in English in every language, as the card itself is. */
export function cardAlt(property: Property): string {
  return [property.title, HOUSE_PAGES[property.slug]?.card].filter(Boolean).join(", ");
}
