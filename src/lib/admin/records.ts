/**
 * What the three CRM tables hold, described once.
 *
 * The admin edits rows in renter-leads.csv, leads.csv and property-pool.csv. The screens
 * need labels, hints and the choices to offer; the route needs to know which columns may be
 * written and which values are allowed. Those are the same facts, so they are written once
 * here and read by both. A field added to a form is a field the server accepts, and a field
 * left out of this file cannot be written at all, however the request is shaped.
 *
 * Column names are the CSV's own, exactly. No mapping layer, the same rule the shortlist
 * JSON follows: a file edited by hand in the document store and a row saved here cannot
 * drift apart.
 */

import { TERMS_LABEL } from "./key-facts";
import {
  CLIENT_STATUSES,
  CONTACT_CHANNELS,
  MAIN_CHANNELS,
  CONTACT_ROLES,
  CONTACT_STATUSES,
  DEAL_KINDS,
  DEAL_STATUSES,
  OPPORTUNITY_MOVES,
  OPPORTUNITY_STAGES,
  ENTRY_ASKS,
  ICPS,
  LEAD_ORIGINS,
  LEAD_SOURCES,
  LEAD_TYPES,
  SERVICES,
  LICENCES,
  OWNER_PROPERTY_TYPES,
  OWNER_SEGMENTS,
  OWNER_STAGES,
  OWNER_LOST_REASONS,
  RENTER_STAGES,
  RENTER_LOST_REASONS,
  PARTNER_LOST_REASONS,
  PARTNER_STATUSES,
  PARTNER_TYPES,
  REGISTRATION_STATUSES,
  YES_NO,
  POOL_KINDS,
  RUN_BY,
  QUALIFICATIONS,
  TIERS,
  WALKABLE,
  YES_NO_UNKNOWN,
} from "./types";
import { AREAS } from "@/lib/areas";
import { isRealDay } from "./dates";
import { readMapPoint } from "./map-point";
import { LACKS, LANDMARKS_PATTERN, PROPERTY_FEATURES } from "./property-features";

/** The area slugs a pool row can be matched on: the site's own list, one spelling each. */
const AREA_KEYS = AREAS.map((area) => area.slug);

/** A share of something, as a bare number of percent: nothing above 100, and at most one
 * decimal place, so 12.5 is a share and 7% and 150 are not. */
const PERCENT = "100|\\d{1,2}(?:\\.\\d)?";

export type FieldKind = "text" | "textarea" | "select" | "multiselect" | "date" | "number";

/** How a `multiselect` is written into one CSV cell: its choices in list order. */
export const MULTI_SEPARATOR = "; ";

export function splitMulti(value: string, separator: string = MULTI_SEPARATOR): string[] {
  return value
    .split(separator.trim())
    .map((part) => part.trim())
    .filter(Boolean);
}

export type FieldSpec = {
  /** The CSV column, exactly as the header writes it. */
  key: string;
  label: string;
  hint?: string;
  kind: FieldKind;
  /** For `select` and `multiselect`. Blank is always allowed as well: an unanswered question
   * is a real state in these files and not a missing value. */
  options?: readonly string[];
  /** For a `multiselect` whose column is not separated by semicolons. */
  separator?: string;
  /** For a `multiselect` whose order means something: kept as it is, with a new choice last,
   * where the others are written in list order. */
  ordered?: boolean;
  /** For a `select`: the words to show for a choice, where the stored value alone says too
   * little, such as an `L-####` shown with the owner's name. The value saved is the key. */
  optionLabels?: Readonly<Record<string, string>>;
  required?: boolean;
  /** Spans both columns of the form grid. For anything long enough to need the width. */
  wide?: boolean;
  /** Shown, never written. The id, which is assigned once and never changed. */
  readOnly?: boolean;
  /** For a value with one exact shape. `source` is a regular expression the whole value must
   * match, kept as a string because the spec crosses to the form as plain data; `says` is
   * the sentence the refusal ends with. A blank value always passes. */
  pattern?: { source: string; says: string };
  /** A place on the map: what Google Maps gives is read into `latitude, longitude` first. */
  mapPoint?: boolean;
};

/** The records the admin and the agent API serve today. */
export type LiveRecordKind = "renter" | "owner" | "property" | "client" | "partner" | "registration" | "contact";

/** Every record described here. Contact, Opportunity and Deal are the CRM migration's: phase 1
 * describes them, and no route serves them until phase 3, which is why `RECORDS` below, the
 * table `recordSpec` answers from, holds only the live ones. */
export type RecordKind = LiveRecordKind | "contact" | "opportunity" | "deal";

export type RecordSpec = {
  kind: RecordKind;
  /** Singular and plural, for headings and sentences. */
  one: string;
  many: string;
  /** The id column and the prefix a new row's id takes. */
  idColumn: string;
  idPrefix: string;
  /** The column to show as the record's name in a list. */
  nameColumn: string;
  file: string;
  fields: FieldSpec[];
  /** What a list of these shows, and in what order. Separate from `fields` because a list
   * shows columns nobody edits here, `offered_to` among them. `fallback` is a column shown,
   * marked as such, while `key` is blank: the form's suggested ICP until a person confirms
   * one. */
  listColumns: { key: string; label: string; fallback?: string }[];
  /** Columns the list can be filtered on, each by its exact values. */
  filters?: { key: string; label: string }[];
  /** How the form groups its fields, in order. Paul, 02/12/2026: the record exists to move a
   * lead forward, so every form opens with its next step and the rest follows by what it is
   * about. A field no section names still shows, in a last "Other" section, so adding a
   * column can never hide it. */
  sections?: FormSection[];
};

export type FormSection = {
  title: string;
  hint?: string;
  keys: string[];
  /** The one section that says what to do next, drawn so it is seen first. */
  next?: boolean;
  /** Not drawn. Its fields stay in the file and stay writable through the API, and are not
   * swept into "Other". */
  hidden?: boolean;
  /** Drawn in the wide column of a record's page rather than beside it. */
  main?: boolean;
};

const NEXT_STEP_HINT = "What happens next, and when. Keep it current and the lead never goes cold.";

/** Who owns a lead. Two people, named rather than free text, so the column stays sortable. */
const PEOPLE = ["Paul", "Nils"] as const;

const CRM = "as-salesmarketing/01-crm";

/**
 * The LINE user ID: what the sales agent's LINE drafts are addressed to. A person pastes it
 * from the `LINE: <name>` email onto the lead, because they know which lead the person is.
 *
 * Not a contact handle in the sense the CRM keeps out of these files. LINE issues one per
 * person per provider, so it reaches them only through AgentSiam's own LINE account and an
 * owner shown it could not use it to go round us. A LINE ID such as `somchai123` is the
 * handle, and is refused here by its shape.
 */
const LINE_USER_ID: FieldSpec = {
  key: "line_user_id",
  label: "LINE user ID",
  kind: "text",
  hint: "From the LINE email about them. Lets the sales agent draft to them on LINE",
  pattern: {
    source: "U[0-9a-f]{32}",
    says:
      "A LINE user ID is U and 32 letters and digits, copied from the LINE email about them. " +
      "Their LINE ID, such as somchai123, is not it: that goes in LINE ID.",
  },
};

/**
 * An email address and a LINE ID, each in a field of its own (Paul, 06/12/2026): the two
 * handles a lead is most often worked on, where they can be read at a glance and where the
 * owner form's check for a returning owner finds them. One of each; a second address or ID
 * goes in Contact on an owner lead. Guest leads keep these two too, and one phone or WhatsApp
 * number in Phone (Paul, 29/12/2026).
 *
 * Each part of the email pattern has a length limit, so checking a long value cannot take
 * long. A LINE ID is the one word LINE lets a person choose, written without the word LINE.
 */
const EMAIL: FieldSpec = {
  key: "email",
  label: "Email",
  kind: "text",
  hint: "One address, as they gave it",
  pattern: {
    source: String.raw`[^\s@;,<>()"']{1,64}@[^\s@;,<>()"']{1,253}\.[A-Za-z]{2,24}`,
    says: "An email address is one address with no spaces, such as name@example.com.",
  },
};

/** On every record of a person. Thai people are mostly spoken to by theirs. */
const NICKNAME: FieldSpec = {
  key: "nickname",
  label: "Nickname",
  kind: "text",
  hint: "What people call them, such as Mike or ตาล",
};

/** A phone number as it can be dialled: digits, with spaces, dashes, brackets and a leading +
 * allowed. Matched against other contacts by its last nine digits, as contact-keys.ts does. */
const PHONE: FieldSpec = {
  key: "phone",
  label: "Phone",
  kind: "text",
  hint: "One number, with the country code, such as +66 81 234 5678",
  pattern: {
    source: "\\+?[0-9][0-9 ()-]{6,24}",
    says: "A phone number is digits, with spaces, dashes or brackets, and a + in front for the country code.",
  },
};

const LINE_ID: FieldSpec = {
  key: "line_id",
  label: "LINE ID",
  kind: "text",
  hint: "As they gave it, such as somchai123. Not the LINE user ID",
  pattern: {
    // Never U and 32 hex digits: that is the LINE user ID, which has a field of its own.
    source: "(?!U[0-9a-f]{32}$)@?[A-Za-z0-9._-]{2,40}",
    says:
      "A LINE ID is one word of letters, digits, dots, hyphens and underscores, such as " +
      "somchai123, written without the word LINE. U and 32 letters and digits is the LINE " +
      "user ID, which goes in LINE user ID.",
  },
};

/**
 * Guest leads, renter-leads.csv.
 *
 * `contact_channel` and `source` are free text here although the shortlist uses a fixed list
 * for the same words, because these cells carry things like "website stay-request form (hi@)"
 * and narrowing them now would mean rewriting rows to fit the admin. The file came first.
 */
export const RENTER: RecordSpec = {
  kind: "renter",
  one: "guest lead",
  many: "guest leads",
  idColumn: "lead_id",
  idPrefix: "G",
  nameColumn: "name",
  file: `${CRM}/renter-leads.csv`,
  sections: [
    {
      title: "Next step",
      hint: NEXT_STEP_HINT,
      next: true,
      keys: ["stage", "owner", "main_channel", "next_action", "next_action_date", "lost_reason"],
    },
    { title: "Contact", keys: ["lead_id", "name", "nickname", "contact_channel", "email", "phone", "line_id", "line_user_id"] },
    {
      title: "What they need",
      hint: "The stay as they asked for it.",
      keys: ["dates_requested", "nights", "guests", "area_wanted", "budget_thb", "requirements"],
    },
    { title: "Source", keys: ["source", "received_date"] },
  ],
  listColumns: [
    { key: "name", label: "Name" },
    { key: "dates_requested", label: "Dates" },
    { key: "stage", label: "Stage" },
    { key: "owner", label: "Owned by" },
    { key: "next_action_date", label: "Next action" },
  ],
  fields: [
    { key: "lead_id", label: "Lead ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    NICKNAME,
    { key: "stage", label: "Stage", kind: "select", options: RENTER_STAGES },
    { key: "owner", label: "Owned by", kind: "select", options: PEOPLE },
    {
      key: "main_channel",
      label: "Main channel",
      kind: "select",
      options: MAIN_CHANNELS,
      hint: "The one channel we use with them now. LINE (AgentSiam Admin) unless they cannot use it",
    },
    { key: "contact_channel", label: "Contact channel", kind: "text", hint: "How they reached us" },
    EMAIL,
    PHONE,
    LINE_ID,
    LINE_USER_ID,
    { key: "source", label: "Source", kind: "text" },
    { key: "received_date", label: "Received", kind: "date" },
    { key: "dates_requested", label: "Dates requested", kind: "text", wide: true },
    { key: "nights", label: "Nights", kind: "number" },
    { key: "guests", label: "Guests", kind: "number" },
    { key: "area_wanted", label: "Area wanted", kind: "text" },
    { key: "budget_thb", label: "Budget, THB", kind: "text", hint: "As they put it" },
    {
      key: "requirements",
      label: "Requirements",
      kind: "textarea",
      hint: "In their words",
      wide: true,
    },
    { key: "next_action", label: "Next action", kind: "text", wide: true },
    { key: "next_action_date", label: "Next action date", kind: "date" },
    { key: "lost_reason", label: "Lost reason", kind: "multiselect", options: RENTER_LOST_REASONS, hint: "Required once the stage is lost. One or more; the detail goes in the history" },
  ],
};

/** Owner leads, leads.csv. The pipeline. */
export const OWNER: RecordSpec = {
  kind: "owner",
  one: "owner lead",
  many: "owner leads",
  idColumn: "lead_id",
  idPrefix: "L",
  nameColumn: "name",
  file: `${CRM}/leads.csv`,
  sections: [
    {
      title: "Next step",
      hint: NEXT_STEP_HINT,
      next: true,
      keys: ["stage", "assigned_to", "main_channel", "next_action", "next_action_date", "last_contact_date", "lost_reason"],
    },
    {
      title: "Who they are",
      keys: ["lead_id", "name", "nickname", "type", "contact_channel", "email", "line_id", "contact_info", "line_user_id"],
    },
    {
      title: "Their property",
      hidden: true,
      keys: ["segment", "property_type", "area", "units", "est_monthly_revenue_thb"],
    },
    {
      title: "Qualification",
      hint: "Which ICP, what they asked for and how hard to pursue it: this decides what to offer.",
      keys: ["icp", "icp_suggested", "entry_ask", "qualification", "tier_target"],
    },
    {
      title: "Source",
      keys: ["origin", "source", "referred_by", "received_date", "utm_source", "utm_medium", "utm_campaign", "referrer"],
    },
    { title: "Notes", keys: ["notes"] },
  ],
  listColumns: [
    { key: "name", label: "Name" },
    { key: "stage", label: "Stage" },
    { key: "icp", label: "ICP", fallback: "icp_suggested" },
    { key: "entry_ask", label: "Asked for" },
    { key: "origin", label: "Source" },
    { key: "source", label: "Channel" },
    { key: "qualification", label: "Grade" },
    { key: "property_type", label: "Property" },
    { key: "area", label: "Area" },
    { key: "next_action", label: "Next action" },
  ],
  filters: [
    { key: "stage", label: "Stage" },
    { key: "icp", label: "ICP" },
    { key: "entry_ask", label: "Asked for" },
    { key: "origin", label: "Source" },
    { key: "source", label: "Channel" },
    { key: "assigned_to", label: "Assigned to" },
    { key: "main_channel", label: "Main channel" },
  ],
  fields: [
    { key: "lead_id", label: "Lead ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    NICKNAME,
    { key: "stage", label: "Stage", kind: "select", options: OWNER_STAGES },
    {
      key: "icp",
      label: "ICP",
      kind: "select",
      options: ICPS,
      hint: "Confirmed by a person. One per lead; a pair from the form is settled by reading occupancy",
    },
    {
      key: "icp_suggested",
      label: "ICP suggested by the form",
      kind: "text",
      readOnly: true,
    },
    {
      key: "entry_ask",
      label: "Asked for",
      kind: "multiselect",
      options: ENTRY_ASKS,
      hint: "The services the owner came in asking for, or nothing, beside the ICP that says where the lead is going",
    },
    { key: "received_date", label: "Received", kind: "date" },
    {
      key: "qualification",
      label: "Grade",
      kind: "select",
      options: QUALIFICATIONS,
      hint: "A pursue hard, B worth working, C deprioritise",
    },
    { key: "segment", label: "Segment", kind: "select", options: OWNER_SEGMENTS },
    { key: "property_type", label: "Property type", kind: "select", options: OWNER_PROPERTY_TYPES },
    { key: "area", label: "Area", kind: "text" },
    { key: "units", label: "Units", kind: "number" },
    {
      key: "main_channel",
      label: "Main channel",
      kind: "select",
      options: MAIN_CHANNELS,
      hint: "The one channel we use with them now. LINE (AgentSiam Admin) unless they cannot use it",
    },
    {
      key: "contact_channel",
      label: "Other channels they have",
      kind: "multiselect",
      options: CONTACT_CHANNELS,
      hint: "Every channel they have. The one we use is Main channel",
    },
    EMAIL,
    LINE_ID,
    {
      key: "contact_info",
      label: "Contact",
      kind: "text",
      hint: "Phone numbers and any other handle, as written",
    },
    LINE_USER_ID,
    {
      key: "type",
      label: "Type",
      kind: "select",
      options: LEAD_TYPES,
    },
    {
      key: "origin",
      label: "Source",
      kind: "select",
      options: LEAD_ORIGINS,
      hint: "Inbound if they came to us, outbound if we found them and made the first contact",
    },
    {
      key: "source",
      label: "Channel",
      kind: "select",
      options: LEAD_SOURCES,
      hint: "Where the contact happened. Who started it is Source",
    },
    { key: "referred_by", label: "Referred by", kind: "text" },
    {
      key: "tier_target",
      label: "Service target",
      kind: "multiselect",
      options: SERVICES,
      hint: "One goal: S3, management, or S7, renter introduction. See The owner pipeline in the CRM README",
    },
    { key: "est_monthly_revenue_thb", label: "Est. monthly revenue, THB", kind: "number" },
    {
      key: "assigned_to",
      label: "Assigned to",
      kind: "select",
      options: PEOPLE,
      hint: "The AS Admin person working this lead",
    },
    { key: "next_action", label: "Next action", kind: "text", wide: true },
    { key: "next_action_date", label: "Next action date", kind: "date" },
    { key: "last_contact_date", label: "Last contact", kind: "date" },
    {
      key: "lost_reason",
      label: "Lost reason",
      kind: "multiselect",
      options: OWNER_LOST_REASONS,
      wide: true,
      hint: "Required once the stage is lost. One or more; the detail goes in the history",
    },
    {
      key: "notes",
      label: "Notes",
      kind: "textarea",
      hint: "Property, situation and objections, in their words",
      wide: true,
    },
    { key: "utm_source", label: "UTM source", kind: "text", readOnly: true },
    { key: "utm_medium", label: "UTM medium", kind: "text", readOnly: true },
    { key: "utm_campaign", label: "UTM campaign", kind: "text", readOnly: true },
    { key: "referrer", label: "Referrer", kind: "text", readOnly: true },
  ],
};

/**
 * The property pool, property-pool.csv. Properties AgentSiam does not manage, found while
 * sourcing for guest leads.
 *
 * `offered_to` and `property_id` are not editable here. The first is written when a property
 * is put to a lead, which happens on the shortlist rather than on this form, and typing a
 * lead ID into it by hand would let the two disagree.
 *
 * Nor are the five contact columns, `contact_channel`, `contact_handle`, `line_id`,
 * `first_contact_date` and `last_contact_date` (Paul, 23/12/2026). Contact details live on the
 * person, and the property page shows them from there (property-person.ts). The columns stay
 * in the file, blank, until removing them is decided.
 */
export const PROPERTY: RecordSpec = {
  kind: "property",
  one: "property",
  many: "properties",
  idColumn: "property_id",
  idPrefix: "P",
  nameColumn: "name",
  file: `${CRM}/property-pool.csv`,
  sections: [
    // Price first, because that is what the page is most often opened to change (Paul, 24/12/2026).
    // No next step: work moves on a person, so a next action and the contact dates belong to the
    // owner lead, the guest lead or the partner.
    {
      title: "Price and terms",
      main: true,
      hint: "The owner's own price, without our fee. The PDF and the page on agentsiam.com are made from these.",
      keys: ["monthly_short_let_thb", "nightly_from_thb", "min_nights", "g2_terms_agreed", "fee_paid_by", "fee_basis", "fee_pct_owner", "fee_pct_renter"],
    },
    {
      title: "The home",
      main: true,
      keys: ["property_type", "max_guests", "bedrooms", "bathrooms", "bed_setup", "features", "lacks", "pool", "size_sqm", "check_in", "check_out", "short_stay_licence"],
    },
    {
      title: "Location",
      main: true,
      keys: ["area", "area_key", "walkable", "public_point", "map_link", "landmarks"],
    },
    {
      title: "Owner and partner",
      hint: "Who runs it. Their contact details and contact dates live on the owner lead or partner, never here.",
      keys: ["property_id", "name", "owner_property_name", "run_by", "owner_lead_id", "partner_id"],
    },
    {
      title: "Rates as advertised",
      hint: "The advert's own words, conditions and all. The PDF and the page use the prices in Price and terms, not these.",
      keys: ["nightly_rate_thb", "monthly_rate_thb"],
    },
    {
      title: "OTA listings",
      hint: "The house's own listing on each, as the full link. The Airbnb link lets the agents read its calendar.",
      keys: ["airbnb_url", "booking_url", "agoda_url"],
    },
    { title: "Source and notes", main: true, keys: ["status", "source", "notes"] },
  ],
  listColumns: [
    { key: "name", label: "House" },
    { key: "area", label: "Area" },
    { key: "bedrooms", label: "Size" },
    { key: "monthly_short_let_thb", label: "Owner's price, THB" },
    { key: "owner_lead_id", label: "Owner lead" },
    { key: "offered_to", label: "Offered to" },
  ],
  filters: [
    { key: "area_key", label: "Area" },
    { key: "bedrooms", label: "Beds" },
    { key: "partner_id", label: "Partner" },
  ],
  fields: [
    { key: "property_id", label: "Property ID", kind: "text", readOnly: true },
    {
      key: "name",
      label: "AgentSiam name",
      kind: "text",
      required: true,
      hint: "The name renters see. Until it has one, the name it was found under",
    },
    {
      key: "owner_property_name",
      label: "Owner's name for it",
      kind: "text",
      hint: "What the owner calls it, such as their Airbnb title. Owner messages use this",
    },
    { key: "status", label: "Latest note", kind: "text", hint: "In words. It switches nothing: dates go in Availability, and a house we will not offer again is closed at the foot of this page", wide: true },
    {
      key: "run_by",
      label: "Run by",
      kind: "select",
      options: RUN_BY,
      hint: "agentsiam puts \"Run by AgentSiam\" on its page, anything else \"Looked after by its owner\". Names go on the owner lead or partner, not here",
    },
    {
      key: "owner_lead_id",
      label: "Owner lead",
      kind: "text",
      hint: "Whoever owns or runs it, from Owner leads. Not there yet: add them as an owner lead first",
      pattern: {
        source: "L-\\d{4,}",
        says: "It is an owner lead's ID, such as L-0004, chosen from Owner leads.",
      },
    },
    {
      key: "partner_id",
      label: "Partner",
      kind: "text",
      hint: "The partner who brought this house to us, from Partners. Blank where none did",
      pattern: {
        source: "PT-\\d{4,}",
        says: "It is a partner's ID, such as PT-0001, chosen from Partners.",
      },
    },
    { key: "area", label: "Area", kind: "text", wide: true },
    {
      key: "area_key",
      label: "Area, for matching",
      kind: "select",
      options: AREA_KEYS,
      hint: "Not set when it is in none of these",
    },
    { key: "map_link", label: "Map link", kind: "text", wide: true },
    {
      key: "public_point",
      label: "Public point",
      kind: "text",
      hint: "Latitude, longitude of a public place near it, such as a 7-Eleven. At least 100 m from the house, never the house",
      pattern: {
        source: "(?:1[6-9]|20)\\.\\d{2,6}, ?(?:9[7-9]|10[01])\\.\\d{2,6}",
        says: "It is latitude then longitude in northern Thailand, such as 18.7690, 98.9924. In Google Maps, right-click the place and click the numbers to copy them. A short maps.app.goo.gl link does not hold them.",
      },
      mapPoint: true,
    },
    {
      key: "landmarks",
      label: "Landmarks",
      kind: "textarea",
      wide: true,
      hint: "Leave it empty: the site measures three within ten minutes of a public point being saved. Empty it to have it measured again",
      pattern: {
        source: LANDMARKS_PATTERN,
        says: "Each is name | walk or drive | minutes | distance | date, such as Wua Lai Walking Street | drive | 7 min | 2.4 km | 26/11/2026, with a semicolon between two.",
      },
    },
    {
      key: "features",
      label: "What it has",
      kind: "multiselect",
      wide: true,
      options: Object.keys(PROPERTY_FEATURES),
      separator: ", ",
      ordered: true,
      hint: "Only what the owner or a photo shows. The PDF shows up to eight",
    },
    {
      key: "lacks",
      label: "What it does not have",
      kind: "multiselect",
      wide: true,
      options: LACKS,
      separator: ", ",
      ordered: true,
      hint: "Only what is known to be missing. It is then not offered to a guest who needs it. Leave blank what nobody knows",
    },
    {
      key: "size_sqm",
      label: "Size, m²",
      kind: "number",
      hint: "The living area, a bare number",
      pattern: { source: "[1-9]\\d{0,3}", says: "It is the living area in square metres, in digits only, such as 45." },
    },
    ...(["check_in", "check_out"] as const).map((key) => ({
      key,
      label: key === "check_in" ? "Check-in" : "Check-out",
      kind: "text" as const,
      hint: "As the owner gives it, such as 14:00",
      pattern: { source: "(?:[01]\\d|2[0-3]):[0-5]\\d", says: "It is a time such as 14:00." },
    })),
    {
      key: "max_guests",
      label: "Most guests",
      kind: "number",
      hint: "The most people the owner takes, children included, a bare number. Left blank, it is counted from the beds",
      pattern: { source: "[1-9]\\d?", says: "It is the most guests the owner takes, in digits only, such as 6." },
    },
    {
      key: "property_type",
      label: "Property type",
      kind: "select",
      options: OWNER_PROPERTY_TYPES,
      hint: "The same list as an owner lead. Whole house or room by room, and the style, go in Notes",
    },
    {
      key: "bedrooms",
      label: "Bedrooms",
      kind: "number",
      hint: "A bare number, or studio",
      pattern: { source: "\\d{1,2}|studio", says: "It is the number of bedrooms, such as 3, or studio." },
    },
    {
      key: "bathrooms",
      label: "Bathrooms",
      kind: "number",
      hint: "A bare number; .5 for a toilet without a shower",
      pattern: {
        source: "\\d{1,2}(?:\\.5)?",
        says: "It is the number of bathrooms, such as 2 or 2.5. Anything more goes in Notes.",
      },
    },
    { key: "bed_setup", label: "Beds", kind: "text", wide: true, hint: "A number before each kind: 1 king, 2 queen, 1 sofa bed. Remarks in brackets" },
    { key: "pool", label: "Pool", kind: "select", options: POOL_KINDS },
    { key: "walkable", label: "Walkable", kind: "select", options: WALKABLE },
    { key: "short_stay_licence", label: "Short-stay licence", kind: "select", options: LICENCES },
    {
      key: "nightly_rate_thb",
      label: "Nightly rate, THB",
      kind: "text",
      hint: "As advertised, conditions and all",
      wide: true,
    },
    {
      key: "monthly_rate_thb",
      label: "Monthly rate, THB",
      kind: "text",
      hint: "As advertised, conditions and all",
      wide: true,
    },
    {
      key: "nightly_from_thb",
      label: "Nightly price, THB",
      kind: "number",
      hint: "The owner's lowest, without our fee. Used when there is no monthly price",
      pattern: {
        source: "\\d{1,9}",
        says:
          "It is the lowest nightly rate in digits only, such as 4900, because the pool is " +
          "ranked by it. The rate in words goes in Nightly rate, THB.",
      },
    },
    {
      key: "monthly_short_let_thb",
      label: "Monthly price, THB",
      kind: "number",
      hint: "The owner's, without our fee, for the shortest let they offer",
      pattern: {
        source: "\\d{1,9}",
        says:
          "It is the monthly rate for the shortest let in digits only, such as 16000, because " +
          "the pool is ranked by it. The rates in words go in Monthly rate, THB.",
      },
    },
    {
      key: "min_nights",
      label: "Minimum nights",
      kind: "number",
      hint: "The shortest stay the owner takes, a bare number. Blank if they have not said",
      pattern: {
        source: "\\d{1,3}",
        says: "It is the shortest stay in nights, digits only, such as 30, or blank if the owner has not said.",
      },
    },
    { key: "g2_terms_agreed", label: TERMS_LABEL, kind: "select", options: YES_NO_UNKNOWN },
    {
      key: "fee_paid_by",
      label: "Fee paid by",
      kind: "select",
      options: ["owner", "renter"],
      hint: "Renter: the renter pays the fee on top of the rent, and the owner gets their full rent from us",
    },
    {
      key: "fee_pct_owner",
      label: "Fee from the owner, %",
      kind: "number",
      hint: "Only where this house is not on the standard terms. Blank is the price book's rate",
      pattern: {
        source: PERCENT,
        says:
          "It is AgentSiam's share taken from the owner's side, in digits only, such as 5. " +
          "Left blank, the rate is the price book's.",
      },
    },
    {
      key: "fee_pct_renter",
      label: "Fee from the renter, %",
      kind: "number",
      hint: "Only where this house is not on the standard terms. A co-agent let can carry both",
      pattern: {
        source: PERCENT,
        says:
          "It is the share charged to the renter, in digits only, such as 10. Left blank, the " +
          "rate is the price book's.",
      },
    },
    {
      key: "fee_basis",
      label: "Fee basis",
      kind: "select",
      options: ["inside_rent", "on_top"],
      hint: "Whether the fee sits inside the rent or is added to it. Blank is the price book's basis",
    },
    {
      key: "airbnb_url",
      label: "Airbnb",
      kind: "text",
      wide: true,
      pattern: {
        source: "https://(?:www\\.)?airbnb\\.[a-z.]+/rooms/(?:plus/)?\\d{5,}\\S*",
        says: "It is the listing's full link, such as https://www.airbnb.com/rooms/31216047.",
      },
    },
    {
      key: "booking_url",
      label: "Booking.com",
      kind: "text",
      wide: true,
      pattern: {
        source: "https://(?:www\\.)?booking\\.com/hotel/\\S+",
        says: "It is the property's full link, such as https://www.booking.com/hotel/th/example.html.",
      },
    },
    {
      key: "agoda_url",
      label: "Agoda",
      kind: "text",
      wide: true,
      pattern: {
        source: "https://(?:www\\.)?agoda\\.com/\\S+",
        says: "It is the property's full link on agoda.com.",
      },
    },
    { key: "source", label: "Source", kind: "text", hint: "Where it was found. A listing link goes in OTA listings", wide: true },
    { key: "notes", label: "Notes", kind: "textarea", wide: true },
  ],
};

/**
 * Signed owners, clients/*.md. One markdown file each rather than a row, so `file` names the
 * folder and the fields are frontmatter keys. Everything else about a client, the contract
 * terms, how they take bad news, the dated history, is prose below the frontmatter and is
 * edited as prose.
 *
 * Dates here are DD/MM/YYYY rather than ISO, because that is what the template asks for and
 * what the signed contracts use. Written as text for that reason: a date input would hand
 * back an ISO string and quietly change the convention of every record it touched.
 */
export const CLIENT: RecordSpec = {
  kind: "client",
  one: "owner client",
  many: "owner clients",
  idColumn: "client_id",
  idPrefix: "C",
  nameColumn: "name",
  file: `${CRM}/clients/`,
  listColumns: [
    { key: "name", label: "Name" },
    { key: "status", label: "Status" },
    { key: "source_lead_id", label: "Owner lead" },
    { key: "tier", label: "Tier" },
    { key: "fee_pct", label: "Fee %" },
    { key: "contract_renewal_date", label: "Renewal" },
  ],
  fields: [
    { key: "client_id", label: "Client ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    { key: "status", label: "Status", kind: "select", options: CLIENT_STATUSES },
    {
      key: "source_lead_id",
      label: "Owner lead",
      kind: "text",
      required: true,
      hint: "The L-number. The owner as a person, contact details and history, is that row",
      pattern: { source: "L-\\d{4,}", says: "an owner lead ID, such as L-0004" },
    },
    {
      key: "registration_id",
      label: "Partner registration",
      kind: "text",
      hint: "The RG-number when a partner introduced this owner, else blank",
      pattern: { source: "RG-\\d{4,}", says: "a registration ID, such as RG-0001" },
    },
    { key: "tier", label: "Tier", kind: "select", options: TIERS },
    { key: "fee_pct", label: "Fee %", kind: "number" },
    { key: "onboarding_fee_thb", label: "Onboarding fee, THB", kind: "number" },
    { key: "contract_signed_date", label: "Signed", kind: "text", hint: "DD/MM/YYYY" },
    { key: "contract_start_date", label: "Starts", kind: "text", hint: "DD/MM/YYYY" },
    { key: "contract_renewal_date", label: "Renews", kind: "text", hint: "DD/MM/YYYY" },
    { key: "notice_period_days", label: "Notice period, days", kind: "number" },
    { key: "owner_blocked_nights_cap", label: "Owner blocked nights cap", kind: "number" },
    {
      key: "properties",
      label: "Properties",
      kind: "text",
      hint: "Beds24 property IDs, as a list: [275645]",
      wide: true,
    },
  ],
};

/**
 * A real estate agent or agency in the Partner Referral Programme. The terms are
 * service-model.md's; this is who they are, whether the agreement is signed, and how they are
 * paid. Their tax and bank documents are held with the signed agreement and never here.
 *
 * An agency being recruited is one of these from first contact, `status` `prospect`, never an
 * owner lead: the CRM README's "Working a partner prospect" says why. `qualification`,
 * `last_contact_date` and `lost_reason` are what that recruitment is worked and counted on, and
 * they mean here what they mean on an owner lead.
 */
export const PARTNER: RecordSpec = {
  kind: "partner",
  one: "partner",
  many: "partners",
  idColumn: "partner_id",
  idPrefix: "PT",
  nameColumn: "name",
  file: `${CRM}/partners.csv`,
  sections: [
    {
      title: "Next step",
      hint: NEXT_STEP_HINT,
      next: true,
      keys: ["status", "assigned_to", "main_channel", "next_action", "next_action_date", "last_contact_date", "lost_reason"],
    },
    {
      title: "Partner",
      keys: ["partner_id", "name", "nickname", "company", "partner_type", "qualification", "lead_id", "source"],
    },
    { title: "Contact", keys: ["contact_channel", "email", "line_id", "contact_info", "line_user_id"] },
    {
      title: "Agreement and payment",
      hint: "No registration is accepted before the agreement is signed. The documents themselves never go in this repository.",
      keys: ["agreement_signed_date", "documents_on_file"],
    },
    { title: "Notes", keys: ["notes", "history"] },
  ],
  listColumns: [
    { key: "name", label: "Name" },
    { key: "company", label: "Company" },
    { key: "partner_type", label: "Type" },
    { key: "status", label: "Status" },
    { key: "assigned_to", label: "Assigned to" },
    { key: "main_channel", label: "Main channel" },
    { key: "qualification", label: "Grade" },
    { key: "agreement_signed_date", label: "Agreement signed" },
    { key: "next_action", label: "Next action" },
  ],
  filters: [
    { key: "assigned_to", label: "Assigned to" },
    { key: "status", label: "Status" },
    { key: "partner_type", label: "Type" },
    { key: "qualification", label: "Grade" },
    { key: "main_channel", label: "Main channel" },
  ],
  fields: [
    { key: "partner_id", label: "Partner ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    NICKNAME,
    { key: "company", label: "Company", kind: "text", hint: "Blank for an individual" },
    {
      key: "partner_type",
      label: "Partner type",
      kind: "select",
      options: PARTNER_TYPES,
      hint: "Decides the document they issue and the withholding, tax-treatment.md section 5",
    },
    {
      key: "status",
      label: "Status",
      kind: "select",
      options: PARTNER_STATUSES,
      hint: "Prospect until the partner agreement is signed",
    },
    {
      key: "assigned_to",
      label: "Assigned to",
      kind: "select",
      options: PEOPLE,
      hint: "The AS Admin person who holds the relationship",
    },
    {
      key: "qualification",
      label: "Grade",
      kind: "select",
      options: QUALIFICATIONS,
      hint: "A pursue hard, B worth working, C deprioritise, graded on their deal flow",
    },
    {
      key: "main_channel",
      label: "Main channel",
      kind: "select",
      options: MAIN_CHANNELS,
      hint: "The one channel we use with them now. LINE (AgentSiam Admin) unless they cannot use it",
    },
    {
      key: "contact_channel",
      label: "Other channels they have",
      kind: "multiselect",
      options: CONTACT_CHANNELS,
      hint: "Every channel they have. The one we use is Main channel",
    },
    EMAIL,
    LINE_ID,
    { key: "contact_info", label: "Contact", kind: "text", hint: "Phone numbers, profile links and anything else" },
    LINE_USER_ID,
    {
      key: "lead_id",
      label: "Owner lead",
      kind: "text",
      hint: "Their L-number when the same person is also an owner lead",
      pattern: { source: "L-\\d{4,}", says: "an owner lead ID, such as L-0004" },
    },
    { key: "agreement_signed_date", label: "Agreement signed", kind: "date" },
    {
      key: "documents_on_file",
      label: "Tax and bank documents on file",
      kind: "select",
      options: YES_NO,
      hint: "Tax ID, Thai ID or company certificate, and bank details, held with the agreement",
    },
    { key: "source", label: "Channel", kind: "select", options: LEAD_SOURCES },
    { key: "next_action", label: "Next action", kind: "text", wide: true },
    { key: "next_action_date", label: "Next action date", kind: "date" },
    { key: "last_contact_date", label: "Last contact", kind: "date" },
    {
      key: "lost_reason",
      label: "Lost reason",
      kind: "multiselect",
      options: PARTNER_LOST_REASONS,
      wide: true,
      hint: "Why the recruitment ended. One or more; what happened goes in the history",
    },
    { key: "notes", label: "Notes", kind: "textarea", wide: true },
    { key: "history", label: "History", kind: "textarea", wide: true, hint: "Dated lines, newest last, separated by ||" },
  ],
};

/**
 * One property a partner registered. The 90 days to sign and the 12 months of commission are
 * worked out from the two dates here, never stored.
 */
export const REGISTRATION: RecordSpec = {
  kind: "registration",
  one: "registration",
  many: "registrations",
  idColumn: "registration_id",
  idPrefix: "RG",
  nameColumn: "owner_name",
  file: `${CRM}/partner-registrations.csv`,
  sections: [
    {
      title: "Pre-check",
      hint: "A property already in the pool or on an owner lead when it was registered is not eligible. One partner per property.",
      next: true,
      keys: ["status", "precheck_notes"],
    },
    {
      title: "As the partner registered it",
      keys: ["registration_id", "partner_id", "registered_date", "owner_name", "property_address"],
    },
    {
      title: "In our records",
      hint: "The pool row and owner lead, once the property has passed and both exist",
      keys: ["property_id", "owner_lead_id"],
    },
    {
      title: "Signature",
      hint: "Set when the owner signs. The commission runs 12 months from the signed date",
      keys: ["client_id", "signed_date"],
    },
    { title: "Notes", keys: ["notes"] },
  ],
  listColumns: [
    { key: "partner_id", label: "Partner" },
    { key: "owner_name", label: "Owner" },
    { key: "property_address", label: "Property" },
    { key: "registered_date", label: "Registered" },
    { key: "status", label: "Status" },
    { key: "property_id", label: "Pool row" },
  ],
  filters: [
    { key: "status", label: "Status" },
    { key: "partner_id", label: "Partner" },
  ],
  fields: [
    { key: "registration_id", label: "Registration ID", kind: "text", readOnly: true },
    {
      key: "partner_id",
      label: "Partner",
      kind: "text",
      required: true,
      pattern: { source: "PT-\\d{4,}", says: "a partner ID, such as PT-0001" },
    },
    { key: "registered_date", label: "Registered", kind: "date", required: true, hint: "The day the partner sent it" },
    { key: "owner_name", label: "Owner's name", kind: "text", required: true },
    { key: "property_address", label: "Property address", kind: "text", required: true, wide: true },
    {
      key: "property_id",
      label: "Pool row",
      kind: "text",
      pattern: { source: "P-\\d{4,}", says: "a pool property ID, such as P-0007" },
    },
    {
      key: "owner_lead_id",
      label: "Owner lead",
      kind: "text",
      pattern: { source: "L-\\d{4,}", says: "an owner lead ID, such as L-0004" },
    },
    { key: "status", label: "Status", kind: "select", options: REGISTRATION_STATUSES },
    { key: "precheck_notes", label: "Pre-check notes", kind: "textarea", wide: true },
    {
      key: "client_id",
      label: "Client",
      kind: "text",
      pattern: { source: "C-\\d{4,}", says: "a client ID, such as C-0001" },
    },
    { key: "signed_date", label: "Signed", kind: "date" },
    { key: "notes", label: "Notes", kind: "textarea", wide: true },
  ],
};

/* ---------------------------------------------------------------------------------------
 * The CRM migration's records. Not in RECORDS until phase 3: described and tested now, so the
 * store can read and write them, and served by no route yet.
 * ------------------------------------------------------------------------------------- */

const CONTACT_ID_PATTERN = { source: "CT-\\d{4,}", says: "a contact ID, such as CT-0001" };
const OPPORTUNITY_ID_PATTERN = { source: "O-\\d{4,}", says: "an opportunity ID, such as O-0001" };
const DEAL_ID_PATTERN = { source: "D-\\d{4,}", says: "a deal ID, such as D-0001" };
const OWNER_LEAD_ID_PATTERN = { source: "L-\\d{4,}", says: "an owner lead ID, such as L-0004" };
const RENTER_LEAD_ID_PATTERN = { source: "G-\\d{4,}", says: "a guest lead ID, such as G-0003" };
const PARTNER_ID_PATTERN = { source: "PT-\\d{4,}", says: "a partner ID, such as PT-0001" };

/** One or more properties: pool rows by P-number, managed houses by Beds24 property ID. */
const PROPERTIES_PATTERN = {
  source: "(?:P-\\d{4,}|\\d{3,})(?:; (?:P-\\d{4,}|\\d{3,}))*",
  says: "pool property IDs such as P-0007, or Beds24 property IDs such as 275645, separated by semicolons",
};

/** One person, contacts.csv. */
export const CONTACT: RecordSpec = {
  kind: "contact",
  one: "contact",
  many: "contacts",
  idColumn: "contact_id",
  idPrefix: "CT",
  nameColumn: "name",
  file: `${CRM}/contacts.csv`,
  sections: [
    // The CT-#### id and a merge's target are not drawn: an id means nothing to the person
    // reading, and the page names a merged contact's target by name above the form.
    { title: "Id", keys: ["contact_id", "merged_into"], hidden: true },
    { title: "Person", keys: ["name", "nickname", "roles", "status", "assigned_to", "language"] },
    {
      title: "How to reach them",
      hint: "One of each. Anything else about reaching them goes in the notes below.",
      keys: ["email", "phone", "line_id", "line_user_id", "contact_notes"],
    },
    { title: "Record", keys: ["first_lead_id", "partner_id", "created_on", "notes"] },
  ],
  listColumns: [
    { key: "name", label: "Name" },
    { key: "roles", label: "Roles" },
    { key: "assigned_to", label: "Assigned to" },
    { key: "status", label: "Status" },
  ],
  filters: [
    { key: "roles", label: "Role" },
    { key: "status", label: "Status" },
    { key: "assigned_to", label: "Assigned to" },
  ],
  fields: [
    { key: "contact_id", label: "Contact ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    NICKNAME,
    { key: "roles", label: "Roles", kind: "multiselect", options: CONTACT_ROLES, required: true },
    { key: "status", label: "Status", kind: "select", options: CONTACT_STATUSES },
    {
      key: "merged_into",
      label: "Merged into",
      kind: "text",
      // Written by a merge, which re-points every reference; typed by hand it would point
      // a contact away without moving its leads, so neither the form nor the agent API writes it.
      readOnly: true,
      hint: "The contact this one was merged into",
      pattern: CONTACT_ID_PATTERN,
    },
    { key: "partner_id", label: "Partner", kind: "text", pattern: PARTNER_ID_PATTERN },
    { key: "assigned_to", label: "Assigned to", kind: "select", options: PEOPLE },
    EMAIL,
    PHONE,
    LINE_ID,
    LINE_USER_ID,
    {
      key: "contact_notes",
      label: "Contact notes",
      kind: "textarea",
      wide: true,
      hint: "Anything about reaching them that does not fit a field above",
    },
    { key: "language", label: "Language", kind: "text" },
    { key: "first_lead_id", label: "First lead", kind: "text", pattern: OWNER_LEAD_ID_PATTERN },
    { key: "created_on", label: "Created", kind: "date", readOnly: true },
    { key: "notes", label: "Notes", kind: "textarea", wide: true },
  ],
};

/** One sale being pursued, opportunities.csv. */
export const OPPORTUNITY: RecordSpec = {
  kind: "opportunity",
  one: "opportunity",
  many: "opportunities",
  idColumn: "opportunity_id",
  idPrefix: "O",
  nameColumn: "opportunity_id",
  file: `${CRM}/opportunities.csv`,
  listColumns: [
    { key: "contact_id", label: "Contact" },
    { key: "stage", label: "Stage" },
    { key: "services", label: "Services" },
    { key: "properties", label: "Properties" },
    { key: "assigned_to", label: "Assigned to" },
    { key: "next_action", label: "Next action" },
  ],
  filters: [
    { key: "stage", label: "Stage" },
    { key: "assigned_to", label: "Assigned to" },
  ],
  fields: [
    { key: "opportunity_id", label: "Opportunity ID", kind: "text", readOnly: true },
    { key: "contact_id", label: "Contact", kind: "text", required: true, pattern: CONTACT_ID_PATTERN },
    { key: "lead_id", label: "Lead", kind: "text", pattern: OWNER_LEAD_ID_PATTERN },
    { key: "properties", label: "Properties", kind: "text", required: true, wide: true, pattern: PROPERTIES_PATTERN },
    { key: "services", label: "Services", kind: "multiselect", options: SERVICES, required: true },
    { key: "stage", label: "Stage", kind: "select", options: OPPORTUNITY_STAGES, required: true },
    { key: "est_monthly_revenue_thb", label: "Est. monthly revenue, THB", kind: "number" },
    {
      key: "proposal_file",
      label: "Proposal",
      kind: "text",
      wide: true,
      hint: "The proposal's path in as-salesmarketing/03-proposals-contracts/proposals/",
    },
    { key: "assigned_to", label: "Assigned to", kind: "select", options: PEOPLE, required: true },
    { key: "next_action", label: "Next action", kind: "text", wide: true },
    { key: "next_action_date", label: "Next action date", kind: "date" },
    { key: "opened_on", label: "Opened", kind: "date" },
    { key: "closed_on", label: "Closed", kind: "date" },
    { key: "lost_reason", label: "Lost reason", kind: "multiselect", options: OWNER_LOST_REASONS },
    { key: "deal_id", label: "Deal", kind: "text", pattern: DEAL_ID_PATTERN },
    { key: "notes", label: "Notes", kind: "textarea", wide: true },
  ],
};

/** What was agreed, deals/D-####-slug.md: a management agreement, or an agreed renter let. */
export const DEAL: RecordSpec = {
  kind: "deal",
  one: "deal",
  many: "deals",
  idColumn: "deal_id",
  idPrefix: "D",
  nameColumn: "name",
  file: `${CRM}/deals`,
  listColumns: [
    { key: "name", label: "Name" },
    { key: "kind", label: "Kind" },
    { key: "status", label: "Status" },
    { key: "contact_id", label: "Contact" },
    { key: "contract_renewal_date", label: "Renewal" },
  ],
  filters: [
    { key: "kind", label: "Kind" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "deal_id", label: "Deal ID", kind: "text", readOnly: true },
    { key: "name", label: "Name", kind: "text", required: true },
    { key: "kind", label: "Kind", kind: "select", options: DEAL_KINDS, required: true },
    { key: "status", label: "Status", kind: "select", options: DEAL_STATUSES, required: true },
    { key: "contact_id", label: "Contact", kind: "text", required: true, pattern: CONTACT_ID_PATTERN },
    { key: "opportunity_id", label: "Opportunity", kind: "text", pattern: OPPORTUNITY_ID_PATTERN },
    { key: "registration_id", label: "Partner registration", kind: "text", pattern: { source: "RG-\\d{4,}", says: "a registration ID, such as RG-0001" } },
    { key: "renter_lead_id", label: "Guest lead", kind: "text", pattern: RENTER_LEAD_ID_PATTERN },
    { key: "services", label: "Services", kind: "multiselect", options: SERVICES },
    { key: "properties", label: "Properties", kind: "text", required: true, wide: true, pattern: PROPERTIES_PATTERN },
    { key: "fee_pct", label: "Fee %", kind: "number" },
    { key: "onboarding_fee_thb", label: "Onboarding fee, THB", kind: "number" },
    { key: "notice_period_days", label: "Notice period, days", kind: "number" },
    { key: "owner_blocked_nights_cap", label: "Owner blocked nights cap", kind: "number" },
    { key: "contract_signed_date", label: "Signed", kind: "date" },
    { key: "contract_start_date", label: "Starts", kind: "date" },
    { key: "contract_renewal_date", label: "Renews", kind: "date" },
    { key: "let_start", label: "Let starts", kind: "date" },
    { key: "let_end", label: "Let ends", kind: "date" },
    { key: "monthly_rent_thb", label: "Monthly rent, THB", kind: "number" },
    { key: "fee_paid_by", label: "Fee paid by", kind: "select", options: ["owner", "renter"] },
    { key: "assigned_to", label: "Assigned to", kind: "select", options: PEOPLE, required: true },
    { key: "next_action", label: "Next action", kind: "text", wide: true },
    { key: "next_action_date", label: "Next action date", kind: "date" },
    { key: "created_on", label: "Created", kind: "date", readOnly: true },
  ],
};

/**
 * Whether an Opportunity may move from one stage to the other, by OPPORTUNITY_MOVES. The
 * reason it may not, or null. A row with no stage yet is a new one and may start anywhere but
 * `won`, which only winning reaches.
 */
export function opportunityMoveProblem(from: string, to: string): string | null {
  const before = from.trim();
  const after = to.trim();
  if (before === after) return null;
  if (!before) return after === "won" ? "An opportunity cannot start at won: it is won with its deal." : null;
  const allowed = (OPPORTUNITY_MOVES as Record<string, readonly string[]>)[before];
  if (!allowed) return null;
  if (allowed.includes(after)) return null;
  if (allowed.length === 0) return `A ${before} opportunity is final and cannot move to ${after}.`;
  return `An opportunity at ${before} can move to ${allowed.join(", ")}, not to ${after}.`;
}

/**
 * What a whole Opportunity row needs at its stage, once a save is merged into it: the
 * migration design's stage table. Only a save touching the stage or one of the fields it
 * reads is held to it, so an older row can still take a note.
 */
export function opportunityRowProblem(
  row: Record<string, string | undefined>,
  changes: Record<string, string>,
): string | null {
  const read = ["stage", "lost_reason", "next_action_date", "proposal_file", "est_monthly_revenue_thb", "deal_id"];
  if (!read.some((key) => key in changes)) return null;
  const value = (key: string) => (row[key] ?? "").trim();
  switch (value("stage")) {
    case "lost":
      return value("lost_reason") ? null : "A lost opportunity needs its lost reason.";
    case "nurture":
      return value("next_action_date") ? null : "A nurtured opportunity needs a next action date, the day to pick it up again.";
    case "proposal":
      if (!value("proposal_file")) return "An opportunity at proposal needs the proposal it sent.";
      return value("est_monthly_revenue_thb") ? null : "An opportunity at proposal needs its estimated monthly revenue.";
    case "won":
      return value("deal_id") ? null : "A won opportunity needs its deal.";
    default:
      return null;
  }
}

/** What a Deal needs by its kind: a management deal comes from an Opportunity, a renter let
 * from a guest lead with its dates and rent. */
export function dealProblem(values: Record<string, string | undefined>): string | null {
  const value = (key: string) => (values[key] ?? "").trim();
  if (value("kind") === "management" && !value("opportunity_id")) {
    return "A management deal needs the opportunity it was won from.";
  }
  if (value("kind") === "renter-let") {
    const missing = ["renter_lead_id", "let_start", "monthly_rent_thb"].filter((key) => !value(key));
    if (missing.length > 0) return `A renter let needs ${missing.join(", ")}.`;
  }
  return null;
}

export const RECORDS: Record<LiveRecordKind, RecordSpec> = {
  renter: RENTER,
  owner: OWNER,
  property: PROPERTY,
  client: CLIENT,
  partner: PARTNER,
  registration: REGISTRATION,
  contact: CONTACT,
};

/**
 * An owner lead's contact columns, and where each lives once the lead has a Contact (target
 * architecture 4.2). From then on the Contact is the source: the lead's own cells are kept as
 * they were, frozen, until the cut-over. `contact_channel` stays on the lead: the Contact's
 * channel column, `preferred_channel`, is deferred until after the migration.
 */
export const OWNER_CONTACT_COLUMNS: Record<string, string> = {
  email: "email",
  line_id: "line_id",
  line_user_id: "line_user_id",
  contact_info: "contact_notes",
};

/** The owner lead's form for a lead that has a Contact: the contact columns left out, because
 * they are edited on the Contact. */
export function ownerSpecWithContact(): RecordSpec {
  return withoutContactColumns(OWNER);
}

/** The same for a partner that has a Contact. */
export function partnerSpecWithContact(): RecordSpec {
  return withoutContactColumns(PARTNER);
}

function withoutContactColumns(spec: RecordSpec): RecordSpec {
  const moved = (key: string) => key in OWNER_CONTACT_COLUMNS;
  return {
    ...spec,
    fields: spec.fields.filter((field) => !moved(field.key)),
    sections: spec.sections?.map((section) => ({ ...section, keys: section.keys.filter((key) => !moved(key)) })),
  };
}

/** Own keys only: "constructor" or "toString" is a key of every object, and was taken for a
 * record until 06/12/2026, which answered with a server error. */
export function recordSpec(kind: string): RecordSpec | null {
  return Object.hasOwn(RECORDS, kind) ? RECORDS[kind as LiveRecordKind] : null;
}

/** The columns a form may write: everything in the spec that is not the id. */
export function writableFields(spec: RecordSpec): FieldSpec[] {
  return spec.fields.filter((field) => !field.readOnly);
}

/** Whether a save changes anything the stage rule below reads, and so has to be held to it. */
export function touchesStageRule(changes: Record<string, string>): boolean {
  return ["stage", "lost_reason", "next_action_date"].some((key) => key in changes);
}

/**
 * What the CRM README's stage table asks of a whole lead row once a save is merged into it: a
 * lost lead says why, and a nurtured one says when it is picked up again. Only a save that
 * touches the stage, the reason or the date is held to it, so an older row that breaks the
 * rule can still take a note or a history line until someone puts it right.
 */
export function leadRowProblem(
  row: Record<string, string | undefined>,
  changes: Record<string, string>,
): string | null {
  if (!touchesStageRule(changes)) return null;
  const stage = (row.stage ?? "").trim();
  if (stage === "lost" && !(row.lost_reason ?? "").trim()) {
    return "A lost lead needs its lost reason: pick one or more, and say what happened in the history.";
  }
  if (stage === "nurture" && !(row.next_action_date ?? "").trim()) {
    return "A nurtured lead needs a next action date, the day to pick it up again.";
  }
  return null;
}

/**
 * A real day, written YYYY-MM-DD, in a year this CRM can mean. The shape alone let 2026-02-31,
 * 2026-12-99 and 0000-00-00 in, and a Buddhist-era year such as 2569 is the right day in the
 * wrong calendar. Each made the work queue count days overdue wrongly, and one in a
 * registration took three pages down (CRM stress test, 06/12/2026).
 *
 * Whether the day exists is decided by isRealDay, the test the pages use when they read a
 * date, so a day a save accepts is one they show as a day. The years are the save's own
 * limit: a page still reads an old row with a year outside them as the day it names.
 */
export function isCalendarDate(value: string): boolean {
  if (!isRealDay(value)) return false;
  const year = Number(value.slice(0, 4));
  return year >= 2000 && year <= 2100;
}

/**
 * The longest value a field takes: a line of text, or a block of it. Generous against
 * everything in the files on 06/12/2026, where the longest line is a 546-character next action
 * and the longest block a 3,076-character note, and short enough that a save cannot swell a
 * file towards the size the store reads in one go.
 */
const MAX_LINE = 2_000;
const MAX_BLOCK = 10_000;

/** What a value that is neither text nor a number is, in words, for a refusal. */
function notText(raw: unknown): string {
  if (Array.isArray(raw)) return "a list";
  if (typeof raw === "boolean") return "true or false";
  if (typeof raw === "number") return "a number that is not finite";
  return typeof raw === "object" ? "an object" : `a ${typeof raw}`;
}

/**
 * Keep only what this record may be sent, and refuse a value it should not hold.
 *
 * Returns the changes to write, or the reason it will not be written. Unknown keys are
 * dropped rather than refused, because a browser that posts a stale field after a column is
 * renamed should not block the rest of the save. Refused: a value outside a fixed list,
 * because that one would put a word into the file that nothing downstream understands; a
 * value that is not text or a number, which was written as "[object Object]"; a value over
 * the length limit; a date that is not a real day; and a value that misses its field's shape.
 * A number written with thousands separators, 16,000 or 16 000, is written as 16000.
 *
 * `adding` is for a new row: every required field must then be given, and a new owner or
 * guest lead starts at `new` unless a stage is given, as one added through the agent API
 * does. Without it an empty lead with no stage could be added (stress test, 06/12/2026).
 */
export function cleanChanges(
  spec: RecordSpec,
  input: Record<string, unknown>,
  options: { adding?: boolean } = {},
): { changes: Record<string, string> } | { error: string } {
  const changes: Record<string, string> = {};
  for (const field of writableFields(spec)) {
    if (!Object.hasOwn(input, field.key)) continue;
    const raw = input[field.key];
    if (raw !== null && raw !== undefined && typeof raw !== "string" && !(typeof raw === "number" && Number.isFinite(raw))) {
      return { error: `${field.label} is written as text, not as ${notText(raw)}.` };
    }
    let value = typeof raw === "string" ? raw.trim() : raw === undefined || raw === null ? "" : String(raw);
    const max = field.kind === "textarea" ? MAX_BLOCK : MAX_LINE;
    if (value.length > max) {
      return {
        error: `${field.label} is ${value.length.toLocaleString("en-GB")} characters long, and takes at most ${max.toLocaleString("en-GB")}.`,
      };
    }
    if (field.kind === "number" && /^\d{1,3}(?:[, ]\d{3})+$/.test(value)) {
      value = value.replace(/[, ]/g, "");
    }
    if (field.mapPoint) value = readMapPoint(value);
    if (field.kind === "multiselect" && field.options) {
      const options = field.options;
      const separator = field.separator ?? MULTI_SEPARATOR;
      const chosen = splitMulti(value, separator);
      const unknown = chosen.find((part) => !options.includes(part));
      if (unknown !== undefined) {
        return {
          error: `${field.label} cannot include "${unknown}". Each choice is one of: ${options.join(", ")}, separated by ${separator.trim() === "," ? "commas" : "semicolons"}, or left blank.`,
        };
      }
      // Written in list order and once each, so the same set is always the same cell.
      changes[field.key] = (field.ordered ? [...new Set(chosen)] : options.filter((option) => chosen.includes(option))).join(separator);
      continue;
    }
    if (field.options && value !== "" && !field.options.includes(value)) {
      return {
        error: `${field.label} cannot be "${value}". It is one of: ${field.options.join(", ")}, or left blank.`,
      };
    }
    if (field.required && value === "") {
      return { error: `${field.label} cannot be empty.` };
    }
    // Every date in the CSV files is ISO, and the work queue reads nothing else as a date: a
    // next action dated 5/12/2026 would never come due.
    if (field.kind === "date" && value !== "" && !isCalendarDate(value)) {
      return {
        error: `${field.label} cannot be "${value}". A date is a real day written YYYY-MM-DD, such as 2026-12-05, with the year as 2026 rather than 2569.`,
      };
    }
    if (field.pattern && value !== "" && !new RegExp(`^(?:${field.pattern.source})$`).test(value)) {
      return { error: `${field.label} cannot be "${value}". ${field.pattern.says}` };
    }
    changes[field.key] = value;
  }
  if (options.adding) {
    const missing = writableFields(spec).filter((field) => field.required && !changes[field.key]);
    if (missing.length > 0) {
      const labels = missing.map((field) => field.label);
      const named = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : labels[0];
      const record = spec.one.charAt(0).toUpperCase() + spec.one.slice(1);
      return { error: `${record} not added: ${named} cannot be empty.` };
    }
    if ((spec.kind === "owner" || spec.kind === "renter") && !changes.stage) changes.stage = "new";
  }
  return { changes };
}
