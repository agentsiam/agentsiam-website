import { AREAS } from "@/lib/areas";
import { readLandmarks, splitList, type Landmark } from "@/lib/admin/property-features";
import { guestLimit } from "@/lib/admin/guest-limit";
import { pdfPriceGaps } from "@/lib/admin/key-facts";
import { allInPrice } from "@/lib/admin/public-facts";
import type { PoolProperty } from "@/lib/admin/types";
import { FEATURE_TILES } from "./sheet-parts";

/**
 * What a property's PDF says, worked out from its CRM row at the moment it is opened.
 *
 * Every fact and the price come from the row. The wording comes from the property's file in the
 * document store, property-pool-sheets/src/<p-id>.json, and a property without one still gets a
 * PDF, with a plain title made from its facts. Pure, so the tests load it alone.
 */

/** The wording file. Facts never go in it: {bedrooms} and {guests} are filled from the row. */
export type SheetWords = {
  area?: string;
  hero_label?: string;
  title?: string;
  short_title?: string;
  tagline?: string;
  description?: string;
  /** The row's own feature words, in the order to show. */
  amenities?: string[];
  amenity_labels?: Record<string, string>;
  included?: string[];
  where?: { line?: string; note?: string };
  point_note?: boolean;
  hero?: string[];
  gallery?: string[];
  gallery_full?: string[];
};

export type Sheet = {
  /** The row's run_by is agentsiam: AgentSiam looks after the house, not its owner. */
  runByUs: boolean;
  type: string;
  area: string;
  heroLabel: string;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  facts: [label: string, value: string][];
  tiles: [icon: string, label: string][];
  included: string[];
  where: { line: string; note: string };
  pointNote: boolean;
  landmarks: Landmark[];
  price: { amount: string; per: string } | null;
};

const TYPES: Record<string, string> = {
  condo: "Apartment",
  apartment: "Apartment",
  townhouse: "Townhouse",
  house: "House",
  villa: "Villa",
};

const BEDS = ["king or queen", "king", "queen", "double", "single", "sofa bed", "pull-out", "bunk", "bed"];

/** The beds counted by kind. Remarks in brackets and floor mattresses are not beds. */
export function bedWords(cell: string): string {
  const counts = new Map<string, number>();
  const words = cell.toLowerCase().replace(/\([^)]*\)/g, " ");
  for (const [, count, kind] of words.matchAll(
    /(\d+)\s+(king or queen|king|queen|double|single|sofa bed|pull-out|bunk|bed)s?\b/g,
  )) {
    counts.set(kind, (counts.get(kind) ?? 0) + Number(count));
  }
  return BEDS.filter((kind) => counts.has(kind))
    .map((kind) => (kind === "bed" ? String(counts.get(kind)) : `${counts.get(kind)} ${kind}`))
    .join(", ");
}

/** Wording that would go stale or give the house away, so it is never printed. */
const NOT_PRINTED: [RegExp, string][] = [
  [/(฿|\bbaht\b|\bTHB\b|\bUSD\b|\$\s?\d|per (night|month|week)|\/\s?(night|month))/i, "a typed price"],
  [/(\bsoi\s*\d|\bmoo\s*\d|\bhouse no|\b\d{5}\b|\b\d+\/\d+\b)/i, "an address"],
  [/(airbnb|booking\.com|agoda|facebook\.com|https?:\/\/)/i, "a listing link or platform name"],
];

const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export type SheetOptions = {
  /** The price book's renter fee, for a row that names no rate of its own. */
  ratePct: number | null;
  /** False prints "A price for your stay" in the price's place. */
  priced: boolean;
};

function sheetPrice(row: PoolProperty, ratePct: number | null): Sheet["price"] {
  const money = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
  const read = allInPrice(row, ratePct);
  if (read.monthlyPrice !== undefined) return { amount: `THB ${money.format(read.monthlyPrice)}`, per: "for a full month" };
  return read.fromPrice !== null ? { amount: `From THB ${money.format(read.fromPrice)}`, per: "per night" } : null;
}

/** What the PDF with a price still needs, field by field; empty when the price can show. A price
 * that is filled in and cannot be worked out is a gap too, with why. */
export function priceGaps(
  row: PoolProperty,
  ratePct: number | null,
  listed: boolean,
): { key: keyof PoolProperty; says: string; problem?: string }[] {
  const gaps = pdfPriceGaps(row, listed);
  if (gaps.some((gap) => gap.key === "monthly_short_let_thb") || sheetPrice(row, ratePct)) return gaps;
  const problems: string[] = [];
  allInPrice(row, ratePct, problems);
  return [{ key: "monthly_short_let_thb", says: "a price", problem: problems.join("; ") || "the price cannot be worked out" }, ...gaps];
}

/** The PDF's content, or what is wrong with the wording. The row's own gaps are pdfGaps' to name. */
export function sheetOf(
  row: PoolProperty,
  words: SheetWords,
  { ratePct, priced }: SheetOptions,
): { sheet: Sheet; problems: string[] } {
  const cell = (key: keyof PoolProperty) => String(row[key] ?? "").trim();
  const problems: string[] = [];
  const guests = String(guestLimit(row).guests ?? "");
  const fill = (text: string | undefined) => {
    const said = (text ?? "").replaceAll("{bedrooms}", cell("bedrooms")).replaceAll("{guests}", guests).trim();
    for (const [pattern, what] of NOT_PRINTED) {
      if (pattern.test(said)) problems.push(`its wording holds ${what}: ${said}`);
    }
    return said;
  };

  const type = TYPES[cell("property_type").toLowerCase()] ?? "House";
  const areaName = AREAS.find((one) => one.slug === cell("area_key"))?.name;
  const place = areaName ? `${areaName}, Chiang Mai` : "Chiang Mai";
  const studio = cell("bedrooms").toLowerCase() === "studio";
  const plain = `${studio ? "Studio" : `${cell("bedrooms")}-bedroom`} ${type.toLowerCase()}`;
  const title = fill(words.title) || `${plain}, ${areaName ?? "Chiang Mai"}`;

  const pool = cell("pool");
  const facts: [string, string][] = [
    ["Guests", guests],
    ["Bedrooms", capital(cell("bedrooms"))],
    ["Beds", bedWords(cell("bed_setup"))],
    ["Bathrooms", cell("bathrooms")],
  ];
  if (pool) facts.push(["Pool", capital(pool)]);

  // The wording may choose the order and leave some out. A thing the row no longer lists goes, and
  // one it lists that the wording never chose fills what is left, so the row always decides.
  const has = splitList(cell("features"), ",").filter((one) => one in FEATURE_TILES);
  const chosen = (words.amenities ?? []).filter((one) => typeof one === "string" && has.includes(one));
  const shown = [...chosen, ...has.filter((one) => !chosen.includes(one))].slice(0, 8);

  return {
    problems,
    sheet: {
      runByUs: row.run_by === "agentsiam",
      type,
      area: fill(words.area) || place,
      heroLabel: fill(words.hero_label) || place.replace(", ", " · "),
      title,
      shortTitle: fill(words.short_title) || title,
      tagline: fill(words.tagline),
      description: fill(words.description),
      facts,
      tiles: shown.map((one) => [FEATURE_TILES[one][0], words.amenity_labels?.[one] ?? FEATURE_TILES[one][1]]),
      included: (words.included ?? []).slice(0, 3).map(fill),
      where: { line: fill(words.where?.line) || place, note: fill(words.where?.note) },
      pointNote: words.point_note !== false,
      landmarks: readLandmarks(cell("landmarks")).landmarks.slice(0, 3),
      price: priced ? sheetPrice(row, ratePct) : null,
    },
  };
}

/** A plain file name for the PDF, with no CRM ID in it. */
export function sheetFileName(row: PoolProperty): string {
  const words = [
    /^\d+$/.test(String(row.bedrooms).trim()) ? `${String(row.bedrooms).trim()}-bedroom` : String(row.bedrooms),
    row.property_type,
    row.area_key || "chiang-mai",
  ];
  const slug = words.join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `agentsiam-${slug}.pdf`;
}
