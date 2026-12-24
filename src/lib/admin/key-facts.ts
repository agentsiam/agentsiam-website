import { readLandmarks, splitList } from "./property-features";
import type { PoolProperty } from "./types";

/**
 * Which of a pool property's own fields its PDF still needs. The status, the PDF and the Key facts
 * box on the property's page all ask here, so they cannot disagree. Pure, and used in the browser:
 * the box says what is missing while it is being typed.
 */

/** The fewest tiles under "What this place has". */
const PDF_FEATURES = 4;

type Row = Partial<Record<keyof PoolProperty, string>>;
const cell = (row: Row, key: keyof PoolProperty) => String(row[key] ?? "").trim();

/** "unknown" in the bed cell is an answer still missing, unless a number of beds follows it. */
function bedsKnown(row: Row): boolean {
  const beds = cell(row, "bed_setup");
  return beds !== "" && (!/^unknown\b/i.test(beds) || /\d+\s*beds?\b/i.test(beds));
}

/** Each field the PDF is short of, with the words the status says it in. */
export function pdfFactGaps(row: Row): { key: keyof PoolProperty; says: string }[] {
  const things = splitList(cell(row, "features"), ",").length;
  const gaps: [keyof PoolProperty, boolean, string][] = [
    ["property_type", cell(row, "property_type") !== "", "the property type"],
    ["area", cell(row, "area") !== "", "the area"],
    ["max_guests", cell(row, "max_guests") !== "", "most guests"],
    ["bedrooms", cell(row, "bedrooms") !== "", "bedrooms"],
    ["bed_setup", bedsKnown(row), "beds"],
    ["bathrooms", cell(row, "bathrooms") !== "", "bathrooms"],
    ["public_point", cell(row, "public_point") !== "", "a public point near it"],
    ["features", things >= PDF_FEATURES, `${PDF_FEATURES} things it has, ${things} so far`],
    [
      "landmarks",
      readLandmarks(cell(row, "landmarks")).landmarks.length > 0,
      "one landmark measured from the public point",
    ],
  ];
  return gaps.filter(([, met]) => !met).map(([key, , says]) => ({ key, says }));
}

/** What to say on each field of the Key facts box that is still needed, by field. `listed` is a
 * house with a page on agentsiam.com, whose price shows without the terms field. */
export function keyFactNeeds(row: Row, listed: boolean): Record<string, string> {
  const needs: Record<string, string> = {};
  for (const { key } of pdfFactGaps(row)) needs[key] = "Needed for the PDF";
  if (needs.features) {
    needs.features += `: ${PDF_FEATURES}, ${splitList(cell(row, "features"), ",").length} so far`;
  }
  if (!cell(row, "monthly_short_let_thb") && !cell(row, "nightly_from_thb")) {
    needs.monthly_short_let_thb = needs.nightly_from_thb = "One price needed for the PDF with price";
  }
  if (!listed && cell(row, "g2_terms_agreed").toLowerCase() !== "yes") {
    needs.g2_terms_agreed = "Yes needed for the PDF with price";
  }
  return needs;
}
