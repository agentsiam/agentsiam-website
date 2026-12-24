import { AREAS } from "@/lib/areas";
import type { BedKind, PublicFacts } from "@/lib/property-facts";
import { en, type Dictionary } from "@/i18n/dictionaries/en";
import { PROPERTY_FEATURES } from "./property-features";
import type { PoolProperty } from "./types";

/**
 * Reads one property pool row into the facts its public page shows.
 *
 * Only what is built here can reach the site: no name, owner, note, link or CRM ID is copied, so
 * a new column is private until someone adds it to PublicFacts on purpose. A cell that cannot be
 * read is named in `problems` and never guessed.
 *
 * Pure, and used three times: scripts/build-property-facts.mjs writes the site's facts with it,
 * the listing-facts cron compares the CRM with what is live, and the property page shows both.
 */

/** One landmark: name | walk or drive | minutes | distance | the day it was measured. */
const LANDMARK = /^([^|;]+?)\s*\|\s*(walk|drive)\s*\|\s*(\d{1,3}) min\s*\|\s*(\d+(?:\.\d+)?) (km|m)\s*\|\s*(\d{2}\/\d{2}\/\d{4})$/;
export type Landmark = { name: string; mode: "walk" | "drive"; minutes: number; km: number };

export const splitList = (value: string, by: string) =>
  value
    .split(by)
    .map((part) => part.trim())
    .filter(Boolean);

export function readLandmarks(value: string): { landmarks: Landmark[]; unread: string[] } {
  const landmarks: Landmark[] = [];
  const unread: string[] = [];
  for (const part of splitList(value, ";")) {
    const found = part.match(LANDMARK);
    if (!found) unread.push(part);
    else
      landmarks.push({
        name: found[1],
        mode: found[2] as Landmark["mode"],
        minutes: Number(found[3]),
        km: found[5] === "km" ? Number(found[4]) : Number(found[4]) / 1000,
      });
  }
  return { landmarks, unread };
}

const BED_KINDS: [RegExp, BedKind][] = [
  [/^king or queen/, "kingOrQueen"],
  [/^king/, "king"],
  [/^queen/, "queen"],
  [/^double/, "double"],
  [/^single/, "single"],
  [/^sofa bed/, "sofa"],
  [/^beds?\b/, "any"],
];

/** The beds in `bed_setup`, counted by kind. The cell stays plain words, "bedroom 1: 1 king, 1
 * sofa bed; bedroom 2: 1 queen": every number before a bed word is counted, and anything in
 * brackets is a remark. Floor mattresses are not beds. */
export function readBeds(value: string): { beds: PublicFacts["beds"]; other: string[] } {
  const beds: PublicFacts["beds"] = [];
  const other: string[] = [];
  const words = value.toLowerCase().replace(/\([^)]*\)/g, " ");
  for (const found of words.matchAll(
    /(\d+)\s+(king or queen|king|queen|double|single|sofa bed|pull-out|bunk|beds?\b)/g,
  )) {
    const count = Number(found[1]);
    const kind = BED_KINDS.find(([pattern]) => pattern.test(found[2]))?.[1];
    if (!kind) {
      other.push(found[2]);
      continue;
    }
    const same = beds.find((bed) => bed.kind === kind);
    if (same) same.count += count;
    else beds.push({ count, kind });
  }
  // Always in one order, whatever order the rooms were written in.
  const rank = (kind: BedKind) => BED_KINDS.findIndex(([, one]) => one === kind);
  beds.sort((a, b) => rank(a.kind) - rank(b.kind));
  return { beds, other };
}

/** The landmark names the site has in every language, by their English wording. */
const NEARBY_KEYS = new Map(
  Object.entries(en)
    .filter(([key]) => /^near[A-Z]/.test(key))
    .map(([key, text]) => [text.toLowerCase(), key as keyof Dictionary]),
);

/** The all-in price rule, on the Property type in property.ts. `ratePct` is the price book's. The
 * page and the property's PDF both print this, so the two cannot disagree. */
export function allInPrice(
  row: PoolProperty,
  ratePct: number | null,
  problems: string[] = [],
): { fromPrice: number | null; monthlyPrice?: number } {
  const amount = (key: "monthly_short_let_thb" | "nightly_from_thb") => {
    const value = (row[key] ?? "").trim().replace(/,/g, "");
    if (!value) return null;
    if (/^\d+(\.\d+)?$/.test(value) && Number(value) > 0) return Number(value);
    problems.push(`${key} is not a bare number`);
    return null;
  };
  const monthly = amount("monthly_short_let_thb");
  const nightly = amount("nightly_from_thb");
  let pct = 0;
  const own = (row.fee_pct_renter ?? "").trim();
  if (own) {
    pct = Number(own);
  } else if ((row.fee_paid_by ?? "").trim().toLowerCase() === "renter") {
    if (ratePct === null) {
      if (monthly !== null || nightly !== null) problems.push("the price book's renter fee could not be read");
      return { fromPrice: null };
    }
    pct = ratePct;
  }
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    problems.push("fee_pct_renter is not a percentage");
    return { fromPrice: null };
  }
  // In hundredths, so 16,000 plus 15% is 18,400 and not a rounding error above it.
  const allIn = (rent: number) => Math.ceil(Math.round(rent * (100 + pct)) / 100);
  const upToTen = (value: number) => Math.ceil(value / 10) * 10;
  if (monthly !== null) return { fromPrice: upToTen(allIn(monthly) / 30), monthlyPrice: allIn(monthly) };
  return { fromPrice: nightly === null ? null : pct ? upToTen(allIn(nightly)) : nightly };
}

const TYPES: Record<string, PublicFacts["type"]> = {
  condo: "apartment",
  townhouse: "townhouse",
  house: "house",
  villa: "villa",
};

/** Metres between two points, near enough at this scale. */
function metres(a: [number, number], b: [number, number]): number {
  const north = (a[0] - b[0]) * 111_320;
  const east = (a[1] - b[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(north, east);
}

/** Closer than this, the public point gives the house away. */
const TOO_CLOSE_M = 100;

export type ReadFacts = {
  /** Null when a fact the page cannot do without is missing or unreadable. */
  facts: PublicFacts | null;
  /** Cells that could not be read or must not be published, in plain words. */
  problems: string[];
  /** Read, but with no wording on the site, so not shown. Not an error. */
  notShown: string[];
};

export function publicFacts(row: PoolProperty, ratePct: number | null): ReadFacts {
  const cell = (key: keyof PoolProperty) => String(row[key] ?? "").trim();
  const problems: string[] = [];
  const notShown: string[] = [];
  const number = (key: keyof PoolProperty, pattern: RegExp, says: string) => {
    const value = cell(key);
    if (!value) return null;
    if (pattern.test(value)) return Number(value);
    problems.push(`${key} is not ${says}`);
    return null;
  };

  const type = TYPES[cell("property_type")];
  if (!type) problems.push("property_type is blank or not on the list");
  const areaSlug = cell("area_key");
  const area = AREAS.some((one) => one.slug === areaSlug);
  if (!area) problems.push("area_key is blank or not on the list");
  const studio = cell("bedrooms").toLowerCase() === "studio";
  const bedrooms = studio ? 0 : number("bedrooms", /^\d{1,2}$/, "a bare number or studio");
  if (bedrooms === null && !cell("bedrooms")) problems.push("bedrooms is blank");
  if (studio) problems.push("a studio has no wording on the site yet");

  const point = cell("public_point").match(/^(\d{2}\.\d+), ?(\d{2,3}\.\d+)$/);
  if (!point) problems.push("public_point is blank or not a latitude and longitude");
  const pin = cell("map_link").match(/(\d{2}\.\d{3,}),\s*(\d{2,3}\.\d{3,})/);
  const exact =
    point && pin && metres([Number(point[1]), Number(point[2])], [Number(pin[1]), Number(pin[2])]) < TOO_CLOSE_M;
  if (exact) problems.push("public_point is the house itself, so it is not published");

  const { beds, other } = readBeds(cell("bed_setup"));
  if (other.length > 0) notShown.push(`beds: ${[...new Set(other)].join(", ")} has no wording on the site`);

  const listed = splitList(cell("features"), ",");
  const unknown = listed.filter((one) => !(one in PROPERTY_FEATURES));
  if (unknown.length > 0) problems.push(`features has ${unknown.join(", ")}, not on the list`);
  const pool = cell("pool");
  const features = [
    ...(pool === "private" || pool === "shared" ? ["pool"] : []),
    ...listed.map((one) => PROPERTY_FEATURES[one]).filter((one): one is string => Boolean(one)),
  ];

  const { landmarks, unread } = readLandmarks(cell("landmarks"));
  if (unread.length > 0) problems.push(`landmarks could not be read: ${unread.join("; ")}`);
  const nearby: NonNullable<PublicFacts["nearby"]> = [];
  for (const one of landmarks) {
    const labelKey = NEARBY_KEYS.get(one.name.toLowerCase());
    if (labelKey && one.mode === "drive") nearby.push({ labelKey, driveMinutes: one.minutes, km: one.km });
    else notShown.push(`landmark ${one.name}: ${labelKey ? "the page shows drives only" : "not translated for the site"}`);
  }

  const time = (key: "check_in" | "check_out") => {
    const value = cell(key);
    if (!value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return value;
    problems.push(`${key} is not a time such as 14:00`);
    return "";
  };
  const checkIn = time("check_in");
  const checkOut = time("check_out");
  const bathrooms = number("bathrooms", /^\d{1,2}(\.5)?$/, "a bare number");
  const maxGuests = number("max_guests", /^[1-9]\d?$/, "a bare number");
  const minStay = number("min_nights", /^[1-9]\d{0,2}$/, "a bare number");
  const sizeSqm = number("size_sqm", /^[1-9]\d{0,3}$/, "a bare number");
  const price = allInPrice(row, ratePct, problems);

  if (!type || !area || bedrooms === null || studio || !point || exact) return { facts: null, problems, notShown };
  return {
    facts: {
      type,
      areaSlug,
      lat: Number(point[1]),
      lng: Number(point[2]),
      bedrooms,
      bathrooms,
      maxGuests,
      minStay,
      ...price,
      features,
      beds,
      privatePool: pool === "private",
      sizeSqm,
      ...(nearby.length > 0 ? { nearby } : {}),
      checkIn,
      checkOut,
    },
    problems,
    notShown,
  };
}

/* ---------------------------------------------------------------------------------------
 * The CRM against what a page shows.
 * ------------------------------------------------------------------------------------- */

const WORDS: Record<keyof PublicFacts, string> = {
  type: "property type",
  areaSlug: "area",
  lat: "map point",
  lng: "map point",
  bedrooms: "bedrooms",
  bathrooms: "bathrooms",
  maxGuests: "most guests",
  minStay: "minimum stay",
  fromPrice: "nightly price",
  monthlyPrice: "monthly price",
  features: "features",
  beds: "beds",
  privatePool: "pool",
  sizeSqm: "size",
  nearby: "landmarks",
  checkIn: "check-in",
  checkOut: "check-out",
};

/** The facts that differ, in plain words. */
export function factsChanged(from: PublicFacts, to: PublicFacts): string[] {
  const keys = Object.keys(WORDS) as (keyof PublicFacts)[];
  const say = (value: unknown) =>
    value === null || value === undefined || value === "" ? "blank" : typeof value === "object" ? null : String(value);
  const lines = keys
    .filter((key) => JSON.stringify(from[key] ?? null) !== JSON.stringify(to[key] ?? null))
    .map((key) => {
      const [was, is] = [say(from[key]), say(to[key])];
      return key === "lat" || key === "lng" || was === null || is === null
        ? WORDS[key]
        : `${WORDS[key]} ${was} to ${is}`;
    });
  return [...new Set(lines)];
}

/** Facts a page's own text may repeat, so a change to one means reading the text again. Prices
 * and times are never written into it. */
const NOT_IN_TEXT: (keyof PublicFacts)[] = ["fromPrice", "monthlyPrice", "checkIn", "checkOut", "lat", "lng"];

export function textToCheck(from: PublicFacts, to: PublicFacts): string[] {
  const same = Object.fromEntries(NOT_IN_TEXT.map((key) => [key, from[key]]));
  return factsChanged(from, { ...to, ...same } as PublicFacts);
}

export type Merged = {
  facts: PublicFacts;
  /** Why the CRM's answer is not what the page shows, when it is not. */
  held: string[];
};

/**
 * What a page that is already live shows: the CRM's facts, except the map point. A point moves
 * only when a person regenerates the committed file, because one typed from the owner's own pin
 * would publish where the house is. A row that cannot be read whole leaves the page as it was.
 */
export function mergeLive(current: PublicFacts, read: ReadFacts): Merged {
  if (!read.facts) return { facts: current, held: read.problems };
  const moved = read.facts.lat !== current.lat || read.facts.lng !== current.lng;
  return {
    facts: { ...read.facts, lat: current.lat, lng: current.lng },
    held: [...read.problems, ...(moved ? ["the map point changed, and a person checks it before it is shown"] : [])],
  };
}
