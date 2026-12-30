import type { OwnerDetails } from "@/lib/owner-enquiry";

/**
 * The shapes the renter shortlist admin reads and writes.
 *
 * Field names are snake_case because these objects are the JSON on disk in the document
 * store, under as-salesmarketing/01-crm/shortlists/ in agentsiam-consulting, and that
 * repository writes its data in snake_case. One shape end to end, no mapping layer, so a
 * file edited by hand there and a candidate saved here cannot drift apart.
 */

export const CANDIDATE_STATUSES = [
  "to contact",
  "contacted",
  "quoted",
  "ready to send",
  "sent to guest",
  "booked",
  "rejected",
] as const;
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];

/** The channels an owner or manager is actually reached on. Blank is allowed: the lead row
 * sometimes records a handle without saying which channel it belongs to. An owner lead, a
 * pool row and a partner list every channel the person uses, separated by semicolons; a
 * shortlist candidate names the one it is worked in. `website` is the owner's own site or
 * its contact form. */
export const CONTACT_CHANNELS = [
  "LINE",
  "phone",
  "WhatsApp",
  "WeChat",
  "Facebook",
  "email",
  "Airbnb",
  "website",
] as const;

export const POOL_KINDS = ["private", "shared", "none"] as const;

/** Who runs a pool house: its owner, a manager the owner pays, an agent or broker, or not yet
 * known. The person's name is not written here: it lives on their owner lead and Contact,
 * and the pool row reaches them through `owner_lead_id`. */
export const RUN_BY = ["agentsiam", "owner", "manager", "agent", "unknown"] as const;

/** The compliance routes a short stay can sit on, plus the honest fourth value. The wording
 * is the document store's, from str-legal-overview.md in agentsiam-consulting. */
export const LICENCES = [
  "hotel licence",
  "non-hotel exemption certificate",
  "none",
  "unknown",
] as const;

export const YES_NO_UNKNOWN = ["yes", "no", "unknown"] as const;

export const WALKABLE = ["yes", "no"] as const;

export type Candidate = {
  id: string;
  /** The `P-####` row in property-pool.csv this candidate is, or "" for a candidate saved
   * before the two were linked. The admin fills it on the next save. */
  property_id: string;
  property_name: string;
  source_link: string;
  contact_channel: string;
  contact_handle: string;
  area: string;
  map_link: string;
  bedrooms: string;
  bed_set_up: string;
  pool: string;
  walkable: string;
  transport_if_not_walkable: string;
  licence: string;
  /** The day the owner or manager was asked about this lead's dates. Blank until somebody
   * asks. It is what a timeout reads: `availability_confirmed_on` says when an answer came
   * back, and nothing else said when the question went out. */
  asked_on: string;
  /** The day this house went to the guest as an offer, blank until it did. It keeps an offered
   * house from being proposed again. */
  offered_on: string;
  available: string;
  availability_confirmed_on: string;
  total_price_thb: number | null;
  price_includes_everything: string;
  photo_links: string[];
  status: CandidateStatus;
  rejected_reason: string;
  notes: string;
  added_by: string;
  added_on: string;
  updated_by: string;
  updated_on: string;
};

export type Shortlist = {
  lead_id: string;
  updated_on: string;
  candidates: Candidate[];
};

/**
 * A guest lead, the columns of renter-leads.csv.
 *
 * Editable in the admin since 12/11/2026. The file is still worked by hand and by Claude,
 * so a save writes only the cells the form changed and leaves the rest of the row as it
 * found it; `updateCsvRow` in ./csv.ts is what guarantees that.
 *
 * `history` holds dated contacts, newest last, as on an owner lead. There is no notes
 * column: the CRM README keeps a renter's requirement in `requirements`.
 */
/**
 * The one channel AgentSiam uses with a lead or a partner now (Paul, 07/12/2026), against
 * `contact_channel`, which lists every channel they have. "LINE (AgentSiam Admin)" is the
 * AgentSiam Admin LINE account, a personal LINE account and not the LINE OA, and is the
 * default; another only when the lead cannot or will not use it. "LINE (Nils)" and "LINE (Paul)"
 * are those two personal LINE accounts and "Email (hi@agentsiam.com)" is the mailbox we write
 * from (Paul, 09/12/2026).
 */
export const MAIN_CHANNELS = [
  "LINE (AgentSiam Admin)",
  "LINE (Nils)",
  "LINE (Paul)",
  "LINE OA",
  "WhatsApp Official",
  "Facebook Messenger",
  "phone",
  "Email (hi@agentsiam.com)",
] as const;

export type Lead = {
  lead_id: string;
  name: string;
  /** What people call them, on its own and never inside `name`. */
  nickname?: string;
  contact_channel: string;
  /** One of MAIN_CHANNELS, or blank until someone knows. */
  main_channel: string;
  source: string;
  received_date: string;
  dates_requested: string;
  nights: string;
  guests: string;
  area_wanted: string;
  budget_thb: string;
  requirements: string;
  stage: string;
  next_action: string;
  owner: string;
  next_action_date: string;
  lost_reason: string;
  /** Dated lines, newest last, as an owner lead's history. Absent in a file whose header
   * predates the column. */
  history?: string;
  /** Blank, or absent in a file whose header predates the column. See LINE_USER_ID in records.ts. */
  line_user_id?: string;
  /** One address and one LINE ID, as they gave them (Paul, 06/12/2026). Optional for the same
   * reason as line_user_id, and so that no form posts them unless they were typed. */
  email?: string;
  line_id?: string;
  /** One phone or WhatsApp number (Paul, 29/12/2026), kept as an owner's and a partner's are. */
  phone?: string;
};

/**
 * One renter inquiry as it arrived, one file per lead, beside the shortlist:
 * as-salesmarketing/01-crm/inquiries/G-####.json in agentsiam-consulting.
 *
 * Written by /api/stay-request when the form is submitted, not by the admin. It exists
 * because renter-leads.csv holds sixteen free-text columns and a renter's requirement is
 * structured: a budget with a unit, a date flexibility, a guest split, fixed must-haves.
 * Those cannot be matched against property-pool.csv while they sit inside a paragraph, and
 * the CSV row is where a person reads the lead rather than where a filter does.
 *
 * It carries no email address, no phone number and no messaging handle, by the rule
 * shortlists/README.md states: those are on the lead's row and never here. `contact_channels` says which channels the renter offered, and the
 * notification email to hi@agentsiam.com carries the handles. It is also the right shape
 * for decision 92, where an owner is shown the requirement and the renter's details cross
 * only after that owner has accepted the introduction terms for the lead.
 *
 * snake_case for the same reason as a candidate: this is the JSON on disk in the document
 * store, and that repository writes its data in snake_case.
 */
export type Inquiry = {
  lead_id: string;
  /** ISO date, and the full timestamp beside it, because two inquiries in one day are
   * ordinary and the CSV's received_date cannot tell them apart. */
  received_on: string;
  received_at: string;
  /** One of ROUTING_CASES in src/lib/stay-request.ts. */
  routing: string;
  /** The house the form sat on, as its `unitKey()` in src/lib/property.ts: the Beds24
   * property ID, or the URL slug of a house not yet in Beds24. "" for an open requirement. */
  property_ref: string;
  property_name: string;
  /** The language the renter asked to be answered in, and the language of the page they
   * wrote from. They are not always the same. */
  reply_language: string;
  wrote_in: string;
  from_page: string;
  /** Channel kinds only, never a handle. */
  contact_channels: string[];
  check_in: string;
  check_out: string;
  nights: number;
  date_flexibility: string;
  adults: number;
  children: number;
  children_ages: string;
  budget_amount: number | null;
  budget_unit: string;
  budget_currency: string;
  area_wanted: string;
  bedrooms_minimum: string;
  must_haves: string[];
  party: string;
  vehicle: string;
  pets: string;
  pets_count: number | null;
  pets_species: string;
  notes: string;
  found_via: string;
  /** `yes` or `no`, and the exact words the renter was shown when they answered, in the
   * language they were shown them in. A consent record that does not say what was consented
   * to is not a consent record. */
  consent_to_pass_to_owner: string;
  consent_text: string;
  /** Keyed fingerprints of the handles, `kind:hex`, never the handles themselves. See
   * src/lib/lead-match.ts. Absent on records written before 22/11/2026 and on any written
   * while LEAD_MATCH_KEY was unset, so those can never be matched. Never passed to a
   * property owner: whatever delivers this record to an owner drops this field first. */
  contact_keys?: string[];
  /** Earlier leads sharing a handle with this one, as "G-0007 (same email)". Empty when
   * none matched; absent when the check did not run. */
  repeat_of?: string;
  /** What brought them to the site. Absent on records written before 27/12/2026. */
  attribution?: Attribution;
};

/**
 * A link a guest can open: http or https, to a host with a dot in its name. A placeholder
 * such as "tbd" or "photos to follow" is not one.
 */
export function isWebLink(link: string): boolean {
  try {
    const url = new URL(link.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/**
 * What "ready to send" needs, as four named checks.
 *
 * The brief says availability, total price, licence status and photos must all be filled
 * in. Availability is read as `yes` rather than merely answered, because a property the
 * owner has said is not free cannot be sent to a guest, and `unknown` is an answer that
 * says nobody knows yet. A licence of `unknown` does count as filled in: it is one of the
 * four values the document store recognises, and whether an unknown licence is good enough
 * to send is a judgement for whoever presses send, not for this function.
 *
 * Filled in means usable by the guest: a price of 0 is a placeholder, not a price, and every
 * photo has to be a link the guest can open. Both used to pass.
 *
 * The list is returned rather than a boolean so the screen can say which one is missing.
 */
export function missingForReady(candidate: Candidate): string[] {
  const missing: string[] = [];
  if (candidate.available !== "yes") missing.push("available for the exact dates");
  if (candidate.total_price_thb === null) missing.push("total price");
  else if (!(candidate.total_price_thb > 0)) missing.push("a total price above 0");
  if (!candidate.licence) missing.push("short-stay licence");
  if (candidate.photo_links.length === 0) missing.push("photos");
  else if (!candidate.photo_links.every(isWebLink)) missing.push("photos as web links");
  return missing;
}

export function isReadyToSend(candidate: Candidate): boolean {
  return missingForReady(candidate).length === 0;
}

/** The statuses that assert the candidate is complete enough to go to a guest. Setting one
 * while something is missing is refused, so the four checks cannot be talked past. */
export const STATUSES_NEEDING_READY: CandidateStatus[] = [
  "ready to send",
  "sent to guest",
  "booked",
];

/** A stable id from the property name, with a suffix when the slug is already taken. Ids
 * are never reused inside a file, the same rule the CRM applies to lead IDs. */
export function candidateId(propertyName: string, taken: string[]): string {
  const base =
    propertyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "candidate";
  if (!taken.includes(base)) return base;
  for (let n = 2; n < 100; n += 1) {
    const next = `${base}-${n}`;
    if (!taken.includes(next)) return next;
  }
  return `${base}-${Date.now()}`;
}

/** Today in ISO, the form every date in the document store takes, as the day it is in
 * Chiang Mai. UTC would date anything done there before seven in the morning to the day
 * before, while the work queue judges what is due by the Bangkok day. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function emptyCandidate(): Candidate {
  return {
    id: "",
    property_id: "",
    property_name: "",
    source_link: "",
    contact_channel: "",
    contact_handle: "",
    area: "",
    map_link: "",
    bedrooms: "",
    bed_set_up: "",
    pool: "",
    walkable: "",
    transport_if_not_walkable: "",
    licence: "unknown",
    asked_on: "",
    offered_on: "",
    available: "unknown",
    availability_confirmed_on: "",
    total_price_thb: null,
    price_includes_everything: "unknown",
    photo_links: [],
    status: "to contact",
    rejected_reason: "",
    notes: "",
    added_by: "",
    added_on: "",
    updated_by: "",
    updated_on: "",
  };
}

/* ---------------------------------------------------------------------------------------
 * Why a lead was lost: the CRM README's "Lost reasons" lists, in its order. Codes rather than
 * free text, so the reasons can be counted; what happened, in their words, goes in the
 * history line written when the lead is closed.
 * ------------------------------------------------------------------------------------- */

/** An owner lead's or opportunity's. `not_icp` covers every way a lead misses the ICP. */
export const OWNER_LOST_REASONS = ["not_icp", "other_manager", "price", "no_reply", "other"] as const;

/** A guest lead's. */
export const RENTER_LOST_REASONS = ["budget", "booked_elsewhere", "no_match", "no_reply", "other"] as const;

/** A partner prospect's, from the CRM README's "Why an agency said no". An agency brings deal
 * flow rather than a property, so a recruitment ends for reasons an owner lead has no word for:
 * `manages_own` runs rentals itself, `no_deal_flow` has clients who live in what they buy. */
export const PARTNER_LOST_REASONS = ["manages_own", "no_deal_flow", "terms", "no_reply", "other"] as const;

/* ---------------------------------------------------------------------------------------
 * The owner pipeline, leads.csv.
 * ------------------------------------------------------------------------------------- */

/** The eight stages in the CRM README's stage table, in its order. `nurture` is last there
 * and last here: it is the one people skip and then regret. */
export const OWNER_STAGES = [
  "new",
  "contacted",
  "engaged",
  "qualified",
  "proposal",
  "won",
  "lost",
  "nurture",
] as const;

/** A guest lead's stages: the owner pipeline's, then `booked`, the guest lead's own close.
 * Once a stay is booked Beds24 holds it and the lead needs nothing more, which is why the
 * work queue counts it closed beside `won` and `lost`. */
export const RENTER_STAGES = [...OWNER_STAGES, "booked"] as const;

/** A, B or C, graded by judgement against the CRM README's qualification section. Blank
 * until there is enough to grade, which is a real state and not a missing value. */
export const QUALIFICATIONS = ["A", "B", "C"] as const;

export const OWNER_SEGMENTS = [
  "condo_investor",
  "pool_villa_owner",
  "townhouse_owner",
  "new_buyer",
] as const;

/** An owner lead's `property_type`, the CRM README's four. It drives qualification, so it is
 * a fixed word rather than a description; a pool row's own `property_type` stays the words
 * the house was found with. */
export const OWNER_PROPERTY_TYPES = ["condo", "townhouse", "house", "villa"] as const;

export const TIERS = ["essential", "full", "landed"] as const;

/** Who started the contact: the owner came to us, or we went to them. A Facebook group lead
 * can be either, which is why this is its own column and not a kind of `source`. */
export const LEAD_ORIGINS = ["inbound", "outbound"] as const;

/** Where the contact happened, the `source` column, read beside `origin`. The listing
 * channels are the pool-outreach skill's "Found at" list, so a lead and its pool row name
 * the same place the same way. */
export const LEAD_SOURCES = [
  "personal-network",
  "referral",
  "agent-partner",
  "facebook-group",
  "facebook-page",
  "facebook-marketplace",
  "line",
  "line-openchat",
  "airbnb",
  "agoda",
  "booking",
  "ddproperty",
  "walk-by",
  "seo",
  "website-form",
  "other",
] as const;

/** The five owner ICPs in service-model.md, by the three answers that decide one. The form
 * only suggests, in `icp_suggested`; `icp` is the confirmed value and blank until a person
 * sets it. A lead carries one ICP: a pair such as "ICP3 or ICP1" is the form not knowing
 * occupancy yet, never two ICPs. */
export const ICPS = ["ICP1", "ICP2", "ICP3", "ICP4", "ICP5"] as const;

/** The services in service-model.md, by their codes. What an owner asked for and what we aim
 * to sell them are both recorded as a set of these. */
export const SERVICES = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"] as const;

/** What the owner asked for when they arrived, beside the ICP that says where the lead is
 * going: the services they named, or `nothing`. The list is the owner lead nurture
 * playbook's, in the document store at as-context/02-playbooks/owner-lead-nurture/: if it
 * changes there, this constant changes. */
export const ENTRY_ASKS = [...SERVICES, "nothing"] as const;

/** Who the contact is to us, whatever they own. */
export const LEAD_TYPES = ["owner", "investor", "agent", "supplier"] as const;

/** An owner lead, exactly the columns of leads.csv. The last eight came with the
 * owner form writing its own leads: when it arrived, the confirmed and suggested ICP, what the
 * owner asked for, and the three attribution fields a person filters on. The full attribution
 * is in the owner inquiry record, `owner-inquiries/L-####.json`. */
export type OwnerLead = {
  lead_id: string;
  name: string;
  /** What people call them, on its own and never inside `name`. */
  nickname?: string;
  segment: string;
  property_type: string;
  area: string;
  units: string;
  contact_channel: string;
  /** One of MAIN_CHANNELS, or blank until someone knows. */
  main_channel: string;
  contact_info: string;
  type: string;
  /** Optional, and kept out of `emptyOwnerLead`, so no form posts it unless it was typed. */
  line_user_id?: string;
  /** One address and one LINE ID, as they gave them; anything more stays in `contact_info`.
   * Optional for the same reason as line_user_id. */
  email?: string;
  line_id?: string;
  origin: string;
  source: string;
  referred_by: string;
  qualification: string;
  stage: string;
  tier_target: string;
  est_monthly_revenue_thb: string;
  next_action: string;
  next_action_date: string;
  last_contact_date: string;
  lost_reason: string;
  notes: string;
  history: string;
  received_date: string;
  icp: string;
  icp_suggested: string;
  entry_ask: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  referrer: string;
  /** The CRM migration's columns, added to leads.csv in phase 1 and blank until phase 3.
   * Optional, so a file whose header predates them reads the same. See
   * as-work/crm/2026-12-06-crm-target-architecture/ in the document store. */
  contact_id?: string;
  opportunity_id?: string;
  converted_on?: string;
  assigned_to?: string;
};

/**
 * What brought a visitor to the site, as the browser saw it. Every field is optional because
 * most visitors arrive with none of it. `referrer` is an external site only: a referrer on
 * agentsiam.com says which page they clicked from, which `landing_path` and `form_page`
 * already say better.
 */
export type Attribution = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
  gclid: string;
  fbclid: string;
  referrer: string;
  landing_path: string;
  /** Where the attribution was read: `landing` when it was kept from the first page of the
   * visit, `form page` when it was read off the page the form sat on. */
  captured: string;
};

/**
 * One owner enquiry as it arrived, beside leads.csv:
 * as-salesmarketing/01-crm/owner-inquiries/L-####.json in agentsiam-consulting.
 *
 * Written by /api/contact, never by the admin. The row is what a person reads; this is the
 * enquiry exactly as submitted, kept so a later reader can see what the form was told
 * rather than what somebody summarised. Unlike a renter inquiry it may hold the owner's
 * contact details, because the owner row in leads.csv does too: the no-handles rule in the
 * CRM README is renter-leads.csv's.
 */
export type OwnerInquiry = {
  lead_id: string;
  received_on: string;
  received_at: string;
  name: string;
  email: string;
  phone: string;
  /** The LINE ID box, added 06/12/2026; absent from enquiries received before it. */
  line?: string;
  wrote_in: string;
  form_page: string;
  listed: string;
  agency: string;
  listing_url: string;
  bedrooms: string;
  property_type: string;
  area: string;
  message: string;
  /** The property and situation questions, added 13/12/2026; absent from enquiries received
   * before them. Values from src/lib/owner-enquiry.ts. */
  details?: OwnerDetails;
  icp_suggested: string;
  attribution: Attribution;
};

/** Dated contacts inside a `history` cell, newest last, separated by ` || `. The CRM README
 * defines the separator; this is the only place that knows it. */
export const HISTORY_SEPARATOR = " || ";

export function historyEntries(history: string): string[] {
  return history
    .split(HISTORY_SEPARATOR)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/**
 * A dated line added to the end, because the CRM keeps history newest last.
 *
 * The entry is made one line, and any run of pipes in it is cut to one. ` || ` is what
 * separates the lines, so an entry carrying it read as a second line with whatever date the
 * text after it gave itself, and showed as the latest history. Line breaks go too: the cell
 * is read as dated lines joined by the separator, not as lines of text.
 */
export function appendHistory(history: string, entry: string): string {
  const trimmed = entry
    .replace(/\s+/g, " ")
    .replace(/\|{2,}/g, "|")
    .trim();
  if (!trimmed) return history;
  const line = `${today()}: ${trimmed}`;
  return historyEntries(history).concat(line).join(HISTORY_SEPARATOR);
}

/* ---------------------------------------------------------------------------------------
 * The property pool, property-pool.csv.
 * ------------------------------------------------------------------------------------- */

/** A property AgentSiam does not manage, found while sourcing for a guest lead, kept after
 * the lead closes so the next renter starts from what is already known. Exactly the
 * columns of property-pool.csv. */
export type PoolProperty = {
  property_id: string;
  /** AgentSiam's name for the house, the one renters see. A house not yet given one keeps
   * the name it was found under. */
  name: string;
  /** What the owner calls the house, such as their Airbnb title: the name to use with the
   * owner, and the one a repost of their listing will carry. Blank when not recorded. */
  owner_property_name: string;
  /** One of RUN_BY, or blank. */
  run_by: string;
  /** The `L-####` owner lead for whoever owns this house, or blank when there is none. One
   * owner can have several houses, so the link sits on the house, and the owner lead page
   * finds its houses by reading this column. */
  owner_lead_id: string;
  contact_channel: string;
  contact_handle: string;
  /** The owner's LINE ID as they gave it, a handle such as somchai123 or a phone number LINE
   * finds them by. Not the `line_user_id` an owner lead carries, which AgentSiam's own LINE
   * account issues and which is the only one a message can be addressed to. */
  line_id: string;
  area: string;
  /** One slug from src/lib/areas.ts, or blank when the house is in none of them. The `area`
   * cell stays as the words it was found with; this is what the ranking reads. */
  area_key: string;
  map_link: string;
  property_type: string;
  bedrooms: string;
  bathrooms: string;
  bed_setup: string;
  pool: string;
  walkable: string;
  short_stay_licence: string;
  nightly_rate_thb: string;
  monthly_rate_thb: string;
  /** Bare numbers of baht, or blank: the lowest nightly rate the owner has given, and the
   * monthly rate for the shortest let they offer, which is the one a renter of a month or two
   * pays rather than the cheaper rate for a year's lease. The two `_rate_thb` cells keep the
   * rates as advertised, conditions and all; these two are what the price step of the
   * ranking compares with a renter's budget. */
  nightly_from_thb: string;
  monthly_short_let_thb: string;
  /** The shortest stay the owner takes, in nights, a bare number, or blank where they have not
   * said. The site's minimum stay for the house is read from here. */
  min_nights: string;
  g2_terms_agreed: string;
  /** Who pays the introduction fee: `owner` (the default, the standard terms) or `renter`
   * (the renter-paid alternative, where AgentSiam collects the rent and pays the owner theirs
   * in full). Read through `feePaidBy()` in owner-delivery.ts, which takes anything else as
   * `owner`. It is the one-word summary; the rate itself, where this house is not on the
   * standard terms, is in `fee_pct_owner`, `fee_pct_renter` and `fee_basis`. */
  fee_paid_by: string;
  source: string;
  /** The house's own listing on each OTA, as its full link, or blank when it has none or
   * nobody has found it. The listing check reads Airbnb's calendar from `airbnb_url`. */
  airbnb_url: string;
  booking_url: string;
  agoda_url: string;
  first_contact_date: string;
  last_contact_date: string;
  offered_to: string;
  status: string;
  notes: string;
  /** The owner's Contact and the partner who brought the house to us. Optional for the same
   * reason as the owner lead's new columns. A referral attaches to the property rather than
   * to the owner (Paul, 17/12/2026), so the partner who supplied a house is named on the pool
   * row, and the registration pre-check reads it from here. */
  owner_contact_id?: string;
  partner_id?: string;
  /** The most people the owner takes, a bare number, and `latitude, longitude` of a public place
   * near the house, which its distances are measured from so that no page says where it is. */
  max_guests?: string;
  public_point?: string;
  /** What the house has, as words from PROPERTY_FEATURES in public-facts.ts, comma-separated. */
  features?: string;
  /** What it is known not to have, in the words of LACKS. Never shown to a guest. */
  lacks?: string;
  /** Measured from `public_point`: `name | walk or drive | 7 min | 2.4 km | DD/MM/YYYY`, one after
   * another with semicolons. */
  landmarks?: string;
  /** `HH:MM`, and the living area in square metres, a bare number. */
  check_in?: string;
  check_out?: string;
  size_sqm?: string;
  /** This house's own commission, filled only where its terms are not the standard let:
   * AgentSiam's share taken from the owner's side and the share charged to the renter, each a
   * bare number of percent, and `inside_rent` or `on_top` for whether the fee sits inside the
   * rent or is added to it. A co-agent let can carry both shares at once, which `fee_paid_by`
   * alone cannot say. All three blank means the rate and basis in the document store's
   * as-context/00-company/price-book.md, on the side
   * `fee_paid_by` names, so the standard rate is never written on a row. Optional for the same
   * reason as the columns above. */
  fee_pct_owner?: string;
  fee_pct_renter?: string;
  fee_basis?: string;
};

/** `offered_to` lists the `G-####` leads a property was put to, comma separated. */
export function offeredTo(value: string): string[] {
  return value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

export function addOfferedTo(value: string, leadId: string): string {
  const current = offeredTo(value);
  if (current.includes(leadId)) return value;
  return current.concat(leadId).join(", ");
}

export function emptyPoolProperty(): PoolProperty {
  return {
    property_id: "",
    name: "",
    owner_property_name: "",
    run_by: "",
    owner_lead_id: "",
    contact_channel: "",
    contact_handle: "",
    line_id: "",
    area: "",
    area_key: "",
    map_link: "",
    property_type: "",
    bedrooms: "",
    bathrooms: "",
    bed_setup: "",
    pool: "",
    walkable: "",
    short_stay_licence: "unknown",
    nightly_rate_thb: "",
    monthly_rate_thb: "",
    nightly_from_thb: "",
    monthly_short_let_thb: "",
    min_nights: "",
    g2_terms_agreed: "no",
    fee_paid_by: "owner",
    source: "",
    airbnb_url: "",
    booking_url: "",
    agoda_url: "",
    first_contact_date: "",
    last_contact_date: "",
    offered_to: "",
    status: "",
    notes: "",
  };
}

export function emptyOwnerLead(): OwnerLead {
  return {
    lead_id: "",
    name: "",
    segment: "",
    property_type: "",
    area: "",
    units: "",
    contact_channel: "",
    main_channel: "",
    contact_info: "",
    type: "",
    origin: "",
    source: "",
    referred_by: "",
    qualification: "",
    stage: "new",
    tier_target: "",
    est_monthly_revenue_thb: "",
    next_action: "",
    next_action_date: "",
    last_contact_date: "",
    lost_reason: "",
    notes: "",
    history: "",
    received_date: "",
    icp: "",
    icp_suggested: "",
    entry_ask: "",
    utm_source: "",
    utm_medium: "",
    utm_campaign: "",
    referrer: "",
  };
}

/* ---------------------------------------------------------------------------------------
 * A shortlist candidate and a pool property are the same building.
 * ------------------------------------------------------------------------------------- */

/**
 * A property name reduced to what is left when punctuation and case stop mattering, so
 * "Livin' H" and "Livin H" are one building rather than two rows.
 *
 * Deliberately crude. It is used to notice that a property is already in the pool, and the
 * cost of missing a match is a duplicate row somebody merges by hand, while the cost of a
 * clever match that is wrong is two different houses sharing a record.
 *
 * Letters and digits of every script are kept, with Thai vowel and tone marks, because a Thai
 * name stripped to the Latin alphabet is empty or just its house number, and two different
 * buildings then shared one pool row. A name with no letter at all, "99" or "-", says
 * nothing about which building it is, so it comes back as "" and every caller treats "" as
 * matching nothing.
 */
export function normalisedName(name: string): string {
  const key = name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  return /\p{L}/u.test(key) ? key : "";
}

/**
 * What a candidate knows that belongs in the pool row.
 *
 * Only non-empty values. The pool row outlives the shortlist it was sourced for, so a
 * candidate with a blank area must not wipe an area somebody filled in from a later
 * conversation. The candidate's own per-lead facts, price for these dates, availability for
 * these dates, status on this shortlist, are not here at all: they belong to the lead, not
 * to the building.
 *
 * `unknown` is left out for the same reason. It is what a candidate's licence says when
 * nobody on that lead has asked, and the form fills it in by default, so carrying it across
 * wrote "unknown" over a licence the pool already knew.
 *
 * No contact detail is carried either. A pool property holds none of its own: they live on
 * the person linked to it (property-person.ts), and a save that wrote the candidate's channel
 * and handle back refilled the cells the move to the person had emptied.
 */
export function poolFactsFromCandidate(candidate: Candidate): Partial<PoolProperty> {
  const mapping: Array<[keyof PoolProperty, string]> = [
    ["name", candidate.property_name],
    ["source", candidate.source_link],
    ["area", candidate.area],
    ["map_link", candidate.map_link],
    ["bedrooms", candidate.bedrooms],
    ["bed_setup", candidate.bed_set_up],
    ["pool", candidate.pool],
    ["walkable", candidate.walkable],
    ["short_stay_licence", candidate.licence],
  ];
  const facts: Partial<PoolProperty> = {};
  for (const [column, value] of mapping) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed && trimmed.toLowerCase() !== "unknown") facts[column] = trimmed;
  }
  return facts;
}

/* ---------------------------------------------------------------------------------------
 * The client registry, clients/*.md. Signed owners.
 * ------------------------------------------------------------------------------------- */

/** From the client template's own comments, which are the registry's vocabulary. */
export const CLIENT_STATUSES = ["active", "paused", "churned"] as const;
export const OWNER_TYPES = ["resident", "absentee_thailand", "absentee_overseas"] as const;

/** The Partner Referral Programme's two records: the agent or agency, and each property they
 * register. Defined in the CRM README, "Partners and referral registrations"; the terms are
 * service-model.md's. */
export const PARTNER_TYPES = ["vat-company", "non-vat-company", "individual"] as const;
export const PARTNER_STATUSES = ["prospect", "active", "inactive"] as const;
export const REGISTRATION_STATUSES = ["pending", "accepted", "rejected", "lapsed", "signed", "ended"] as const;
/** A registration in one of these holds its property: no other partner may register it. */
export const HOLDING_STATUSES = ["pending", "accepted", "signed"] as const;
export const YES_NO = ["yes", "no"] as const;

export type Partner = {
  partner_id: string;
  name: string;
  /** What people call them, on its own and never inside `name`. */
  nickname?: string;
  company: string;
  partner_type: string;
  status: string;
  /** A, B or C on the agency's deal flow, graded by the CRM README's "Grading an agency".
   * Blank until there is enough to grade, which is a real state and not a missing value. */
  qualification: string;
  contact_channel: string;
  contact_info: string;
  line_user_id: string;
  lead_id: string;
  agreement_signed_date: string;
  documents_on_file: string;
  source: string;
  next_action: string;
  next_action_date: string;
  /** ISO. Also written when the partner accepts a house's introduction terms. */
  last_contact_date: string;
  /** One or more PARTNER_LOST_REASONS, so the reasons agencies say no can be counted; what
   * happened, in their words, goes in `history`. */
  lost_reason: string;
  notes: string;
  history: string;
  /** The partner's person as a Contact, from the CRM migration. */
  contact_id?: string;
  /** One of MAIN_CHANNELS, or blank until someone knows, as on an owner lead. */
  main_channel?: string;
  /** One address and one LINE ID, as on an owner lead; anything more stays in `contact_info`. */
  email?: string;
  line_id?: string;
  /** The colleague who holds the relationship. */
  assigned_to?: string;
};

export type Registration = {
  registration_id: string;
  partner_id: string;
  registered_date: string;
  owner_name: string;
  property_address: string;
  property_id: string;
  owner_lead_id: string;
  status: string;
  precheck_notes: string;
  client_id: string;
  signed_date: string;
  notes: string;
  /** The Deal the registration signed into, from the CRM migration. */
  deal_id?: string;
};

/* ---------------------------------------------------------------------------------------
 * The CRM migration's records: Contact, Opportunity, Deal and Activity.
 *
 * Designed in as-work/crm/2026-12-06-crm-target-architecture/ in the document store. Phase 1
 * defines them and the store can read and write them; no screen, admin route or agent route
 * offers them until phase 3.
 * ------------------------------------------------------------------------------------- */

/** What a person is to AgentSiam. A partner agent is a Contact with the `partner` role; there
 * is no Company record (deferred until an agency signs). */
export const CONTACT_ROLES = ["owner", "partner", "supplier", "other"] as const;

/** Nothing is deleted. `merged` names the survivor in `merged_into`. */
export const CONTACT_STATUSES = ["active", "archived", "merged"] as const;

/** An Opportunity's stages, after qualification. `nurture` is a sale stalled on timing, kept
 * with its properties, services and proposal. */
export const OPPORTUNITY_STAGES = ["qualified", "proposal", "nurture", "won", "lost"] as const;

/** Which stage an Opportunity may move to from each. `won` is final, and is reached only with
 * its Deal. A move to the same stage is not a move and is always allowed. */
export const OPPORTUNITY_MOVES: Record<(typeof OPPORTUNITY_STAGES)[number], readonly string[]> = {
  qualified: ["proposal", "nurture", "lost"],
  proposal: ["won", "nurture", "lost", "qualified"],
  nurture: ["qualified", "proposal", "lost"],
  won: [],
  lost: ["qualified"],
};

export const DEAL_KINDS = ["management", "renter-let"] as const;
export const DEAL_STATUSES = ["active", "paused", "ended"] as const;

export const ACTIVITY_TYPES = ["note", "call", "message", "meeting", "stage-change", "form", "system"] as const;
export const ACTIVITY_SOURCES = ["admin", "agent-api", "form", "by-hand", "migrated"] as const;

/** One person, contacts.csv. Exactly its columns. */
export type Contact = {
  contact_id: string;
  name: string;
  /** What people call them, on its own and never inside `name`. */
  nickname?: string;
  roles: string;
  status: string;
  merged_into: string;
  partner_id: string;
  assigned_to: string;
  email: string;
  phone: string;
  line_id: string;
  line_user_id: string;
  contact_notes: string;
  language: string;
  first_lead_id: string;
  created_on: string;
  notes: string;
};

/** One sale being pursued, opportunities.csv. Exactly its columns. */
export type Opportunity = {
  opportunity_id: string;
  contact_id: string;
  lead_id: string;
  properties: string;
  services: string;
  stage: string;
  est_monthly_revenue_thb: string;
  proposal_file: string;
  assigned_to: string;
  next_action: string;
  next_action_date: string;
  opened_on: string;
  closed_on: string;
  lost_reason: string;
  deal_id: string;
  notes: string;
};

/** One entry in a record's activity log. Appended, never edited. */
export type ActivityEntry = {
  /** ISO date, or a full ISO timestamp when the source has one. */
  on: string;
  type: (typeof ACTIVITY_TYPES)[number];
  /** For a message or a call: one of CONTACT_CHANNELS. Blank otherwise. */
  channel: string;
  who: string;
  text: string;
  source: (typeof ACTIVITY_SOURCES)[number];
};

/** A record's activity log, `activity/<ID>.json`. */
export type ActivityLog = {
  record_id: string;
  entries: ActivityEntry[];
};

export function emptyContact(): Contact {
  return {
    contact_id: "",
    name: "",
    roles: "",
    status: "active",
    merged_into: "",
    partner_id: "",
    assigned_to: "",
    email: "",
    phone: "",
    line_id: "",
    line_user_id: "",
    contact_notes: "",
    language: "",
    first_lead_id: "",
    created_on: "",
    notes: "",
  };
}

export function emptyOpportunity(): Opportunity {
  return {
    opportunity_id: "",
    contact_id: "",
    lead_id: "",
    properties: "",
    services: "",
    stage: "qualified",
    est_monthly_revenue_thb: "",
    proposal_file: "",
    assigned_to: "",
    next_action: "",
    next_action_date: "",
    opened_on: "",
    closed_on: "",
    lost_reason: "",
    deal_id: "",
    notes: "",
  };
}
