/**
 * Where the header's Contact goes from each page, and what /contact reads off its address.
 *
 * /contact asks one question, renting or owning. A page that already answers it skips the
 * question: an owner page opens the owner form, a house page opens its own request form, a
 * search keeps its dates. Everywhere else Contact opens the question.
 *
 * Pure, and free of the property data, because the header is a client component on every
 * page: src/components/nav.tsx passes in the two lists of house slugs.
 */

export type ContactSide = "guest" | "owner";

/** What a search or an area page already knows, under the names the request form reads. */
export const CARRIED_PARAMS = ["from", "to", "guests", "beds", "area"] as const;

export type HouseSlugs = {
  /** Houses whose own page holds the request form, at #request. */
  withForm: readonly string[];
  /** Houses booked on their page, with no request form there. */
  bookable: readonly string[];
};

/** The bare path to /contact with a side chosen and anything else already known. */
export function contactPath(side: ContactSide, extra: Record<string, string> = {}): string {
  return `/contact?${new URLSearchParams({ for: side, ...extra })}`;
}

/** The bare path Contact leads to from `route`, a path without its locale prefix. */
export function contactTarget(route: string, houses: HouseSlugs): string {
  const [first = "", second = ""] = route.split("/").filter(Boolean);

  if (houses.withForm.includes(first)) return `/${first}#request`;
  if (houses.bookable.includes(first)) return contactPath("guest", { house: first });

  switch (first) {
    case "how-it-works":
      return "/how-it-works#owner-form";
    case "management":
      return contactPath("owner", second ? { city: second } : {});
    case "host-newsletter":
    case "short-term-rental-licence-chiang-mai":
      return contactPath("owner");
    case "house-for-rent-chiang-mai":
      return "/house-for-rent-chiang-mai#request";
    case "family-houses-chiang-mai":
      return "/family-houses-chiang-mai#request";
    case "destinations":
      return contactPath("guest", second ? { area: second } : {});
    case "properties":
    case "journal":
    case "chiang-mai-for-remote-work":
      return contactPath("guest");
    default:
      return "/contact";
  }
}

/** `target` with whatever the visitor has already searched for. Only a renter's /contact
 * takes it; a page's own form reads the page's own address. */
export function carrySearch(target: string, search: string): string {
  const [path, query = ""] = target.split("?");
  const params = new URLSearchParams(query);
  if (params.get("for") !== "guest") return target;
  const known = new URLSearchParams(search);
  for (const key of CARRIED_PARAMS) {
    const value = known.get(key);
    if (value && !params.has(key)) params.set(key, value);
  }
  return `${path}?${params}`;
}

/** The side an address has chosen, or null when the question is still open. A city with no
 * side is an owner: those links came from the city management pages. */
export function chosenSide(params: Pick<URLSearchParams, "get">): ContactSide | null {
  const side = params.get("for");
  if (side === "guest" || side === "owner") return side;
  return params.get("city") ? "owner" : null;
}
