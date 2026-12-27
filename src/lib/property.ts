/**
 * The houses on the site, as one source.
 *
 * A house AgentSiam does not manage keeps its facts in the CRM, spread in below as
 * PROPERTY_FACTS; only its wording, photos and rating are written here. (Paul, 24/12/2026)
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
import type { BedKind, PublicFacts } from "@/lib/property-facts";
import { PROPERTY_FACTS } from "@/lib/property-facts.generated";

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
   * The folder under src/photos/ this house's photographs sit in. A storage location named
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
  /** Dictionary keys, one per paragraph. Same reason as `extraFacts`. */
  descriptionKeys: (keyof Dictionary)[];
  /** Dictionary key for the one-line pitch under the title. */
  taglineKey: keyof Dictionary;
  /** Null until the profile asserts one. */
  address: string | null;
  checkIn: string;
  checkOut: string;
  /** Dictionary keys. These sit in the same list as the localised safety line, so an
   *  English literal here rendered the list half Thai and half English. */
  houseRuleKeys: (keyof Dictionary)[];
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
  /**
   * Enquiry pages only: this house's own answer where the shared villa wording was written
   * for K. Mike's villas and is not true of it. Each is a dictionary key; unset means the
   * shared string, as before. Null leaves that question off the page, for a house whose
   * profile does not answer it: a blank field is left off, never filled. A null `poolNote`
   * leaves the pool line out of "what this place is not", for a house whose owner has not said.
   */
  enquiryCopy?: Partial<
    Record<
      "parkingA" | "petsA" | "minStayA" | "exactA" | "poolNote" | "guestsA" | "addressA",
      keyof Dictionary | null
    >
  >;
  /**
   * Enquiry pages only: further lines for "what this place is not", after the pool line, each
   * a dictionary key and each a disclosure in the property profile. Unset means the pool line
   * alone, as before.
   */
  notLineKeys?: (keyof Dictionary)[];
  /**
   * One line under the price in the enquiry panel, for what the price leaves out: utilities
   * paid on top, a deposit. A dictionary key; unset prints nothing.
   */
  priceNoteKey?: keyof Dictionary;
  /**
   * A line under "for a full month" on the monthly price, for a house whose month is not all in.
   * Only where a fee is charged to the renter separately from the rent, by a decision for that
   * house; the nightly figure never carries it. A dictionary key; unset prints nothing.
   */
  monthlySuffixKey?: keyof Dictionary;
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
  // Read off the Airbnb listing 28/11/2026: "Rated 4.88 out of 5 from 67 reviews."
  rating: {
    value: 4.88,
    count: 67,
    source: "Airbnb",
    givenOn: "2026-11-28",
  },
} satisfies Property & { beds24: NonNullable<Property["beds24"]> };

/**
 * Listed for enquiry only: not in Beds24 yet, so no IDs, no price and no booking panel.
 * It is in PROPERTIES, so search, the map, the area pages and the sitemap show it, and its
 * tile says it is not open for booking. Its facts come from its CRM row.
 */
export const COSMOS_HOUSE: Property = {
  ...PROPERTY_FACTS.cosmoshouse,
  slug: "cosmoshouse",
  photoSet: "cosmoshouse",
  title: "Cosmos House",
  taglineKey: "cosmosTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["cosmosDesc1", "cosmosDesc2"],
  address: null,
  houseRuleKeys: ["ruleNoPets", "ruleNoSmokingIndoors", "ruleNoEvents"],
  extraFacts: [
    { labelKey: "factKitchen", value: "1" },
    { labelKey: "factRooftop", value: "1" },
  ],
};

/**
 * Listed for enquiry only, like Cosmos House: not in Beds24, no price, no booking panel.
 * Its facts come from its CRM row.
 */
export const MAE_RIM_HOUSE: Property = {
  ...PROPERTY_FACTS.maerimhouse,
  slug: "maerimhouse",
  photoSet: "maerimhouse",
  title: "Mae Rim House",
  taglineKey: "maeRimTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["maeRimDesc1", "maeRimDesc2"],
  address: null,
  houseRuleKeys: [],
  extraFacts: [
    { labelKey: "factWorkRoom", value: "1" },
    { labelKey: "factLand", valueKey: "maeRimLandValue" },
    { labelKey: "factParking", valueKey: "maeRimParkingValue" },
  ],
};

/**
 * K. Mike's pool villas, listed for enquiry only as Cosmos House and Mae Rim House are: no
 * Beds24 room, no booking panel, no quote.
 *
 * They carry a price where those two do not. `fromPrice` is 9000 on every one of them,
 * which is the floor of the 9,000 to 18,000 a night the agent advertises across the whole
 * collection rather than a figure for any single villa. Paul set it on 11/11/2026 knowing
 * that, and the tile says "by enquiry only" under the price so a reader is not shown a rate
 * that looks bookable.
 *
 * Courtyard, Jasmine and Silver Oak are three units in one development in Chang Khian and
 * share a street address and a map pin. The public point below is deliberately identical on
 * all three: they are in one place, and separating them on the map would draw a distinction
 * that does not exist.
 *
 * Its facts come from its CRM row. What the profile does not assert is not here.
 *
 * `nearby` is the profile's `proximity` block: driving times routed on 11/11/2026 from the
 * public point above, never from the house, against the same OSRM hosts the guide build
 * uses. The three Chang Khian villas share one set because they share one address.
 *
 * Every one of them carries the same safety disclosure, `villaPoolSupervision`, which the
 * page prints under "Limits to know before booking". It is the private-pool-supervision
 * entry in each profile. It says nothing about whether a pool is fenced because no source
 * states it; the day the agent answers, the profile changes and that string with it.
 */
export const COURTYARD_VILLA: Property = {
  ...PROPERTY_FACTS.courtyardvilla,
  slug: "courtyardvilla",
  photoSet: "courtyardvilla",
  title: "Courtyard Villa",
  taglineKey: "courtyardTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 4.75, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["courtyardDesc1", "courtyardDesc2"],
};

export const JASMINE_VILLA: Property = {
  ...PROPERTY_FACTS.jasminevilla,
  slug: "jasminevilla",
  photoSet: "jasminevilla",
  title: "Jasmine Villa",
  taglineKey: "jasmineTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 5.0, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["jasmineDesc1", "jasmineDesc2"],
};

export const SILVER_OAK_VILLA: Property = {
  ...PROPERTY_FACTS.silveroakvilla,
  slug: "silveroakvilla",
  photoSet: "silveroakvilla",
  title: "Silver Oak Villa",
  taglineKey: "silverOakTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 4.64, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["silverOakDesc1", "silverOakDesc2"],
};

export const MID_CENTURY_VILLA: Property = {
  ...PROPERTY_FACTS.midcenturyvilla,
  slug: "midcenturyvilla",
  photoSet: "midcenturyvilla",
  title: "Mid-Century Villa",
  taglineKey: "midCenturyTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 5.0, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["midCenturyDesc1", "midCenturyDesc2"],
};

export const ATRIUM_VILLA: Property = {
  ...PROPERTY_FACTS.atriumvilla,
  slug: "atriumvilla",
  photoSet: "atriumvilla",
  title: "Atrium Villa",
  taglineKey: "atriumTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 4.25, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["atriumDesc1", "atriumDesc2"],
};

export const GARDEN_VILLA: Property = {
  ...PROPERTY_FACTS.gardenvilla,
  slug: "gardenvilla",
  photoSet: "gardenvilla",
  title: "Garden Villa",
  taglineKey: "gardenTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: [],
  rating: { value: 4.63, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["gardenDesc1", "gardenDesc2"],
};

/**
 * A house AgentSiam does not manage, listed for enquiry only under S7 renter introduction:
 * the owner runs every let herself. Its facts come from its CRM row.
 */
export const CHANG_KHLAN_POOL_VILLA: Property = {
  ...PROPERTY_FACTS.changkhlanpoolvilla,
  slug: "changkhlanpoolvilla",
  photoSet: "changkhlanpoolvilla",
  title: "Chang Khlan Pool Villa",
  taglineKey: "ckpvTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  houseRuleKeys: ["ruleNoPets", "ruleNoSmokingIndoors", "ruleNoEvents"],
  rating: { value: 5.0, source: "Airbnb", givenOn: "2026-11-26" },
  descriptionKeys: ["ckpvDesc1", "ckpvDesc2"],
  enquiryCopy: {
    parkingA: "ckpvFaqParkingA",
    petsA: "ckpvFaqPetsA",
    minStayA: "ckpvFaqMinStayA",
    exactA: "ckpvFaqExactA",
    poolNote: "ckpvPoolNote",
  },
};

/**
 * Two houses AgentSiam does not manage, listed for enquiry only under S7 renter introduction,
 * renter-paid. They share one garden compound in Don Kaeo, Mae Rim, and one owner. Its facts come from its CRM row.
 *
 * The public point below is shared by both, as Courtyard, Jasmine and Silver Oak share one:
 * they are in one place. It is the compound's pin rounded to two decimals, a few hundred metres
 * from the gate. The pin itself is booking-confirmation material and never reaches this file.
 *
 * No claim is made about steps, stairs or how the shared pool is fenced: that is open in both
 * houses' open-items files, so the pool line says only that the pool is shared.
 */
export const GARDEN_PAVILION: Property = {
  ...PROPERTY_FACTS.gardenpavilion,
  slug: "gardenpavilion",
  photoSet: "gardenpavilion",
  title: "Garden Pavilion",
  taglineKey: "gpTagline",
  citySlug: "chiang-mai",
  // The house is just over 600m from this point, so the circle is widened to hold it.
  mapRadius: 900,
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["gpDesc1", "gpDesc2"],
  address: null,
  houseRuleKeys: ["ruleNoSmokingIndoors"],
  enquiryCopy: {
    parkingA: null,
    petsA: "donKaeoFaqPetsA",
    minStayA: "donKaeoFaqMinStayA",
    exactA: "donKaeoFaqExactA",
    poolNote: "donKaeoPoolNote",
    guestsA: "donKaeoFaqGuestsA",
    addressA: "donKaeoFaqAddressA",
  },
};

/**
 * The other house in the compound. Enquiry only and no price: the rent is not on file, so it
 * reads "Price on request". Its 30 night minimum is its own (Nils, 03/12/2026), on pool row
 * P-0024, though the spread from Garden Pavilion also carries it.
 */
export const THAI_GARDEN_HOUSE: Property = {
  ...GARDEN_PAVILION,
  // Cleared first: a fact this house lacks would otherwise be Garden Pavilion's.
  monthlyPrice: undefined,
  nearby: undefined,
  // Read as PublicFacts, where these two are optional: the build must pass whether or not the
  // CRM row has them today.
  ...(PROPERTY_FACTS.thaigardenhouse as PublicFacts),
  slug: "thaigardenhouse",
  photoSet: "thaigardenhouse",
  title: "Thai Garden House",
  taglineKey: "tghTagline",
  descriptionKeys: ["tghDesc1", "tghDesc2"],
};

/**
 * A condo unit AgentSiam does not manage, listed for enquiry only under S7 renter introduction,
 * renter-paid: the owner runs the let. Its facts come from its CRM row.
 */
export const ARISE_CHAROEN_MUEANG: Property = {
  ...PROPERTY_FACTS.arisecharoenmueang,
  slug: "arisecharoenmueang",
  photoSet: "arisecharoenmueang",
  title: "Arise Charoen Mueang 1-Bed",
  taglineKey: "acmTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["acmDesc1", "acmDesc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: null,
    guestsA: null,
    petsA: "donKaeoFaqPetsA",
    minStayA: "acmFaqMinStayA",
    exactA: "acmFaqExactA",
    poolNote: "acmPoolNote",
    addressA: "donKaeoFaqAddressA",
  },
};

/**
 * A townhouse AgentSiam does not manage, pool row P-0015 and owner lead L-0008, listed for
 * enquiry only under S7 renter introduction. Its facts come from its CRM row. No price: the owner's rent is not on file, so it reads "Price on request"
 * (Paul, 07/12/2026).
 */
export const CHANG_KHLAN_TOWNHOUSE: Property = {
  ...PROPERTY_FACTS.changkhlantownhouse,
  slug: "changkhlantownhouse",
  photoSet: "changkhlantownhouse",
  title: "Chang Khlan Townhouse",
  taglineKey: "ckthTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["ckthDesc1", "ckthDesc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: "ckthFaqParkingA",
    // Not in the owner's listing: left off rather than answered.
    petsA: null,
    minStayA: "ckpvFaqMinStayA",
    exactA: "ckthFaqExactA",
    poolNote: "ckthPoolNote",
  },
};

/**
 * A two-bedroom house AgentSiam does not manage, listed for enquiry only under S7 renter
 * introduction, renter-paid: the owner runs the let. Its facts come from its CRM row. The two bungalows on the same land are not part of the let and are not on
 * the page.
 */
export const HANG_DONG_GARDEN_HOUSE: Property = {
  ...PROPERTY_FACTS.hangdonggardenhouse,
  slug: "hangdonggardenhouse",
  photoSet: "hangdonggardenhouse",
  title: "Hang Dong Garden House",
  taglineKey: "hdghTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["hdghDesc1", "hdghDesc2"],
  address: null,
  houseRuleKeys: ["ruleNoSmokingIndoors"],
  enquiryCopy: {
    parkingA: null,
    petsA: "donKaeoFaqPetsA",
    minStayA: "donKaeoFaqMinStayA",
    exactA: "hdghFaqExactA",
    poolNote: "hdghNoPool",
    addressA: "donKaeoFaqAddressA",
  },
  notLineKeys: ["hdghOffCentre", "ruleNoSmokingIndoors"],
  priceNoteKey: "hdghPriceNote",
};

/**
 * A two-bedroom condo AgentSiam does not manage, pool row P-0019, listed for enquiry only under
 * S7 renter introduction. The unit is let through the owner's agent, as a co-agent. Its facts come from its CRM row.
 *
 * Let as a co-agent: AgentSiam takes a share of the agent's commission on the owner's side and the
 * rest of its fee on the renter's, as the pool row's fee columns say. The renter sees one all-in
 * price and no fee, as for every other house (price-book.md, renter_introduction_co_agent).
 */
export const CONDO_NEAR_CENTRAL_AIRPORT: Property = {
  ...PROPERTY_FACTS.condonearcentralairport,
  slug: "condonearcentralairport",
  photoSet: "condonearcentralairport",
  coverPhoto: "01-living-room-balcony",
  title: "Condo near Central Airport",
  taglineKey: "cncaTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["cncaDesc1", "cncaDesc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: null,
    guestsA: "cncaFaqGuestsA",
    minStayA: "cncaFaqMinStayA",
    petsA: "cncaFaqPetsA",
    exactA: "cncaFaqExactA",
    poolNote: "cncaNoPool",
    addressA: "donKaeoFaqAddressA",
  },
  priceNoteKey: "cncaPriceNote",
};

/**
 * A house AgentSiam does not manage, pool row P-0039, listed for enquiry only under S7 renter
 * introduction, renter-paid: the owner runs the let. Her second unit after P-0025, on the same
 * fee rules (Nils, 11/12/2026). Its facts come from its CRM row.
 */
export const SARAPHI_TINY_HOUSE: Property = {
  ...PROPERTY_FACTS.saraphitinyhouse,
  slug: "saraphitinyhouse",
  photoSet: "saraphitinyhouse",
  title: "Saraphi Tiny House I",
  taglineKey: "sthTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["sthDesc1", "sthDesc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: "sthFaqParkingA",
    guestsA: null,
    petsA: "sthFaqPetsA",
    minStayA: "sthFaqMinStayA",
    exactA: "sthFaqExactA",
    poolNote: "sthNoPool",
    addressA: "donKaeoFaqAddressA",
  },
  notLineKeys: ["sthNotTransport"],
};

/**
 * A house AgentSiam does not manage, pool row P-0040, listed for enquiry only under S7 renter
 * introduction, renter-paid: the owner runs the let. Her third unit, next door to P-0039, on the
 * same fee rules (Nils, 11/12/2026). Its facts come from its CRM row. She gave no size.
 */
export const SARAPHI_TINY_HOUSE_II: Property = {
  ...PROPERTY_FACTS.saraphitinyhouse2,
  slug: "saraphitinyhouse2",
  photoSet: "saraphitinyhouse2",
  title: "Saraphi Tiny House II",
  taglineKey: "sth2Tagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["sth2Desc1", "sth2Desc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: "sth2FaqParkingA",
    guestsA: null,
    petsA: "sthFaqPetsA",
    minStayA: "sthFaqMinStayA",
    exactA: "sth2FaqExactA",
    poolNote: "sthNoPool",
    addressA: "donKaeoFaqAddressA",
  },
  notLineKeys: ["sth2NotTransport"],
};

/**
 * Four villas in one garden compound, let together and listed for enquiry only under S7 renter
 * introduction, renter-paid. Its facts come from its CRM row.
 */
export const BAN_TAWAI_GARDEN_ESTATE: Property = {
  ...PROPERTY_FACTS.bantawaigardenestate,
  slug: "bantawaigardenestate",
  photoSet: "bantawaigardenestate",
  title: "Ban Tawai Garden Estate",
  taglineKey: "btgeTagline",
  citySlug: "chiang-mai",
  beds24: null,
  currency: "THB",
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  descriptionKeys: ["btgeDesc1", "btgeDesc2"],
  address: null,
  houseRuleKeys: [],
  enquiryCopy: {
    parkingA: "btgeFaqParkingA",
    petsA: "donKaeoFaqPetsA",
    exactA: "btgeFaqExactA",
    poolNote: "btgePoolNote",
    addressA: "donKaeoFaqAddressA",
  },
  notLineKeys: ["btgeNotTransport"],
};

export const PROPERTIES: Property[] = [
  LOTUS_HOUSE,
  COSMOS_HOUSE,
  MAE_RIM_HOUSE,
  COURTYARD_VILLA,
  JASMINE_VILLA,
  SILVER_OAK_VILLA,
  MID_CENTURY_VILLA,
  ATRIUM_VILLA,
  GARDEN_VILLA,
  CHANG_KHLAN_POOL_VILLA,
  GARDEN_PAVILION,
  THAI_GARDEN_HOUSE,
  ARISE_CHAROEN_MUEANG,
  CHANG_KHLAN_TOWNHOUSE,
  HANG_DONG_GARDEN_HOUSE,
  CONDO_NEAR_CENTRAL_AIRPORT,
  SARAPHI_TINY_HOUSE,
  SARAPHI_TINY_HOUSE_II,
  BAN_TAWAI_GARDEN_ESTATE,
];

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
  add("minStayLabel", property.minStay === null ? null : nightsLabel(t, property.minStay));
  return facts;
}

/** The house rules, resolved. The safety line is added by the caller, not here: it is a
 *  standing recommendation rather than a rule, and only the property page shows it. */
export function propertyHouseRules(t: Dictionary, property: Property): string[] {
  return property.houseRuleKeys.map((key) => t[key]);
}

/**
 * A rating as the platform prints it: Airbnb shows 4.88, not 4.9, and rounding up a figure
 * a guest can check against the listing is the one way to make it look invented.
 */
export function ratingLabel(rating: { value: number }): string {
  return Number.isInteger(rating.value) ? rating.value.toFixed(1) : String(rating.value);
}
