import { isClosedHouse } from "./pool-state";
import { ownerGaps } from "./readiness";
import type { ListingState } from "./listing-state";
import type { People } from "./property-person";
import { pdfFactGaps, pdfPriceGaps, TERMS_LABEL } from "./key-facts";
import type { Contact, OwnerLead, PoolProperty } from "./types";

/**
 * Where one pool property stands on its four outputs: the owner lead, the property itself, its
 * PDF and its page on agentsiam.com, each with exactly what is missing.
 *
 * The bars are the document store's and are only computed here: the CRM README's "Minimum data"
 * for the first two, and product-system.md's "Minimums" for the PDF and the listing. Worked out
 * on every read and never written, as a lead's gaps are in readiness.ts.
 *
 * The PDF is built from the row each time it is opened (src/lib/pdf), so it is done as soon as
 * nothing is missing. A page takes its facts from the row too, and says when it does not match.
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
  /** The ones of `photos` on its agentsiam.com page. A person chose them, so they need no tag. */
  page: string[];
};

export type PhotoTag = {
  space?: string;
  room?: string;
  label?: string;
  quality?: number;
  exclude?: string;
  same_as?: string;
};

export const NO_EVIDENCE: PropertyEvidence = { photos: [], page: [], tags: null, ownerReplies: [] };

export type StatusLine = {
  output: "owner" | "property" | "pdf" | "listing";
  label: string;
  state: "done" | "ready" | "missing";
  missing: string[];
  /** What a person has to look at, because no field holds it. */
  toCheck: string[];
  /** The PDF line only: it opens without a price, and these are what the one with a price needs. */
  priceNeeds?: string[];
  /** The line as it is posted, after its number and label. */
  says: string;
};

export type PropertyStatus = { title: string; lines: StatusLine[]; text: string };

/** A hero of three and the smallest gallery of portrait photos, four: the fewest the PDF is built
 * with. It shows every usable one there is, and which rooms they show never holds it. */
const PDF_PHOTOS = 7;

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
    ...(cell(row, "g2_terms_agreed").toLowerCase() === "yes" ? [] : [`${TERMS_LABEL} set to Yes`]),
    ...(cell(row, "fee_paid_by") ? [] : ["who pays the fee"]),
    ...(hasPhoto ? [] : ["a photo"]),
  ];
}

export function photoGaps(evidence: PropertyEvidence): { missing: string[]; toCheck: string[] } {
  const { photos, page, tags } = evidence;
  const short = (count: number) => `${PDF_PHOTOS} usable photos, ${count} so far`;
  const untagged = photos.filter((name) => !tags?.[name] && !page.includes(name));
  const usable = photos.filter((name) => (tags?.[name] ? !tags[name].exclude && !tags[name].same_as : page.includes(name)));
  const possible = usable.length + untagged.length;
  const missing = possible < PDF_PHOTOS ? [short(possible)] : [];
  // Photos nobody has tagged are used only when the tagged ones and the page's are too few.
  if (untagged.length === 0 || usable.length >= PDF_PHOTOS) return { missing, toCheck: [] };
  return {
    missing,
    toCheck: [`${untagged.length} ${untagged.length === 1 ? "photo" : "photos"} still to tag`],
  };
}

/** What the PDF is short of. The PDF itself asks this before it is built. */
export function pdfGaps(row: PoolProperty, evidence: PropertyEvidence): { missing: string[]; toCheck: string[] } {
  const photo = photoGaps(evidence);
  return {
    missing: [...pdfFactGaps(row).map((gap) => gap.says), ...photo.missing],
    toCheck: photo.toCheck,
  };
}

/** The page once there is one: its facts follow the row by themselves, its text does not. */
function livePage(state: ListingState, agreed: boolean): StatusLine {
  const toCheck = [
    ...(agreed ? [] : [`${TERMS_LABEL} is not Yes`]),
    ...(state.updating.length > 0 ? [`the page is taking a change within the hour: ${state.updating.join(", ")}`] : []),
    ...state.held.map((one) => `not on the page: ${one}`),
    ...(state.text.length > 0
      ? [`the page's own text was written before these changed, so read it again: ${state.text.join(", ")}`]
      : []),
  ];
  return {
    output: "listing",
    label: "Page on agentsiam.com",
    state: "done",
    missing: [],
    toCheck,
    says: state.updating[0] === "the page goes up" ? "switched on, and up within the hour" : toCheck.length > 0 ? `live. To check: ${toCheck.join("; ")}` : "done",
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

/** The PDF's line. Built without a price it needs less, so what holds only the price is said too. */
function pdfLine(row: PoolProperty, evidence: PropertyEvidence, listed: boolean): StatusLine {
  const base = line("pdf", "PDF", pdfGaps(row, evidence), { ready: "ready to open", missing: "missing" });
  const priceNeeds = pdfPriceGaps(row, listed).map((gap) => gap.says);
  if (base.missing.length > 0 || priceNeeds.length === 0) return base;
  const checks = base.toCheck.length > 0 ? ` once checked: ${base.toCheck.join("; ")}` : "";
  return { ...base, priceNeeds, says: `ready without price${checks}. With price, needs: ${priceNeeds.join("; ")}` };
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
  const offer = offerGaps(row, evidence.photos.length > 0);
  const property: StatusLine =
    record.length > 0
      ? line("property", "Offer to guests", { missing: [...new Set([...record, ...offer])] })
      : line("property", "Offer to guests", { missing: offer }, {
          ready: "recorded and ready to offer",
          missing: "recorded. To offer it, missing",
        });

  const agreed = cell(row, "g2_terms_agreed").toLowerCase() === "yes";
  const listing = {
    done: listed,
    missing: [
      ...links,
      ...(evidence.photos.length > 0 ? [] : ["photos"]),
      ...(agreed ? [] : [`${TERMS_LABEL} set to Yes`]),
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
    pdfLine(row, evidence, listed),
    page ? livePage(page, agreed) : line("listing", "Page on agentsiam.com", listing),
  ];
  const id = cell(row, "property_id");
  const ids = [id, lead ? `owner lead ${leadId}` : partnerId ? `partner ${partnerId}` : ""].filter(Boolean);
  const title = `${cell(row, "name") || "No name yet"}${ids.length > 0 ? ` (${ids.join(", ")})` : ""}${isClosedHouse(row) ? ", closed: do not offer it" : ""}`;
  return {
    title,
    lines,
    text: [title, ...lines.map((one, index) => `${index + 1}. ${one.label}: ${one.says}`)].join("\n"),
  };
}
