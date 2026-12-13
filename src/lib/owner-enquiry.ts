/**
 * What the owner form asks about the property and the owner's situation, and the words each
 * answer is allowed to be.
 *
 * One vocabulary, read by the form in the browser and by /api/contact on the server, so a
 * choice offered on screen and a choice the endpoint accepts cannot drift apart. Values are
 * English, as every chip value on the owner form is, so the record reads the same in any
 * language; the labels are in the dictionaries.
 *
 * Each question is here because something downstream needs it before a proposal can go:
 *
 * - The nurture playbook's stage 1 exit test asks for property type, bedrooms, area, listing
 *   status, how they run it today, and for a condo the juristic person's answer. Furnished,
 *   the opening date and the agreement's end are what it says stage 1 looks for in ICP5 and
 *   ICP4.
 * - Stage 0 settles a listed owner's ICP on occupancy, which the owner's own answer may do.
 * - The proposal builder's essentials add whether they already hold a permission, and its
 *   useful list adds whether the owner lives nearby or overseas.
 * - The entry ask, what the owner wants help with, is a CRM field of its own (`entry_ask`).
 * - The features are the hard and value gates in service-model.md, "The ICP", section 4.
 *   They are offered, not required: the site visit records them, this only starts the list.
 *
 * The playbook and service-model.md are in agentsiam-consulting, under as-context/.
 */

export const FURNISHED = ["Fully furnished", "Partly furnished", "Not furnished"] as const;
export type Furnished = (typeof FURNISHED)[number];

/** Rentable units, the CRM's `units`. The last value is written there as "3+". */
export const UNITS = ["1", "2", "3 or more"] as const;
export type Units = (typeof UNITS)[number];

export const FEATURES = [
  "Air conditioning in every bedroom",
  "Fibre internet",
  "Full kitchen",
  "Washing machine",
  "Off-street parking",
  "Private pool",
  "A desk to work at",
] as const;
export type Feature = (typeof FEATURES)[number];

/** For a condo only. Without written permission no proposal is possible (playbook, stage 1). */
export const CONDO_PERMISSION = ["Yes, in writing", "No", "Not sure"] as const;
export type CondoPermission = (typeof CONDO_PERMISSION)[number];

/** For a listed property only. The owner's own reading; the 60-night count still runs. */
export const OCCUPANCY = ["Most nights", "About half", "Fewer than half", "Not sure"] as const;
export type Occupancy = (typeof OCCUPANCY)[number];

/** For a property run by an agency or co-host now. */
export const AGREEMENT_END = ["Within 3 months", "Later than that", "No fixed end", "Not sure"] as const;
export type AgreementEnd = (typeof AGREEMENT_END)[number];

/** For a property not listed yet. */
export const OPENING = ["As soon as possible", "Within 3 months", "Later", "Not sure"] as const;
export type Opening = (typeof OPENING)[number];

export const LICENCE = ["Yes", "No", "Not sure"] as const;
export type Licence = (typeof LICENCE)[number];

/** What they want help with, and the service each answer names, as `entry_ask` writes it. */
export const HELP = {
  "Full management": "S3",
  "Cleaning and upkeep": "S4",
  "Getting a licence": "S2",
  "A study of whether it pays": "S1",
  Photos: "S5",
  "Not sure yet": "nothing",
} as const;
export type Help = keyof typeof HELP;
export const HELP_CHOICES = Object.keys(HELP) as Help[];

export const LIVES = ["In Chiang Mai", "Elsewhere in Thailand", "Outside Thailand"] as const;
export type Lives = (typeof LIVES)[number];

/** The answers as posted and as stored on the enquiry record. A blank is "not asked" or
 * "not answered"; which of the two is clear from the situation beside it. */
export type OwnerDetails = {
  furnished: string;
  units: string;
  features: string[];
  condo_permission: string;
  occupancy: string;
  agreement_end: string;
  opening: string;
  licence: string;
  help: string[];
  lives: string;
};

function one(value: unknown, allowed: readonly string[]): string {
  return typeof value === "string" && allowed.includes(value) ? value : "";
}

function many(value: unknown, allowed: readonly string[]): string[] {
  return Array.isArray(value) ? allowed.filter((item) => value.includes(item)) : [];
}

/** Whatever the browser sent, cut to the values above. Anything else is dropped. */
export function cleanOwnerDetails(value: unknown): OwnerDetails {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    furnished: one(input.furnished, FURNISHED),
    units: one(input.units, UNITS),
    features: many(input.features, FEATURES),
    condo_permission: one(input.condo_permission, CONDO_PERMISSION),
    occupancy: one(input.occupancy, OCCUPANCY),
    agreement_end: one(input.agreement_end, AGREEMENT_END),
    opening: one(input.opening, OPENING),
    licence: one(input.licence, LICENCE),
    help: many(input.help, HELP_CHOICES),
    lives: one(input.lives, LIVES),
  };
}

/** The `entry_ask` cell: the services named, separated by `; `, `nothing`, or blank. */
export function entryAskOf(details: OwnerDetails): string {
  const asks = details.help.map((help) => HELP[help as Help]);
  const services = asks.filter((ask) => ask !== "nothing");
  if (services.length > 0) return services.join("; ");
  return asks.length > 0 ? "nothing" : "";
}

/** The `units` cell. */
export function unitsCell(units: string): string {
  return units === "3 or more" ? "3+" : units;
}

/** The answers as labelled rows, in the order the form asks them, for the notification
 * email and the lead's notes. Unasked and unanswered questions are left out. */
export function detailRows(details: OwnerDetails): [string, string][] {
  const rows: [string, string][] = [
    ["Furnished", details.furnished],
    ["Units", details.units],
    ["Has", details.features.join(", ")],
    ["Building allows short stays", details.condo_permission],
    ["How booked", details.occupancy],
    ["Agreement ends", details.agreement_end],
    ["Wants to open", details.opening],
    ["Short-stay licence", details.licence],
    ["Wants help with", details.help.join(", ")],
    ["Lives", details.lives],
  ];
  return rows.filter(([, value]) => value !== "");
}
