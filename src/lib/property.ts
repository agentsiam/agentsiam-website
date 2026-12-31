/**
 * The houses on the site, as one source.
 *
 * Only Lotus House is written here. Every other house comes whole from the document store.
 *
 * The design handoff insists the host and review data behind the homepage rail and the
 * property page come from a single source so the two cannot drift apart. This is that
 * source. It ships with real data for the one property that exists; the handoff's 50
 * Chiang Mai listings are invented and are deliberately not imported -- the design's whole
 * argument is that nothing on the site is a claim a reader could not check.
 *
 * Nothing here is a rating, a price or a photograph, because none of those exist yet as
 * verified data. Add them when they do, rather than filling the shape.
 */

import { AREAS, type Area } from "@/lib/areas";
import { PHOTOS, type Photo } from "@/lib/photos.generated";
import type { Dictionary } from "@/i18n";
import type { ListedHouse } from "@/lib/listed-house";
import { LISTED_HOUSES } from "@/lib/listed-houses.generated";
import type { BedKind } from "@/lib/property-facts";

export type Property = {
  /**
   * The URL path segment, `/lotushouse`. A URL and a label, never a key: anything that
   * looks a house up, stores a reference to one or names it to another system goes through
   * `unitKey()`. Decision 110 in the consulting decisions log; the rule is the ID mapping in
   * as-context/03-systems/beds24-conventions.md.
   *
   * Never a bare number, so it cannot be mistaken for a Beds24 ID, and never the consulting
   * folder's slug: those carry street numbers (`36ChangKhlan`), and this module ships to the
   * browser, so a folder slug here would publish where the house is (decision 88).
   */
  slug: string;
  /**
   * The set in the photo manifest this house's photographs are in. A storage location named
   * once, deliberately not derived from `slug` or from the key, so a URL change or a house
   * going live in Beds24 moves no photographs.
   */
  photoSet: string;
  /**
   * Filename fragment of the photo a tile leads with, where the manifest's first photo is
   * wrong for a lead role. Unset means the manifest's first photo, as before.
   */
  coverPhoto?: string;
  title: string;
  /** Area slug, resolved against src/lib/areas.ts. One spelling of a neighbourhood. */
  areaSlug: string;
  /**
   * Which city, so search can filter without guessing from the address. Only Chiang Mai
   * is live; see CITIES.
   */
  citySlug: string;
  /**
   * A public point a few hundred metres from the house, never the house. Where the map pin
   * goes and what the distance-to-centre badge is measured from. This module reaches the
   * browser through client components, so an exact coordinate here is published in the
   * JavaScript of every page. Exact coordinates are booking-confirmation material
   * (as-context/03-systems/property-profile-schema.md in the consulting repo) and live in
   * the property profile and Beds24, not here. Paul, 08/11/2026.
   */
  lat: number;
  lng: number;
  /**
   * Radius in metres of the neighbourhood circle on the page map, when the default 600 would
   * leave the house outside it. Set from the distance between this public point and the
   * profile's pin, never published as that distance.
   */
  mapRadius?: number;
  /**
   * Property type, from the handoff's filter vocabulary: apartment, townhouse, house or
   * villa. English is the key, so filtering stays language-independent.
   */
  type: "apartment" | "townhouse" | "house" | "villa";
  bedrooms: number;
  /**
   * Null where the profile does not state one, for the same reason as `maxGuests`:
   * the tile then prints no bathroom count and the bathroom filter does not exclude
   * the house, rather than publishing a number nobody gave.
   */
  bathrooms: number | null;
  /**
   * Nightly rate floor, for the "from THB x per night" on every tile, pin and page. A guide
   * only: the real number for a real stay comes from Beds24 via /api/booking/quote, and
   * nothing here is ever shown as a total. Null reads "Price on request".
   *
   * The price rule (Nils, 07/12/2026): a figure is all in. Where the pool row's
   * `fee_paid_by` is renter, the renter's fee is inside it and never shown separately; check
   * that column before setting one. A house let by the month carries `monthlyPrice` and this
   * is derived from it: the monthly total over 30, rounded up to the next 10 THB. That is a
   * display figure for comparing houses, not a nightly rate anyone can book.
   */
  fromPrice: number | null;
  /**
   * The whole month's rate, all in, for a house let by the month only. Shown on the house's
   * own page as "THB x for a full month", the real price; tiles and the map show the nightly
   * `fromPrice` like every other house.
   */
  monthlyPrice?: number;
  /** Filterable amenities, English keys for the same reason as `type`. */
  features: string[];
  /**
   * Beds24's own identifiers for this property. Not secrets -- the property ID is in the
   * public booking-page URL -- so they live here with the rest of the property's facts
   * rather than in an env var. The refresh token is the secret, and that is the only
   * Beds24 value that is one.
   *
   * Null for a house listed for enquiry only: not in Beds24 yet, so no price, no booking
   * panel, and its tile says it is not open for booking rather than showing a rate.
   */
  beds24: { propertyId: number; roomId: number } | null;
  /** AgentSiam looks after the house. Not the same as beds24: a house we run can still be enquiry only. */
  runByUs: boolean;
  /** ISO 4217, as configured on the Beds24 property. Prices are quoted in it. */
  currency: string;
  /**
   * Occupancy and stay rules, mirroring the Beds24 room so the UI can validate early.
   * `maxGuests` is null where the profile does not state it: the tile then prints no guest
   * count and the guest filter does not exclude the house, rather than a number nobody gave.
   */
  maxGuests: number | null;
  /**
   * Shortest stay, in nights. Tiles, pins and the
   * facts strip show it, and a date search drops the house when the stay is shorter. Null
   * where the owner has not given one: no line is shown and no search drops the house
   * (Nils, 07/12/2026), rather than a number nobody gave.
   */
  minStay: number | null;
  /**
   * Longest stay bookable online. Not a limit on what we will accept: longer stays are
   * priced by hand and go through enquiry, and this is what stops one request from
   * holding a year of nights.
   */
  maxStay: number;
  /**
   * Walking or driving times to named places, measured on a route rather than looked
   * up. Absent where nothing is measured.
   */
  nearby?: { labelKey: keyof Dictionary; mode: "walk" | "drive"; minutes: number; km: number }[];
  /** Tailwind background class for the tile fill. Solid brand colour, not a photo. */
  fill: string;
  /** Text colour that meets contrast on `fill`. */
  onFill: string;
  /** The beds, counted by kind; propertyFacts() words them in the reader's language. */
  beds: { count: number; kind: BedKind }[];
  /** A pool of the house's own. A shared one is in `features` only. */
  privatePool: boolean;
  /** Living area in square metres, null where nobody gave one. */
  sizeSqm: number | null;
  /**
   * What the facts strip adds after the facts above, for a house with something of its own to
   * say. Labels are dictionary keys and so are the values that are words, because English
   * literals here once rendered on /th and /zh.
   */
  extraFacts?: { labelKey: keyof Dictionary; value?: string; valueKey?: keyof Dictionary }[];
  /**
   * The lines of the folded "Security and safety" row, such as a camera. No row without one. A
   * hazard, such as stairs and toddlers, stays in the open list above it.
   */
  securityKeys?: (keyof Dictionary)[];
  /** Null until the profile asserts one. */
  address: string | null;
  checkIn: string;
  checkOut: string;
  /**
   * The platform's overall guest rating and review count, as the platform displays them,
   * read off the listing and dated. Update all three figures together whenever it is
   * re-read. `url` is the platform's own reviews page, so the figure can be checked.
   *
   * Never published as rating structured data, count or no count: Google's review-snippet
   * rules say not to aggregate ratings from other websites, and these come off a channel.
   * The review text itself stays on the channel too: Airbnb's terms license reviews to
   * Airbnb and limit reuse of platform content to using the platform. Research in
   * as-work/2026-11-28-listing-optimisation/ in the consulting repo.
   */
  /** No url field on purpose: the site never links to an OTA. narrative-system.md s.7. */
  rating?: { value: number; count?: number; source: string; givenOn: string };
};

export const LOTUS_HOUSE = {
  slug: "lotushouse",
  photoSet: "lotushouse",
  // The living room, as the homepage hero. The manifest's first frame is the rooftop tub with a
  // guest and a beer, ruled out of lead roles by the 18/08/2026 photo QA; Paul, 06/11/2026.
  coverPhoto: "20240411_052358",
  title: "Lotus House",
  taglineKey: "lotusTagline",
  areaSlug: "chang-khlan",
  citySlug: "chiang-mai",
  // Public point, not the house: see the type.
  lat: 18.767,
  lng: 98.9943,
  type: "townhouse",
  bedrooms: 2,
  bathrooms: 2,
  fromPrice: 3400,
  features: ["rooftop", "kitchen", "wifi", "smart-tv", "parking", "safe", "soaking-tub"],
  // Room "2 Bed Room / 3-floor Entire Townhouse". One room type, one unit.
  beds24: { propertyId: 275645, roomId: 576144 },
  runByUs: true,
  currency: "THB",
  // Both read off the Beds24 room. They are duplicated here so the panel can reject an
  // impossible stay before spending an API call, not so the site can decide the rules:
  // Beds24 still has the final say on every quote and every request.
  maxGuests: 4,
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  beds: [{ count: 2, kind: "king" }],
  privatePool: false,
  sizeSqm: null,
  extraFacts: [
    { labelKey: "factKitchen", value: "1" },
    { labelKey: "factRooftop", value: "1" },
  ],
  descriptionKeys: ["lotusDesc1", "lotusDesc2"],
  // Not here: this module reaches the browser. The address lives in the property profile
  // and Beds24 and goes out in the booking confirmation. Paul, 08/11/2026.
  address: null,
  checkIn: "15:00",
  checkOut: "12:00",
  houseRuleKeys: ["ruleNoPets", "ruleLimitedMobility", "ruleWheelchair"],
  securityKeys: ["outdoorCamera"],
  // Read off the Airbnb listing 28/11/2026: "Rated 4.88 out of 5 from 67 reviews."
  rating: {
    value: 4.88,
    count: 67,
    source: "Airbnb",
    givenOn: "2026-11-28",
  },
} satisfies Property & {
  beds24: NonNullable<Property["beds24"]>;
  taglineKey: keyof Dictionary;
  descriptionKeys: (keyof Dictionary)[];
  houseRuleKeys: (keyof Dictionary)[];
};

/**
 * A listed house, enquiry only, so no Beds24 IDs, no booking panel
 * and a price only where its row has one. Everything about it comes from the document store
 * (src/lib/listed-house.ts), so a house is added, changed or taken down there and never here.
 */
function listed(house: ListedHouse): Property {
  return {
    ...house.facts,
    slug: house.slug,
    photoSet: house.slug,
    title: house.title,
    mapRadius: house.mapRadius,
    rating: house.rating,
    citySlug: "chiang-mai",
    beds24: null,
    runByUs: house.runByUs === true,
    currency: "THB",
    maxStay: 90,
    fill: "bg-ink",
    onFill: "text-white",
    address: null,
  };
}

/** Lotus House, then the listed houses in the order their pages went up. */
export const PROPERTIES: Property[] = [LOTUS_HOUSE, ...LISTED_HOUSES.map(listed)];

/** A listed house by its address, or undefined when it has no page now. */
export function listedHouse(slug: string): Property | undefined {
  return PROPERTIES.find((property) => property.slug === slug && !property.beds24);
}

/**
 * The one house that stands for the company wherever a page needs a single property and
 * is not a property's own page: the homepage hero and closing links, the contact aside,
 * the 404 link list, the proof photographs on /how-it-works, the /house-for-rent-chiang-mai
 * link, and the two share cards that belong to a route rather than to a house.
 *
 * It is a setting here because it used to be seven separate imports of LOTUS_HOUSE, which
 * made the flagship a constant rather than a decision. AgentSiam letting property it does
 * not manage means the house that fronts the company and the house it happens to run stop
 * being the same thing, and that change should be one line.
 *
 * Typed as Property on purpose. Reading a Lotus-House-specific field off this constant
 * should fail to compile, because whatever it points at next may not have one.
 *
 * TWO THINGS THIS DOES NOT MOVE.
 *
 * The booking engine. src/lib/beds24.ts, the three routes under src/app/api/booking/, the
 * Stripe webhook and src/components/booking-panel.tsx all still read LOTUS_HOUSE directly,
 * and they are right to. They are not showing a featured property, they are taking money
 * for the only property this site can sell, and pointing them here would offer a checkout
 * for a house with no Beds24 room behind it.
 *
 * The homepage hero photographs. page.tsx imports a Lotus House file by path and picks a
 * second by filename, because a static import is what gives Next the dimensions and the
 * blur placeholder, and neither can be derived from a slug. Changing this setting changes
 * every link and title; the hero imagery is a second edit in the same commit.
 */
export const FEATURED_PROPERTY: Property = LOTUS_HOUSE;

/**
 * The key a house is known by everywhere: in lookups, in stored records, in anything sent to
 * another system. Decision 110.
 *
 * Its Beds24 property ID, as a string, once Beds24 has created the property. Until then its
 * `slug`, which is public and names no street: a house listed here and not yet in Beds24 is a
 * normal and lasting state, and it has no other name that may reach a browser. The day Beds24
 * creates it, the key becomes the ID in one commit (its line in `GUIDE_START` in
 * src/lib/guide-start.ts, and anything stored against the slug) while the URL stays where it is.
 *
 * A slug is never all digits (checked below), so the two kinds cannot collide.
 */
export function unitKey(property: Pick<Property, "slug" | "beds24">): string {
  return property.beds24 ? String(property.beds24.propertyId) : property.slug;
}

/** The house a key names, or undefined. */
export function propertyByKey(key: string): Property | undefined {
  return PROPERTIES.find((property) => unitKey(property) === key);
}

// Fail the build, not a page, if two houses could answer to one key or a slug could pass for
// a Beds24 ID.
{
  const seen = new Set<string>();
  for (const property of PROPERTIES) {
    if (/^\d+$/.test(property.slug)) {
      throw new Error(`Property slug "${property.slug}" is all digits and would read as a Beds24 ID.`);
    }
    const key = unitKey(property);
    if (seen.has(key)) throw new Error(`Two properties share the key "${key}".`);
    seen.add(key);
  }
}

/**
 * The area a property sits in.
 *
 * Returns the Area object rather than a name so callers get the vibe line, the
 * coordinates and the slug together -- and so a neighbourhood is spelled in exactly one
 * place. Undefined only if a property names an area that does not exist, which is a data
 * error worth surfacing rather than papering over with a fallback string.
 */
/**
 * The one photograph that stands for a property: the frame its `coverPhoto` names, or the
 * first in its set.
 *
 * Here rather than at each call site because two different trees now have to agree about
 * which frame a place is. The tile renders it on the server and the card over the
 * full-screen map renders it on the client, and a guest who taps a pin after scrolling
 * past the tile must not be shown a different house.
 */
export function propertyCoverPhoto(property: Property): Photo | undefined {
  const set = PHOTOS[property.photoSet] ?? [];
  return (
    (property.coverPhoto &&
      set.find((photo) => photo.file.includes(property.coverPhoto as string))) ||
    set[0]
  );
}

export function propertyArea(property: Property): Area | undefined {
  return AREAS.find((area) => area.slug === property.areaSlug);
}

/** Properties in a given area. Empty is a normal answer, not an error. */
export function propertiesInArea(areaSlug: string): Property[] {
  return PROPERTIES.filter((property) => property.areaSlug === areaSlug);
}

/** "1 night" or "{n} nights", in the dictionary's words. */
export function nightsLabel(t: Dictionary, n: number): string {
  return n === 1 ? t.oneNight : t.nightsCount.replace("{n}", String(n));
}

/**
 * The price line every tile, pin and page shows: "from THB x per night", or "Price on
 * request" where there is no figure. `money` formats the number for the reader's locale.
 */
export function nightlyPriceLabel(
  t: Dictionary,
  property: Pick<Property, "fromPrice" | "currency">,
  money: Intl.NumberFormat,
): { from: string; amount: string; per: string } | null {
  if (property.fromPrice === null) return null;
  return {
    from: t.fromPrice,
    amount: `${property.currency}\u00a0${money.format(property.fromPrice)}`,
    per: t.perNight,
  };
}

/**
 * The small line under a price: "per night · 2-night minimum". Without a figure it is the
 * minimum alone, and with neither it is empty, so the caller shows nothing.
 */
export function stayNote(t: Dictionary, property: Pick<Property, "fromPrice" | "minStay">): string {
  return [
    property.fromPrice !== null ? t.perNight : null,
    property.minStay !== null ? t.nightMinimum.replace("{n}", String(property.minStay)) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The details line on a card: "Villa · 9 guests · 3 bedrooms · 3.5 baths". A count the
 * profile does not give is left out, as everywhere else.
 */
export function propertyDetails(t: Dictionary, property: Property): string[] {
  const count = (n: number, one: string, many: string) =>
    (n === 1 ? one : many).replace("{n}", String(n));
  return [
    t[`type_${property.type}` as keyof Dictionary] ?? property.type,
    property.maxGuests !== null ? t.cardGuests.replace("{n}", String(property.maxGuests)) : null,
    count(property.bedrooms, t.cardBedroom, t.cardBedrooms),
    property.bathrooms !== null ? count(property.bathrooms, t.cardBath, t.cardBaths) : null,
  ].filter((part): part is string => Boolean(part));
}

const BED_WORDS: Record<BedKind, keyof Dictionary> = {
  king: "bedKing",
  queen: "bedQueen",
  double: "bedDouble",
  single: "bedSingle",
  sofa: "bedSofa",
  kingOrQueen: "bedKingOrQueen",
  any: "bedAny",
};

/**
 * The facts strip, resolved against a dictionary: guests, bedrooms, beds, bathrooms, a pool of
 * its own and the size, then what the house adds, then the minimum stay. One nobody has given is
 * left out. Short values only: the price has its own box beside the enquiry, as Lodgify's pages
 * put it beside the booking controls.
 */
export function propertyFacts(
  t: Dictionary,
  property: Property,
  own: { label: string; value: string }[] = [],
): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  const add = (labelKey: keyof Dictionary, value: string | number | null) => {
    if (value !== null && value !== "") facts.push({ label: t[labelKey], value: String(value) });
  };
  add("guests", property.maxGuests);
  add("bedrooms", property.bedrooms);
  add(
    "beds",
    property.beds.map((bed) => t[BED_WORDS[bed.kind]].replace("{n}", String(bed.count))).join(t.bedsJoin),
  );
  add("bathrooms", property.bathrooms);
  add("factPool", property.privatePool ? 1 : null);
  add("factLivingArea", property.sizeSqm && t.sizeValue.replace("{n}", String(property.sizeSqm)));
  for (const fact of property.extraFacts ?? []) {
    add(fact.labelKey, fact.valueKey ? t[fact.valueKey] : (fact.value ?? null));
  }
  facts.push(...own);
  add("minStayLabel", property.minStay === null ? null : nightsLabel(t, property.minStay));
  return facts;
}

/** Lotus House's rules, resolved. The safety line is added by the caller, not here: it is a
 *  standing recommendation rather than a rule, and only the property page shows it. */
export function propertyHouseRules(t: Dictionary, property: { houseRuleKeys: (keyof Dictionary)[] }): string[] {
  return property.houseRuleKeys.map((key) => t[key]);
}

/**
 * A rating as the platform prints it: Airbnb shows 4.88, not 4.9, and rounding up a figure
 * a guest can check against the listing is the one way to make it look invented.
 */
export function ratingLabel(rating: { value: number }): string {
  return Number.isInteger(rating.value) ? rating.value.toFixed(1) : String(rating.value);
}

/**
 * A channel's rating in words, or null. It is shown only with its review count, the channel and
 * the day it was read (narrative-system.md section 7), so a rating with no count is not shown.
 */
export function ratingText(
  t: Dictionary,
  property: Property,
  key: "ratingReviewsOn" | "ratingReviewsAria" = "ratingReviewsOn",
): string | null {
  const { rating } = property;
  if (!rating?.count) return null;
  return t[key]
    .replace("{r}", ratingLabel(rating))
    .replace("{n}", String(rating.count))
    .replace("{source}", rating.source)
    .replace("{d}", rating.givenOn.split("-").reverse().join("/"));
}

/** Who looks after the home, said on every card and page. */
export function lookedAfterBy(t: Dictionary, property: Property): string {
  return property.runByUs ? t.runByUs : t.runByOwner;
}
