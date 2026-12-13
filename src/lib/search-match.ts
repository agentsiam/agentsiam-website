import type { Property } from "@/lib/property";
import type { SearchState } from "@/lib/search";

/**
 * Whether one property passes the filters, and nothing else.
 *
 * Its own module so the server, filtering the results, and the filter panel, counting a
 * draft before Apply, use one function and cannot disagree about what a filter means. The
 * page hands the panel only the facets below rather than whole properties. Imports here are
 * type-only.
 */
export type Facets = Pick<
  Property,
  "citySlug" | "areaSlug" | "type" | "bedrooms" | "bathrooms" | "maxGuests" | "features" | "minStay"
>;

export function facetsOf(property: Property): Facets {
  return {
    citySlug: property.citySlug,
    areaSlug: property.areaSlug,
    type: property.type,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    maxGuests: property.maxGuests,
    features: property.features,
    minStay: property.minStay,
  };
}

/**
 * The nights between the search's dates, or null where there are not two valid dates in
 * order. Calendar days in UTC, so no clock and no time zone can move the answer.
 */
export function stayNights(state: Pick<SearchState, "from" | "to">): number | null {
  if (!state.from || !state.to) return null;
  const from = Date.parse(`${state.from}T00:00:00Z`);
  const to = Date.parse(`${state.to}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) return null;
  return Math.round((to - from) / 86_400_000);
}

export function matchesFacets(property: Facets, state: SearchState): boolean {
  if (property.citySlug !== state.city) return false;
  if (state.areas.length && !state.areas.includes(property.areaSlug)) return false;
  if (state.types.length && !state.types.includes(property.type)) return false;
  if (state.bedrooms && property.bedrooms < state.bedrooms) return false;
  // A property whose profile does not state a bathroom or guest count is not excluded by
  // that filter, because excluding it would be answering a question nobody has asked the
  // owner yet.
  if (state.bathrooms && property.bathrooms !== null && property.bathrooms < state.bathrooms)
    return false;
  if (state.guests && property.maxGuests !== null && property.maxGuests < state.guests)
    return false;
  if (state.features.length && !state.features.every((f) => property.features.includes(f))) {
    return false;
  }
  // Same shape again: a house with no minimum on record is never dropped (Nils, 07/12/2026).
  const nights = stayNights(state);
  if (nights !== null && property.minStay !== null && property.minStay > nights) return false;
  return true;
}
