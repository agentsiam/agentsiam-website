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
 * What it refuses is what the inquiry file must never hold: a contact handle, and the
 * renter's name. Handles stay in the mailbox they arrived in until an owner has accepted the
 * introduction terms, and the name stays on the lead row, because this record is what an
 * owner is shown. A field named like either, or a value that reads as an email address or a
 * phone number, refuses the save and says where it was found. So does a column that belongs
 * to the row, such as the stage. Unknown answers are kept as sent: an empty string or null is
 * a fact about what the renter has not said yet, and nothing here fills it in.
 */

import { PETS, SMOKING } from "@/lib/stay-request";

/** Keys that name a handle rather than a channel. `contact_channels` (kinds only) is
 * allowed. */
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
  "line_user_id",
  "whatsapp",
  "telegram",
]);

/** Keys that name the renter. `name` counts only at the top, where it can only be theirs;
 * deeper down it may name a page or a channel. */
const NAME_KEYS = new Set(["name", "full_name", "first_name", "last_name", "guest_name", "renter_name", "nickname"]);

/** Columns of the lead row that say where the lead stands. The list and the stage rule read
 * them from the row, so a copy in the record would only drift from it. */
const ROW_KEYS = ["stage", "owner", "next_action", "next_action_date", "lost_reason"];

/** Written by the site from the handles a request arrived with, under a key that lives only
 * in the deployment (src/lib/lead-match.ts). A paste cannot compute one, and a copied one
 * would tie this renter to someone else. */
const COMPUTED_KEYS = ["contact_keys", "repeat_of"];

const EMAIL = /[^\s@<>()"]+@[^\s@<>()"]+\.[a-z]{2,}/i;
/** A plus sign and at least eight digits, spaces and dashes allowed between. Bare long
 * digit runs are not matched, because mailbox and message ids are exactly that. */
const PHONE = /\+\d[\d\s-]{7,}\d/;
/** A Thai number written the domestic way: a mobile as ten digits from 06, 08 or 09, a
 * landline as nine from 02 to 07, spaces and dashes allowed between. Never inside a longer
 * run of digits, so a message id still passes. */
const LOCAL_PHONE = /(?<![\d+])0(?:[689](?:[\s-]?\d){8}|[2-7](?:[\s-]?\d){7})(?!\d)/;

/** Where in the enquiry a handle turned up, as `notes` or `source.from`. */
function findHandle(value: unknown, path: string): string | null {
  if (typeof value === "string") {
    if (EMAIL.test(value)) return `${path} holds an email address`;
    if (PHONE.test(value) || LOCAL_PHONE.test(value)) return `${path} holds a phone number`;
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
      const lower = key.toLowerCase();
      if (HANDLE_KEYS.has(lower)) return `${here} is a contact handle field`;
      if (NAME_KEYS.has(lower) && (lower !== "name" || !path)) {
        return `${here} is the renter's name, which stays on the lead row`;
      }
      const found = findHandle(inner, here);
      if (found) return found;
    }
  }
  return null;
}

export type ManualInquiry = Record<string, unknown>;

/** The counts, which are whole numbers. `budget_amount` is a number too but need not be whole. */
const COUNT_KEYS = new Set(["nights", "adults", "children", "pets_count"]);

/** Two answers the owner message translates word for word, so a word outside the form's list
 * has nothing to be translated to and printed as "undefined". */
const FIXED_WORDS: Record<string, readonly string[]> = { pets: PETS, smoking: SMOKING };

/**
 * Why a field of the enquiry has the wrong kind of value, or null. Each field of `BLANK`
 * holds what its blank is: text, a number, or a list of text. Null is allowed anywhere, as
 * "not known yet". The lead page and the owner messages read these fields as those types, so
 * a number where text belongs, such as `bedrooms_minimum: 4`, took the lead page down. A
 * field the shape does not name is kept as sent and not checked.
 */
function shapeProblem(fields: Record<string, unknown>): string | null {
  for (const [key, blank] of Object.entries(BLANK)) {
    if (!(key in fields)) continue;
    const value = fields[key];
    if (value === null) continue;
    if (Array.isArray(blank)) {
      if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
        return `${key} must be a list of text, such as ["fast wifi", "a desk"], or [] when nothing is known`;
      }
    } else if (blank === null) {
      const whole = COUNT_KEYS.has(key);
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || (whole && !Number.isInteger(value))) {
        return `${key} must be ${whole ? "a whole number" : "a number"} of zero or more, written without quotes, or null when it is not known`;
      }
    } else if (typeof value !== "string") {
      return `${key} must be text in quotes, or "" when it is not known`;
    }
  }
  for (const [key, words] of Object.entries(FIXED_WORDS)) {
    const value = fields[key];
    if (typeof value === "string" && value !== "" && !words.includes(value)) {
      return `${key} cannot be "${value}". It is one of: ${words.join(", ")}, or "" when it is not known`;
    }
  }
  return null;
}

/** Null where text or a list belongs is unknown too, and is written as the blank the readers
 * expect rather than as null, which they would fail on. */
function blanksForNulls(fields: Record<string, unknown>): Record<string, unknown> {
  const out = { ...fields };
  for (const [key, blank] of Object.entries(BLANK)) {
    if (key in out && out[key] === null && blank !== null) out[key] = Array.isArray(blank) ? [] : blank;
  }
  return out;
}

/**
 * The reason a set of changes to an existing enquiry would be refused, or null. Same handle
 * rule and the same value types as a whole enquiry; nothing is filled in, because a change
 * names only what changed.
 */
export function inquiryChangesProblem(changes: unknown): string | null {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return "inquiryChanges must be one JSON object of the fields to change.";
  }
  if ("lead_id" in changes) return "inquiryChanges cannot change lead_id.";
  const computed = COMPUTED_KEYS.find((key) => key in changes);
  if (computed) return `inquiryChanges cannot set ${computed}: the site writes it from the handles a request arrived with.`;
  const row = ROW_KEYS.find((key) => key in changes);
  if (row) return `inquiryChanges cannot carry ${row}: it is a column of the lead row, so change it there.`;
  const handle = findHandle(changes, "");
  if (handle) return `inquiryChanges was refused: ${handle}. Contact handles stay out of the CRM.`;
  const shape = shapeProblem(changes as Record<string, unknown>);
  return shape ? `inquiryChanges was refused: ${shape}.` : null;
}

/** The changes as they are written, once `inquiryChangesProblem` has passed them: a null
 * where text or a list belongs written as that blank. */
export function cleanInquiryChanges(changes: Record<string, unknown>): Record<string, unknown> {
  return blanksForNulls(changes);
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
 * the store assigns the id and a prepared one may already be taken, and so are
 * `contact_keys` and `repeat_of`, which a hand-entered lead never has the handles to compute.
 *
 * Taken as JSON text, which is what the admin's box sends, or as the object itself, which is
 * what an agent's tool tends to send. An object used to be dropped without a word, and the
 * lead was added with no enquiry. Anything else is refused.
 */
export function parseManualInquiry(
  sent: unknown,
): { inquiry: ManualInquiry | null } | { error: string } {
  if (sent === undefined || sent === null) return { inquiry: null };

  let parsed: unknown;
  if (typeof sent === "string") {
    const trimmed = sent.trim();
    if (!trimmed) return { inquiry: null };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { error: "The structured enquiry is not valid JSON, so nothing was saved." };
    }
  } else {
    parsed = sent;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      error: "The structured enquiry must be one JSON object, or that object as JSON text, so nothing was saved.",
    };
  }

  const handle = findHandle(parsed, "");
  if (handle) {
    return {
      error: `The structured enquiry was refused: ${handle}. Contact handles stay out of the CRM, so nothing was saved.`,
    };
  }
  const row = ROW_KEYS.find((key) => key in parsed);
  if (row) {
    return {
      error: `The structured enquiry carries ${row}, which is a column of the lead row: set it on the row, so nothing was saved.`,
    };
  }

  const shape = shapeProblem(parsed as ManualInquiry);
  if (shape) {
    return { error: `The structured enquiry was refused: ${shape}. Nothing was saved.` };
  }

  const inquiry: ManualInquiry = blanksForNulls({ ...BLANK, ...(parsed as ManualInquiry) });
  delete inquiry.lead_id;
  for (const key of COMPUTED_KEYS) delete inquiry[key];
  return { inquiry };
}
