/**
 * The properties AgentSiam manages, as one source.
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
   * Shortest stay, in nights, from the property profile's `min_nights`. Tiles, pins and the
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
   * Driving times from the door to named places, measured on a route rather than looked
   * up, from the property profile's `proximity` block. Absent where nothing is measured.
   */
  nearby?: { labelKey: keyof Dictionary; driveMinutes: number; km: number }[];
  /** Tailwind background class for the tile fill. Solid brand colour, not a photo. */
  fill: string;
  /** Text colour that meets contrast on `fill`. */
  onFill: string;
  /**
   * The facts strip. Labels are dictionary keys and so are the values that are words
   * rather than numbers, because until 06/09/2026 both were English literals here and
   * rendered "Guests / Bedrooms / Beds / 2 king" on /th and /zh, on two pages.
   */
  facts: { labelKey: keyof Dictionary; value?: string; valueKey?: keyof Dictionary }[];
  /** Dictionary keys, one per paragraph. Same reason as `facts`. */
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
   * profile does not answer it: a blank field is left off, never filled.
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
  facts: [
    { labelKey: "guests", value: "4" },
    { labelKey: "bedrooms", value: "2" },
    { labelKey: "beds", valueKey: "twoKingBeds" },
    { labelKey: "bathrooms", value: "2" },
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
 * tile says it is not open for booking. Every value here is a field the property profile
 * asserts; the rest waits for the walkthrough rather than being filled.
 */
export const COSMOS_HOUSE: Property = {
  slug: "cosmoshouse",
  photoSet: "cosmoshouse",
  title: "Cosmos House",
  taglineKey: "cosmosTagline",
  areaSlug: "chang-khlan",
  citySlug: "chiang-mai",
  // Public point, not the house: see the type.
  lat: 18.7663,
  lng: 98.9927,
  type: "townhouse",
  bedrooms: 2,
  bathrooms: 2,
  fromPrice: null,
  features: ["rooftop", "kitchen", "wifi", "smart-tv", "workspace", "washer", "parking", "safe", "soaking-tub"],
  beds24: null,
  currency: "THB",
  maxGuests: 4,
  minStay: 2,
  // The profile's min_nights.
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "guests", value: "4" },
    { labelKey: "bedrooms", value: "2" },
    { labelKey: "beds", valueKey: "twoKingBeds" },
    { labelKey: "bathrooms", value: "2" },
    { labelKey: "factKitchen", value: "1" },
    { labelKey: "factRooftop", value: "1" },
  ],
  descriptionKeys: ["cosmosDesc1", "cosmosDesc2"],
  address: null,
  checkIn: "15:00",
  checkOut: "12:00",
  houseRuleKeys: ["ruleNoPets", "ruleNoSmokingIndoors", "ruleNoEvents"],
};

/**
 * Listed for enquiry only, like Cosmos House: not in Beds24, no price, no booking panel.
 * Every value is a field in
 * as-operations/properties/pending_MaeRimHouse/MaeRimHouse-property-profile.md, which was
 * written from the owner's advert; what the advert does not say is left out rather than
 * filled.
 */
export const MAE_RIM_HOUSE: Property = {
  slug: "maerimhouse",
  photoSet: "maerimhouse",
  title: "Mae Rim House",
  taglineKey: "maeRimTagline",
  areaSlug: "mae-rim",
  citySlug: "chiang-mai",
  // Public point, not the house: see the type.
  lat: 19.0387,
  lng: 98.9453,
  type: "house",
  bedrooms: 2,
  bathrooms: 2,
  fromPrice: null,
  features: ["kitchen", "workspace", "washer", "parking"],
  beds24: null,
  currency: "THB",
  maxGuests: null,
  // The profile's min_nights is blank: not shown, and no date search drops the house.
  minStay: null,
  maxStay: 90,
  nearby: [
    { labelKey: "nearRajabhatMaeRim", driveMinutes: 7, km: 4.1 },
    { labelKey: "nearTaweerotMarket", driveMinutes: 7, km: 3.1 },
    { labelKey: "nearPremSchool", driveMinutes: 21, km: 16.9 },
    { labelKey: "nearKadFarangMaeRim", driveMinutes: 26, km: 20.9 },
  ],
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "bedrooms", value: "2" },
    { labelKey: "bathrooms", value: "2" },
    { labelKey: "factWorkRoom", value: "1" },
    { labelKey: "factLivingArea", valueKey: "maeRimLivingAreaValue" },
    { labelKey: "factLand", valueKey: "maeRimLandValue" },
    { labelKey: "factParking", valueKey: "maeRimParkingValue" },
  ],
  descriptionKeys: ["maeRimDesc1", "maeRimDesc2"],
  address: null,
  checkIn: "",
  checkOut: "",
  houseRuleKeys: [],
};

/**
 * K. Mike's pool villas, listed for enquiry only as Cosmos House and Mae Rim House are: no
 * Beds24 room, no booking panel, no quote.
 *
 * They carry a price where those two do not. `fromPrice` is 9000 on every one of them,
 * which is the floor of the 9,000 to 18,000 a night the owner advertises across the whole
 * collection rather than a figure for any single villa. Paul set it on 11/11/2026 knowing
 * that, and the tile says "by enquiry only" under the price so a reader is not shown a rate
 * that looks bookable.
 *
 * Courtyard, Jasmine and Silver Oak are three units in one development in Chang Khian and
 * share a street address and a map pin. The public point below is deliberately identical on
 * all three: they are in one place, and separating them on the map would draw a distinction
 * that does not exist.
 *
 * Every value here is a field in that villa's property profile in the consulting repo under
 * as-operations/properties/. What the profile does not assert is not here.
 *
 * `nearby` is the profile's `proximity` block: driving times routed on 11/11/2026 from the
 * public point above, never from the house, against the same OSRM hosts the guide build
 * uses. The three Chang Khian villas share one set because they share one address.
 *
 * Every one of them carries the same safety disclosure, `villaPoolSupervision`, which the
 * page prints under "Limits to know before booking". It is the private-pool-supervision
 * entry in each profile. It says nothing about whether a pool is fenced because no source
 * states it; the day the owner answers, the profile changes and that string with it.
 */
export const COURTYARD_VILLA: Property = {
  slug: "courtyardvilla",
  photoSet: "courtyardvilla",
  title: "Courtyard Villa",
  taglineKey: "courtyardTagline",
  areaSlug: "chang-khian",
  // Public point, not the house: see the type. The development sits a few hundred metres
  // south-west of it.
  lat: 18.8265,
  lng: 98.959,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 3,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026. They
  // replace an estimate that was materially wrong in each direction.
  bathrooms: 3.5,
  maxGuests: 9,
  features: ["pool", "garden", "kitchen", "bbq", "wifi", "tv"],
  facts: [
    { labelKey: "guests", value: "9" },
    { labelKey: "bedrooms", value: "3" },
    { labelKey: "beds", valueKey: "threeDoubleBeds" },
    { labelKey: "bathrooms", value: "3.5" },
    { labelKey: "factPool", value: "1" },
  ],
  nearby: [
    { labelKey: "nearNimmanhaemin", driveMinutes: 7, km: 4.9 },
    { labelKey: "nearMaya", driveMinutes: 6, km: 4.3 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 11, km: 7.3 },
    { labelKey: "nearCnxAirport", driveMinutes: 17, km: 11.4 },
  ],
  rating: { value: 4.75, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["courtyardDesc1", "courtyardDesc2"],
};

export const JASMINE_VILLA: Property = {
  slug: "jasminevilla",
  photoSet: "jasminevilla",
  title: "Jasmine Villa",
  taglineKey: "jasmineTagline",
  areaSlug: "chang-khian",
  lat: 18.8265,
  lng: 98.959,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 3,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026. They
  // replace an estimate that was materially wrong in each direction.
  bathrooms: 3.5,
  maxGuests: 9,
  features: ["pool", "kitchen", "bbq", "wifi", "tv"],
  facts: [
    { labelKey: "guests", value: "9" },
    { labelKey: "bedrooms", value: "3" },
    { labelKey: "beds", valueKey: "threeDoubleBeds" },
    { labelKey: "bathrooms", value: "3.5" },
    { labelKey: "factPool", value: "1" },
  ],
  nearby: [
    { labelKey: "nearNimmanhaemin", driveMinutes: 7, km: 4.9 },
    { labelKey: "nearMaya", driveMinutes: 6, km: 4.3 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 11, km: 7.3 },
    { labelKey: "nearCnxAirport", driveMinutes: 17, km: 11.4 },
  ],
  rating: { value: 5.0, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["jasmineDesc1", "jasmineDesc2"],
};

export const SILVER_OAK_VILLA: Property = {
  slug: "silveroakvilla",
  photoSet: "silveroakvilla",
  title: "Silver Oak Villa",
  taglineKey: "silverOakTagline",
  areaSlug: "chang-khian",
  lat: 18.8265,
  lng: 98.959,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 3,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026. They
  // replace an estimate that was materially wrong in each direction.
  bathrooms: 4,
  maxGuests: 10,
  features: ["pool", "garden", "kitchen", "bbq", "wifi", "tv"],
  facts: [
    { labelKey: "guests", value: "10" },
    { labelKey: "bedrooms", value: "3" },
    { labelKey: "beds", valueKey: "threeKingBeds" },
    { labelKey: "bathrooms", value: "4" },
    { labelKey: "factPool", value: "1" },
  ],
  nearby: [
    { labelKey: "nearNimmanhaemin", driveMinutes: 7, km: 4.9 },
    { labelKey: "nearMaya", driveMinutes: 6, km: 4.3 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 11, km: 7.3 },
    { labelKey: "nearCnxAirport", driveMinutes: 17, km: 11.4 },
  ],
  rating: { value: 4.64, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["silverOakDesc1", "silverOakDesc2"],
};

export const MID_CENTURY_VILLA: Property = {
  slug: "midcenturyvilla",
  photoSet: "midcenturyvilla",
  title: "Mid-Century Villa",
  taglineKey: "midCenturyTagline",
  areaSlug: "chang-phueak",
  // Public point, not the house: see the type.
  lat: 18.818,
  lng: 98.969,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 3,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026. They
  // replace an estimate that was materially wrong in each direction.
  bathrooms: 4,
  maxGuests: 9,
  features: ["pool", "kitchen", "bbq", "wifi", "tv"],
  facts: [
    { labelKey: "guests", value: "9" },
    { labelKey: "bedrooms", value: "3" },
    { labelKey: "beds", valueKey: "threeBedsUnstated" },
    { labelKey: "bathrooms", value: "4" },
    { labelKey: "factPool", value: "1" },
  ],
  nearby: [
    { labelKey: "nearNimmanhaemin", driveMinutes: 6, km: 4.1 },
    { labelKey: "nearMaya", driveMinutes: 6, km: 3.4 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 11, km: 6.3 },
    { labelKey: "nearCnxAirport", driveMinutes: 17, km: 10.5 },
  ],
  rating: { value: 5.0, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["midCenturyDesc1", "midCenturyDesc2"],
};

export const ATRIUM_VILLA: Property = {
  slug: "atriumvilla",
  photoSet: "atriumvilla",
  title: "Atrium Villa",
  taglineKey: "atriumTagline",
  areaSlug: "pa-daet",
  // Public point, not the house: see the type.
  lat: 18.7572,
  lng: 98.976,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 4,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026. They
  // replace an estimate that was materially wrong in each direction.
  bathrooms: 5,
  maxGuests: 12,
  features: ["pool", "garden", "kitchen", "bbq", "wifi", "tv"],
  facts: [
    { labelKey: "guests", value: "12" },
    { labelKey: "bedrooms", value: "4" },
    { labelKey: "beds", valueKey: "fourKingOrQueenBeds" },
    { labelKey: "bathrooms", value: "5" },
    { labelKey: "factPool", value: "1" },
  ],
  nearby: [
    { labelKey: "nearCentralAirport", driveMinutes: 5, km: 3.9 },
    { labelKey: "nearCnxAirport", driveMinutes: 8, km: 5.4 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 10, km: 7.3 },
    { labelKey: "nearNimmanhaemin", driveMinutes: 10, km: 7.6 },
  ],
  rating: { value: 4.25, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["atriumDesc1", "atriumDesc2"],
};

export const GARDEN_VILLA: Property = {
  slug: "gardenvilla",
  photoSet: "gardenvilla",
  title: "Garden Villa",
  taglineKey: "gardenTagline",
  areaSlug: "pa-daet",
  // Public point, not the house, and deliberately the same one as Atrium Villa: this is
  // 89/1 Pa Daet Road and that is 89, so they are neighbours and a separate point would
  // draw a distinction the street numbers do not support.
  lat: 18.7572,
  lng: 98.976,
  citySlug: "chiang-mai",
  type: "villa",
  fromPrice: 9000,
  beds24: null,
  currency: "THB",
  // An estimate in the profile, matched to Cosmos House, and shown anyway (Nils, 07/12/2026).
  minStay: 2,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  // What the owner advertises, from his own post, not an agreed AgentSiam time. The
  // cleaning file for each unit deliberately still carries AgentSiam's 15:00 and 12:00.
  checkIn: "14:00",
  checkOut: "11:00",
  houseRuleKeys: [],
  bedrooms: 4,
  // The owner's own Airbnb listing for this villa states both, read 11/11/2026.
  bathrooms: 5,
  maxGuests: 12,
  features: ["pool", "garden", "kitchen", "bbq", "wifi", "tv"],
  nearby: [
    { labelKey: "nearCentralAirport", driveMinutes: 5, km: 3.9 },
    { labelKey: "nearCnxAirport", driveMinutes: 8, km: 5.4 },
    { labelKey: "nearThaPhaeGate", driveMinutes: 10, km: 7.3 },
    { labelKey: "nearNimmanhaemin", driveMinutes: 10, km: 7.6 },
  ],
  facts: [
    { labelKey: "guests", value: "12" },
    { labelKey: "bedrooms", value: "4" },
    { labelKey: "beds", valueKey: "fourKingOrQueenBeds" },
    { labelKey: "bathrooms", value: "5" },
    { labelKey: "factPool", value: "1" },
  ],
  rating: { value: 4.63, source: "Airbnb", givenOn: "2026-11-11" },
  descriptionKeys: ["gardenDesc1", "gardenDesc2"],
};

/**
 * A house AgentSiam does not manage, listed for enquiry only under S7 renter introduction:
 * the owner runs every let herself. Every value is a field in
 * as-operations/properties/pending_ChangKhlanPoolVilla/ChangKhlanPoolVilla-property-profile.md,
 * written from the owner's own Airbnb listing and her messages.
 */
export const CHANG_KHLAN_POOL_VILLA: Property = {
  slug: "changkhlanpoolvilla",
  photoSet: "changkhlanpoolvilla",
  title: "Chang Khlan Pool Villa",
  taglineKey: "ckpvTagline",
  areaSlug: "chang-khlan",
  // Public point, not the house: the approximate location the owner's own Airbnb listing
  // publishes, rounded.
  lat: 18.782,
  lng: 99.003,
  citySlug: "chiang-mai",
  type: "villa",
  // The owner's own weekday nightly rate, as she gave it. Pool row P-0012 holds her rates.
  fromPrice: 14000,
  beds24: null,
  currency: "THB",
  // The owner has stated no minimum, so none is shown and no date search drops the house;
  // the page answers the question from `enquiryCopy`.
  minStay: null,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  address: null,
  checkIn: "15:00",
  checkOut: "11:00",
  houseRuleKeys: ["ruleNoPets", "ruleNoSmokingIndoors", "ruleNoEvents"],
  bedrooms: 5,
  bathrooms: 4.5,
  maxGuests: 12,
  features: ["pool", "rooftop", "kitchen", "smart-tv", "parking"],
  facts: [
    { labelKey: "guests", value: "12" },
    { labelKey: "bedrooms", value: "5" },
    { labelKey: "beds", valueKey: "fiveKingTwoSingleBeds" },
    { labelKey: "bathrooms", value: "4.5" },
    { labelKey: "factPool", value: "1" },
  ],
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
 * renter-paid. They share one garden compound in Don Kaeo, Mae Rim, and one owner. Every value
 * is a field in the property profile under as-operations/properties/pending_GardenPavilion/ and
 * pending_ThaiGardenHouse/ in the consulting repo; a blank or TODO field there is left off here.
 *
 * The public point below is shared by both, as Courtyard, Jasmine and Silver Oak share one:
 * they are in one place. It is the compound's pin rounded to two decimals, a few hundred metres
 * from the gate. The pin itself is booking-confirmation material and never reaches this file.
 *
 * No claim is made about steps, stairs or how the shared pool is fenced: that is open in both
 * houses' open-items files, so the pool line says only that the pool is shared.
 */
export const GARDEN_PAVILION: Property = {
  slug: "gardenpavilion",
  photoSet: "gardenpavilion",
  title: "Garden Pavilion",
  taglineKey: "gpTagline",
  areaSlug: "mae-rim",
  citySlug: "chiang-mai",
  // Public point, not the house: see above.
  lat: 18.88,
  lng: 98.97,
  // The house is just over 600m from this point, so the circle is widened to hold it.
  mapRadius: 900,
  type: "house",
  bedrooms: 1,
  bathrooms: 1,
  // 28,750 over 30, rounded up to the next 10. See the price rule on the type. The rent is on
  // pool row P-0007, whose fee_paid_by is renter.
  fromPrice: 960,
  // The owner's rent plus the renter's fee, for the whole month. The real price.
  monthlyPrice: 28750,
  features: ["pool", "kitchen", "washer"],
  beds24: null,
  currency: "THB",
  maxGuests: 2,
  // One month minimum (Nils, 03/12/2026).
  minStay: 30,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "guests", value: "2" },
    { labelKey: "bedrooms", value: "1" },
    { labelKey: "beds", valueKey: "oneKingBed" },
    { labelKey: "bathrooms", value: "1" },
  ],
  descriptionKeys: ["gpDesc1", "gpDesc2"],
  address: null,
  // Not in the profile: the owner runs the let.
  checkIn: "",
  checkOut: "",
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
  slug: "thaigardenhouse",
  photoSet: "thaigardenhouse",
  title: "Thai Garden House",
  taglineKey: "tghTagline",
  fromPrice: null,
  // Not Garden Pavilion's, which the spread would otherwise carry over: this house has no rent
  // on file, and its page read Garden Pavilion's month until 07/12/2026.
  monthlyPrice: undefined,
  features: ["pool"],
  facts: [
    { labelKey: "guests", value: "2" },
    { labelKey: "bedrooms", value: "1" },
    { labelKey: "beds", valueKey: "oneQueenOneSofaBed" },
    { labelKey: "bathrooms", value: "1" },
  ],
  descriptionKeys: ["tghDesc1", "tghDesc2"],
};

/**
 * A condo unit AgentSiam does not manage, listed for enquiry only under S7 renter introduction,
 * renter-paid: the owner runs the let. Every value is a field in
 * as-operations/properties/pending_AriseCharoenMueang/AriseCharoenMueang-property-profile.md in
 * the consulting repo; a blank or TODO field there is left off here, which is why the page
 * carries no bathroom, bed or guest count.
 */
export const ARISE_CHAROEN_MUEANG: Property = {
  slug: "arisecharoenmueang",
  photoSet: "arisecharoenmueang",
  title: "Arise Charoen Mueang 1-Bed",
  taglineKey: "acmTagline",
  areaSlug: "charoen-mueang",
  citySlug: "chiang-mai",
  // Public point, not the unit: a Street View viewpoint near the building on a property
  // portal, rounded to two decimals.
  lat: 18.78,
  lng: 99.03,
  type: "apartment",
  bedrooms: 1,
  bathrooms: null,
  // 25,300 over 30, rounded up to the next 10. See the price rule on the type. The rent is on
  // pool row P-0025, whose fee_paid_by is renter.
  fromPrice: 850,
  // The owner's month-to-month rent plus the renter's 15%, for the whole month. The real price.
  monthlyPrice: 25300,
  features: ["pool", "kitchen", "washer"],
  beds24: null,
  currency: "THB",
  maxGuests: null,
  // One month minimum (Paul, 06/12/2026).
  minStay: 30,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "bedrooms", value: "1" },
    { labelKey: "factLivingArea", valueKey: "acmSizeValue" },
  ],
  descriptionKeys: ["acmDesc1", "acmDesc2"],
  address: null,
  // Not in the profile: the owner runs the let.
  checkIn: "",
  checkOut: "",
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
 * enquiry only under S7 renter introduction. Every value is a field in
 * as-operations/properties/pending_ChangKhlanTownhouse/ChangKhlanTownhouse-property-profile.md
 * in the consulting repo, read off the owner's Airbnb listing and photographs; nothing has been
 * checked on site. No price: the owner's rent is not on file, so it reads "Price on request"
 * (Paul, 07/12/2026).
 */
export const CHANG_KHLAN_TOWNHOUSE: Property = {
  slug: "changkhlantownhouse",
  photoSet: "changkhlantownhouse",
  title: "Chang Khlan Townhouse",
  taglineKey: "ckthTagline",
  areaSlug: "chang-khlan",
  citySlug: "chiang-mai",
  // Public point, not the house: the approximate location the owner's Airbnb listing publishes,
  // rounded. The drive times below were routed from it.
  lat: 18.769,
  lng: 98.992,
  type: "townhouse",
  bedrooms: 3,
  bathrooms: 2,
  fromPrice: null,
  // The pool is the village's, shared: the share card names no pool, and `poolNote` says so.
  features: ["pool", "kitchen", "washer", "tv", "parking"],
  beds24: null,
  currency: "THB",
  maxGuests: 6,
  // The owner has stated no minimum, so none is shown and no date search drops the house.
  minStay: null,
  maxStay: 90,
  nearby: [
    { labelKey: "nearWuaLai", driveMinutes: 7, km: 2.4 },
    { labelKey: "nearNightBazaar", driveMinutes: 10, km: 3.5 },
    { labelKey: "nearCnxAirport", driveMinutes: 11, km: 6.1 },
  ],
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "guests", value: "6" },
    { labelKey: "bedrooms", value: "3" },
    { labelKey: "beds", valueKey: "ckthBeds" },
    { labelKey: "bathrooms", value: "2" },
  ],
  descriptionKeys: ["ckthDesc1", "ckthDesc2"],
  address: null,
  // From the owner's Airbnb listing.
  checkIn: "14:00",
  checkOut: "12:00",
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
 * introduction, renter-paid: the owner runs the let. Every value is a field in
 * as-operations/properties/pending_HangDongGardenHouse/HangDongGardenHouse-property-profile.md in
 * the consulting repo. The two bungalows on the same land are not part of the let and are not on
 * the page.
 */
export const HANG_DONG_GARDEN_HOUSE: Property = {
  slug: "hangdonggardenhouse",
  photoSet: "hangdonggardenhouse",
  title: "Hang Dong Garden House",
  taglineKey: "hdghTagline",
  areaSlug: "hang-dong",
  citySlug: "chiang-mai",
  // Public point, not the house: the owner's plus code rounded to two decimals, a few hundred
  // metres from the house.
  lat: 18.68,
  lng: 98.92,
  type: "house",
  bedrooms: 2,
  bathrooms: 2,
  // 25,300 over 30, rounded up to the next 10. See the price rule on the type. The rent is on
  // pool row P-0023, whose fee_paid_by is renter.
  fromPrice: 850,
  // The owner's monthly rent plus the renter's 15%, for the whole month. The real price.
  monthlyPrice: 25300,
  features: ["kitchen", "garden"],
  beds24: null,
  currency: "THB",
  maxGuests: 3,
  // One month or more (Nils, 07/12/2026).
  minStay: 30,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "guests", value: "3" },
    { labelKey: "bedrooms", value: "2" },
    { labelKey: "beds", valueKey: "oneKingOneSingleBed" },
    { labelKey: "bathrooms", value: "2" },
  ],
  descriptionKeys: ["hdghDesc1", "hdghDesc2"],
  address: null,
  // Not in the profile: the owner runs the let.
  checkIn: "",
  checkOut: "",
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
 * S7 renter introduction. The unit is let through the owner's agent, as a co-agent. Every value
 * is a field in as-operations/properties/pending_CondoNearCentralAirport/ in the consulting repo,
 * read off the agent's post and her LINE replies; nothing has been checked on site.
 *
 * The one house whose month is not all in (Nils, 11/12/2026): the agent's commission is shared
 * with AgentSiam on the owner's side, and AgentSiam charges the renter a further 10% commission
 * separately from the rent. So the month is the rent alone and reads "plus 10% commission", and
 * the nightly figure is that rent over 30 with no commission in it.
 */
export const CONDO_NEAR_CENTRAL_AIRPORT: Property = {
  slug: "condonearcentralairport",
  photoSet: "condonearcentralairport",
  coverPhoto: "01-living-room-balcony",
  title: "Condo near Central Airport",
  taglineKey: "cncaTagline",
  areaSlug: "pa-daet",
  citySlug: "chiang-mai",
  // Public point, not the unit: the building's Google Maps pin rounded to two decimals, a few
  // hundred metres from the building.
  lat: 18.77,
  lng: 98.98,
  type: "apartment",
  bedrooms: 2,
  bathrooms: 2,
  // 20,000 over 30, rounded up to the next 10. No commission inside it: see above.
  fromPrice: 670,
  // The rent for the whole month, before the renter's 10% commission.
  monthlyPrice: 20000,
  monthlySuffixKey: "plusCommission10",
  // No "kitchen": the photographs show a sink, a microwave and a kettle, and the agent's post an
  // electric stove, which is less than the "Full kitchen" the label reads.
  features: ["washer"],
  beds24: null,
  currency: "THB",
  // Two queen beds (Nils, 11/12/2026).
  maxGuests: 4,
  // One month minimum (Nils, 11/12/2026).
  minStay: 30,
  maxStay: 90,
  nearby: [
    { labelKey: "nearWatSriSuphan", driveMinutes: 4, km: 2.3 },
    { labelKey: "nearWuaLai", driveMinutes: 4, km: 2.7 },
  ],
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "guests", value: "4" },
    { labelKey: "bedrooms", value: "2" },
    { labelKey: "beds", valueKey: "twoQueenBeds" },
    { labelKey: "bathrooms", value: "2" },
    { labelKey: "factLivingArea", valueKey: "cncaSizeValue" },
  ],
  descriptionKeys: ["cncaDesc1", "cncaDesc2"],
  address: null,
  // Not stated: the owner's agent runs the let.
  checkIn: "",
  checkOut: "",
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
 * fee rules (Nils, 11/12/2026). Every value is a field on pool row P-0039 in the consulting repo,
 * read off the owner's post; nothing has been checked on site.
 */
export const SARAPHI_TINY_HOUSE: Property = {
  slug: "saraphitinyhouse",
  photoSet: "saraphitinyhouse",
  title: "Saraphi Tiny House I",
  taglineKey: "sthTagline",
  areaSlug: "saraphi",
  citySlug: "chiang-mai",
  // Public point, not the house: the owner's Google Maps pin rounded to two decimals.
  lat: 18.71,
  lng: 99.06,
  type: "house",
  bedrooms: 1,
  // A main bathroom and a half-bathroom off the bedroom, as pool row P-0039 records it.
  bathrooms: 1.5,
  // 18,400 over 30, rounded up to the next 10. See the price rule on the type.
  fromPrice: 620,
  // The owner's 16,000 plus the renter's 15%, for the whole month. Her 3-month rate, which is
  // also the rent for a 1 or 2 month let (Nils, 11/12/2026).
  monthlyPrice: 18400,
  features: ["kitchen", "wifi", "parking", "washer", "pet-friendly", "garden"],
  beds24: null,
  currency: "THB",
  maxGuests: null,
  // One month minimum (Nils, 11/12/2026).
  minStay: 30,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "bedrooms", value: "1" },
    { labelKey: "bathrooms", value: "1.5" },
    { labelKey: "factLivingArea", valueKey: "sthSizeValue" },
  ],
  descriptionKeys: ["sthDesc1", "sthDesc2"],
  address: null,
  // Not stated: the owner runs the let.
  checkIn: "",
  checkOut: "",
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
 * same fee rules (Nils, 11/12/2026). Every value is a field on pool row P-0040 in the consulting
 * repo, read off the owner's post; nothing has been checked on site. She gave no size.
 */
export const SARAPHI_TINY_HOUSE_II: Property = {
  slug: "saraphitinyhouse2",
  photoSet: "saraphitinyhouse2",
  title: "Saraphi Tiny House II",
  taglineKey: "sth2Tagline",
  areaSlug: "saraphi",
  citySlug: "chiang-mai",
  // Public point, not the house: the owner's Google Maps pin, the same as P-0039's, rounded to
  // two decimals.
  lat: 18.71,
  lng: 99.06,
  type: "house",
  bedrooms: 1,
  // "1.5 Bathrooms" in the owner's post.
  bathrooms: 1.5,
  // 18,400 over 30, rounded up to the next 10. See the price rule on the type.
  fromPrice: 620,
  // The owner's short-term 16,000 plus the renter's 15%, for the whole month (Nils, 11/12/2026).
  monthlyPrice: 18400,
  features: ["kitchen", "wifi", "parking", "washer", "pet-friendly", "workspace"],
  beds24: null,
  currency: "THB",
  maxGuests: null,
  // One month minimum (Nils, 11/12/2026).
  minStay: 30,
  maxStay: 90,
  fill: "bg-ink",
  onFill: "text-white",
  facts: [
    { labelKey: "bedrooms", value: "1" },
    { labelKey: "bathrooms", value: "1.5" },
  ],
  descriptionKeys: ["sth2Desc1", "sth2Desc2"],
  address: null,
  // Not stated: the owner runs the let.
  checkIn: "",
  checkOut: "",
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

/**
 * The facts strip, resolved against a dictionary, with the minimum stay after the
 * property's own facts where one is on record. Short values only: the price has its own
 * box beside the enquiry, as Lodgify's pages put it beside the booking controls.
 */
export function propertyFacts(
  t: Dictionary,
  property: Property,
): { label: string; value: string }[] {
  const facts = property.facts.map((fact) => ({
    label: t[fact.labelKey],
    value: fact.valueKey ? t[fact.valueKey] : (fact.value ?? ""),
  }));
  if (property.minStay !== null) {
    facts.push({ label: t.minStayLabel, value: nightsLabel(t, property.minStay) });
  }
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
