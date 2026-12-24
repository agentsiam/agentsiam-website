import { ownerGaps } from "./readiness";
import type { ListingState } from "./listing-state";
import type { People } from "./property-person";
import { readLandmarks, splitList } from "./public-facts";
import type { Contact, OwnerLead, PoolProperty } from "./types";

/**
 * Where one pool property stands on its four outputs: the owner lead, the property itself, its
 * PDF and its page on agentsiam.com, each with exactly what is missing.
 *
 * The bars are the document store's and are only computed here: the CRM README's "Minimum data"
 * for the first two, and product-system.md's "Minimums" for the PDF and the listing. Worked out
 * on every read and never written, as a lead's gaps are in readiness.ts.
 *
 * A PDF and a page take their facts from the row, so each also says when it no longer matches it.
 *
 * Some of a bar is not in any field, such as whether a screenshot really says yes. Those are
 * answered as `toCheck`, so nothing here calls a property ready on a fact nobody has looked at.
 *
 * Pure: the caller reads the files and passes them in, so the tests can load this alone.
 */

/** What the document store holds about a property beside its row. */
export type PropertyEvidence = {
  /** Photo file names in property-pool-photos/<P-id>/. */
  photos: string[];
  /** photos.json, the tags written while looking at each photo, or null when there is none. */
  tags: Record<string, PhotoTag> | null;
  /** Screenshots in its owner-replies/ folder. */
  ownerReplies: string[];
  /** Its finished PDFs in property-pool-sheets/. */
  sheets: string[];
  /** The cells its PDF was built from, as build_presentation.py stamps them in the PDF's spec, or
   * null for a PDF built before it did. */
  sheetFacts: Record<string, string> | null;
};

export type PhotoTag = { space?: string; exclude?: string; same_as?: string };

export const NO_EVIDENCE: PropertyEvidence = { photos: [], tags: null, ownerReplies: [], sheets: [], sheetFacts: null };

export type StatusLine = {
  output: "owner" | "property" | "pdf" | "listing";
  label: string;
  state: "done" | "ready" | "missing";
  missing: string[];
  /** What a person has to look at, because no field holds it. */
  toCheck: string[];
  /** The line as it is posted, after its number and label. */
  says: string;
};

export type PropertyStatus = { title: string; lines: StatusLine[]; text: string };

/** A hero of three and the smallest gallery, six: the fewest the PDF's photo selector accepts. */
const PDF_PHOTOS = 9;
/** The fewest tiles under "What this place has". */
const PDF_FEATURES = 4;

const cell = (row: object, key: string) => String((row as Record<string, unknown>)[key] ?? "").trim();
const filled = (row: object, keys: string[]) => keys.some((key) => cell(row, key) !== "");

/** The people a row links, looked up once. */
function linked(row: PoolProperty, people: People) {
  const leadId = cell(row, "owner_lead_id");
  const partnerId = cell(row, "partner_id");
  const lead = people.leads.find((one) => one.lead_id === leadId) ?? null;
  const partner = people.partners.find((one) => one.partner_id === partnerId) ?? null;
  const contactOf = (id: string) => (id ? (people.contacts.find((one) => one.contact_id === id) ?? null) : null);
  return {
    leadId,
    partnerId,
    lead,
    partner,
    leadContact: lead ? contactOf(cell(lead, "contact_id")) : null,
    partnerContact: partner ? contactOf(cell(partner, "contact_id")) : null,
  };
}

const CONTACT_REACH = ["email", "phone", "line_id", "line_user_id", "contact_notes"];

function reachable(row: PoolProperty, people: People): boolean {
  const { lead, partner, leadContact, partnerContact } = linked(row, people);
  const owner =
    lead !== null &&
    (leadContact ? filled(leadContact, CONTACT_REACH) : filled(lead, ["email", "line_id", "contact_info", "line_user_id"]));
  const agent =
    partner !== null &&
    (partnerContact ? filled(partnerContact, CONTACT_REACH) : filled(partner, ["contact_info", "line_user_id"]));
  return owner || agent;
}

/** Why the row's links lead nowhere, or an empty list when one of them is a record we hold. */
function linkGaps(row: PoolProperty, people: People): string[] {
  const { leadId, partnerId, lead, partner } = linked(row, people);
  const gone = [
    leadId && !lead ? `owner lead ${leadId}, which is not in the CRM` : "",
    partnerId && !partner ? `partner ${partnerId}, which is not in the CRM` : "",
  ].filter(Boolean);
  if (gone.length > 0) return gone;
  return lead || partner ? [] : ["an owner lead, or a partner for an agent"];
}

/** What a property is short of to be recorded at all. */
export function recordGaps(row: PoolProperty, people: People): string[] {
  const links = linkGaps(row, people);
  return [
    ...(cell(row, "name") ? [] : ["a name"]),
    ...(cell(row, "property_type") ? [] : ["the property type"]),
    ...(cell(row, "area") ? [] : ["the area"]),
    ...(cell(row, "source") ? [] : ["where it was found"]),
    ...links,
    ...(links.length === 0 && !reachable(row, people) ? ["a way to reach the owner or agent"] : []),
  ];
}

function offerGaps(row: PoolProperty, hasPhoto: boolean): string[] {
  return [
    ...(cell(row, "area_key") ? [] : ["the area for matching"]),
    ...(cell(row, "property_type") ? [] : ["the property type"]),
    ...(cell(row, "bedrooms") ? [] : ["bedrooms"]),
    ...(filled(row, ["nightly_from_thb", "monthly_short_let_thb"]) ? [] : ["a price, by the night or for the shortest let"]),
    ...(cell(row, "short_stay_licence") ? [] : ["a licence answer, unknown is allowed"]),
    ...(cell(row, "g2_terms_agreed").toLowerCase() === "yes" ? [] : ["the owner's yes to the introduction terms"]),
    ...(cell(row, "fee_paid_by") ? [] : ["who pays the fee"]),
    ...(hasPhoto ? [] : ["a photo"]),
  ];
}

/** "unknown" in the bed cell is an answer still missing, unless a number of beds follows it. */
function bedsKnown(row: PoolProperty): boolean {
  const beds = cell(row, "bed_setup");
  return beds !== "" && (!/^unknown\b/i.test(beds) || /\d+\s*beds?\b/i.test(beds));
}

function photoGaps(evidence: PropertyEvidence): { missing: string[]; toCheck: string[] } {
  const { photos, tags } = evidence;
  const short = (count: number) => `${PDF_PHOTOS} usable photos, ${count} so far`;
  const untagged = photos.filter((name) => !tags?.[name]);
  const usable = photos.filter((name) => tags?.[name] && !tags[name].exclude && !tags[name].same_as);
  const possible = usable.length + untagged.length;
  const spaces = new Set(photos.filter((name) => tags?.[name] && !tags[name].exclude).map((name) => tags![name].space));
  // A room nobody has tagged yet may be in the untagged photos, so it is looked for there
  // before anyone asks the owner for it.
  const rooms = [
    spaces.has("bedroom") ? "" : "a bedroom photo",
    spaces.has("bathroom") ? "" : "a bathroom photo",
    spaces.has("living") || spaces.has("kitchen") ? "" : "a living room or kitchen photo",
  ].filter(Boolean);
  const missing = possible < PDF_PHOTOS ? [short(possible)] : [];
  if (untagged.length === 0) return { missing: [...missing, ...rooms], toCheck: [] };
  return {
    missing,
    toCheck: [
      `${untagged.length} ${untagged.length === 1 ? "photo" : "photos"} still to tag` +
        (rooms.length > 0 ? `, looking for ${rooms.join(", ")}` : ""),
    ],
  };
}

function pdfGaps(row: PoolProperty, evidence: PropertyEvidence): { missing: string[]; toCheck: string[] } {
  const photo = photoGaps(evidence);
  const things = splitList(cell(row, "features"), ",").length;
  return {
    missing: [
      ...(cell(row, "property_type") ? [] : ["the property type"]),
      ...(cell(row, "area") ? [] : ["the area"]),
      ...(cell(row, "max_guests") ? [] : ["most guests"]),
      ...(cell(row, "bedrooms") ? [] : ["bedrooms"]),
      ...(bedsKnown(row) ? [] : ["beds"]),
      ...(cell(row, "bathrooms") ? [] : ["bathrooms"]),
      ...(cell(row, "pool") ? [] : ["pool, none is an answer"]),
      ...(cell(row, "public_point") ? [] : ["a public point near it"]),
      ...(things < PDF_FEATURES ? [`${PDF_FEATURES} things it has, ${things} so far`] : []),
      ...(readLandmarks(cell(row, "landmarks")).landmarks.length > 0
        ? []
        : ["one landmark measured from the public point"]),
      ...photo.missing,
    ],
    toCheck: photo.toCheck,
  };
}

/** The row's cells a PDF prints, in plain words. The names are the spec's `built_from` keys. */
const PDF_CELLS: Record<string, string> = {
  property_type: "property type",
  max_guests: "most guests",
  bedrooms: "bedrooms",
  bed_setup: "beds",
  bathrooms: "bathrooms",
  pool: "pool",
  features: "what it has",
  landmarks: "landmarks",
};

/** The PDF once there is one: done while it still says what the row says. */
function builtPdf(row: PoolProperty, evidence: PropertyEvidence): StatusLine {
  const from = evidence.sheetFacts;
  const base = { output: "pdf" as const, label: "PDF" };
  if (!from) {
    const check = "it was built before its facts were recorded, so compare it with this record";
    return { ...base, state: "done", missing: [], toCheck: [check], says: `done. To check: ${check}` };
  }
  const changed = Object.keys(PDF_CELLS)
    .filter((key) => (from[key] ?? "").trim() !== cell(row, key))
    .map((key) => PDF_CELLS[key]);
  if (changed.length === 0) return { ...base, state: "done", missing: [], toCheck: [], says: "done" };
  return {
    ...base,
    state: "missing",
    missing: [`a rebuild, since these changed: ${changed.join(", ")}`],
    toCheck: [],
    says: `out of date, rebuild it. Changed since: ${changed.join(", ")}`,
  };
}

/** The page once there is one: its facts follow the row by themselves, its text does not. */
function livePage(state: ListingState): StatusLine {
  const toCheck = [
    ...(state.updating.length > 0 ? [`the page is taking a change within the hour: ${state.updating.join(", ")}`] : []),
    ...state.held.map((one) => `not on the page: ${one}`),
    ...(state.text.length > 0
      ? [`the page's own text was written before these changed, so read it again: ${state.text.join(", ")}`]
      : []),
  ];
  return {
    output: "listing",
    label: "Listing",
    state: "done",
    missing: [],
    toCheck,
    says: toCheck.length > 0 ? `live. To check: ${toCheck.join("; ")}` : "done",
  };
}

function line(
  output: StatusLine["output"],
  label: string,
  gaps: { missing: string[]; toCheck?: string[]; done?: boolean },
  words: { ready: string; missing: string } = { ready: "ready to build", missing: "missing" },
): StatusLine {
  if (gaps.done) return { output, label, state: "done", missing: [], toCheck: [], says: "done" };
  const toCheck = gaps.toCheck ?? [];
  const says =
    gaps.missing.length > 0
      ? `${words.missing}: ${gaps.missing.join("; ")}${toCheck.length > 0 ? `. To check: ${toCheck.join("; ")}` : ""}`
      : toCheck.length > 0
        ? `${words.ready} once checked: ${toCheck.join("; ")}`
        : words.ready;
  return { output, label, state: gaps.missing.length > 0 ? "missing" : "ready", missing: gaps.missing, toCheck, says };
}

/** The four lines for one property. `listed` is whether it has a page on agentsiam.com, and `page`
 * how that page compares with the row, from listingState. */
export function propertyStatus(
  row: PoolProperty,
  people: People,
  evidence: PropertyEvidence,
  listed: boolean,
  page: ListingState | null = null,
): PropertyStatus {
  const { leadId, partnerId, lead, leadContact } = linked(row, people);
  const links = linkGaps(row, people);

  // A partner's own bar is a name and a way to reach them; an owner lead's is readiness.ts's.
  let person = links;
  if (links.length === 0) {
    const gaps = lead ? ownerGaps(lead as unknown as OwnerLead, 1, leadContact as Contact | null) : null;
    person = gaps
      ? gaps.step === "to work"
        ? gaps.missing
        : []
      : reachable(row, people)
        ? []
        : ["a way to reach them"];
  }

  const record = recordGaps(row, people);
  const offer = offerGaps(row, evidence.photos.length > 0 || listed);
  const property: StatusLine =
    record.length > 0
      ? line("property", "Property", { missing: [...new Set([...record, ...offer])] })
      : line("property", "Property", { missing: offer }, {
          ready: "recorded and ready to offer",
          missing: "recorded. To offer it, missing",
        });

  const pdf = pdfGaps(row, evidence);
  const agreed = cell(row, "g2_terms_agreed").toLowerCase() === "yes";
  const listing = {
    done: listed,
    missing: [
      ...links,
      ...(evidence.photos.length > 0 ? [] : ["photos"]),
      ...(agreed ? [] : ["the owner's yes to the fee"]),
      ...(evidence.ownerReplies.length > 0 ? [] : ["a screenshot of the owner's yes to the fee and to using the photos"]),
    ],
    toCheck:
      evidence.ownerReplies.length > 0
        ? ["the saved screenshot shows the owner's yes to the fee and to using the photos"]
        : [],
  };

  const lines = [
    line("owner", lead || !partnerId ? "Owner lead" : "Partner", { missing: person, done: person.length === 0 }),
    property,
    evidence.sheets.length > 0 ? builtPdf(row, evidence) : line("pdf", "PDF", pdf),
    page ? livePage(page) : line("listing", "Listing", listing),
  ];
  const id = cell(row, "property_id");
  const ids = [id, lead ? `owner lead ${leadId}` : partnerId ? `partner ${partnerId}` : ""].filter(Boolean);
  const title = `${cell(row, "name") || "No name yet"}${ids.length > 0 ? ` (${ids.join(", ")})` : ""}`;
  return {
    title,
    lines,
    text: [title, ...lines.map((one, index) => `${index + 1}. ${one.label}: ${one.says}`)].join("\n"),
  };
}
