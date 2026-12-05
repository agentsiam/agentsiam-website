/**
 * The structured enquiry for a renter lead entered by hand in the admin.
 *
 * The request form on the public site writes `inquiries/G-####.json` itself. A lead that
 * arrived by email, phone or a colleague's forward had no way to get one, so everything
 * beyond the lead row's dozen cells (must-haves, exclusions, what is still unknown) lived
 * only in whoever took the enquiry. This lets the person or agent adding the lead paste
 * the enquiry as JSON beside the row, and the route writes it once the row has its id.
 *
 * Pure and server-only by use: no I/O, so the route can refuse a bad enquiry before
 * anything is written.
 *
 * What it refuses is the one thing the inquiry file must never hold: a contact handle.
 * Handles stay in the mailbox they arrived in until an owner has accepted the introduction
 * terms, so a field named like one, or a value that reads as an email address or an
 * international phone number, refuses the save and says where it was found. Unknown answers
 * are kept as sent: an empty string or null is a fact about what the renter has not said
 * yet, and nothing here fills it in.
 */

/** Keys that name a handle rather than a channel. `contact_channels` (kinds only) and
 * `contact_keys` (keyed fingerprints, never the handle) are allowed. */
const HANDLE_KEYS = new Set([
  "email",
  "emails",
  "email_address",
  "phone",
  "phones",
  "phone_number",
  "mobile",
  "contact_handle",
  "contact_info",
  "handle",
  "line_id",
  "whatsapp",
  "telegram",
]);

const EMAIL = /[^\s@<>()"]+@[^\s@<>()"]+\.[a-z]{2,}/i;
/** A plus sign and at least eight digits, spaces and dashes allowed between. Bare long
 * digit runs are not matched, because mailbox and message ids are exactly that. */
const PHONE = /\+\d[\d\s-]{7,}\d/;

/** Where in the enquiry a handle turned up, as `notes` or `source.from`. */
function findHandle(value: unknown, path: string): string | null {
  if (typeof value === "string") {
    if (EMAIL.test(value)) return `${path} holds an email address`;
    if (PHONE.test(value)) return `${path} holds a phone number`;
    return null;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = findHandle(value[index], `${path}[${index}]`);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      const here = path ? `${path}.${key}` : key;
      if (HANDLE_KEYS.has(key.toLowerCase())) return `${here} is a contact handle field`;
      const found = findHandle(inner, here);
      if (found) return found;
    }
  }
  return null;
}

export type ManualInquiry = Record<string, unknown>;

/**
 * The reason a set of changes to an existing enquiry would be refused, or null. Same handle
 * rule as a whole enquiry; nothing is filled in, because a change names only what changed.
 */
export function inquiryChangesProblem(changes: unknown): string | null {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return "inquiryChanges must be one JSON object of the fields to change.";
  }
  if ("lead_id" in changes) return "inquiryChanges cannot change lead_id.";
  const handle = findHandle(changes, "");
  return handle ? `inquiryChanges was refused: ${handle}. Contact handles stay out of the CRM.` : null;
}

/**
 * Every field of `Inquiry` (src/lib/admin/types.ts) as blank: "" for text, null for a number
 * nobody gave, [] for a list. The lead page and the owner messages read these fields
 * directly, so an enquiry pasted without one of them crashed the lead page. A field the
 * paste leaves out is written as unknown rather than invented. `lead_id` is the store's.
 */
const BLANK: Record<string, unknown> = {
  received_on: "",
  received_at: "",
  routing: "",
  property_ref: "",
  property_name: "",
  reply_language: "",
  wrote_in: "",
  from_page: "",
  contact_channels: [],
  check_in: "",
  check_out: "",
  nights: null,
  date_flexibility: "",
  adults: null,
  children: null,
  children_ages: "",
  budget_amount: null,
  budget_unit: "",
  budget_currency: "",
  area_wanted: "",
  bedrooms_minimum: "",
  must_haves: [],
  party: "",
  vehicle: "",
  pets: "",
  pets_count: null,
  pets_species: "",
  smoking: "",
  notes: "",
  found_via: "",
  consent_to_pass_to_owner: "",
  consent_text: "",
};

/**
 * The enquiry as pasted, checked. Empty text is no enquiry, which is allowed: a lead taken
 * on the phone may have nothing beyond its row. `lead_id` in the paste is ignored, because
 * the store assigns the id and a prepared one may already be taken.
 */
export function parseManualInquiry(
  text: string,
): { inquiry: ManualInquiry | null } | { error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { inquiry: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { error: "The structured enquiry is not valid JSON, so nothing was saved." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "The structured enquiry must be one JSON object, so nothing was saved." };
  }

  const handle = findHandle(parsed, "");
  if (handle) {
    return {
      error: `The structured enquiry was refused: ${handle}. Contact handles stay out of the CRM, so nothing was saved.`,
    };
  }

  const inquiry: ManualInquiry = { ...BLANK, ...(parsed as ManualInquiry) };
  for (const [key, blank] of Object.entries(BLANK)) {
    // A null where text or a list belongs is unknown too, and is written as the blank the
    // readers expect rather than as null.
    if (inquiry[key] === null && blank !== null) inquiry[key] = blank;
  }
  const channels = inquiry.contact_channels;
  if (
    channels !== undefined &&
    !(Array.isArray(channels) && channels.every((item) => typeof item === "string"))
  ) {
    return { error: "contact_channels must be a list of channel kinds, so nothing was saved." };
  }
  delete inquiry.lead_id;
  return { inquiry };
}
