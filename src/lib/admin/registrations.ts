import { addDaysIso, addMonthsIso, bangkokToday, isRealDay } from "./dates";
import { stageOf } from "./readiness";
import { readClients, readOwnerLeads, readProperties } from "./store";
import { HOLDING_STATUSES, type OwnerLead, type Partner, type PoolProperty, type Registration } from "./types";

/**
 * The Partner Referral Programme's rules that a saved registration can break, and what the
 * pre-check should look at. The rules are service-model.md's, "Partner referral programme",
 * and the CRM README's "Partners and referral registrations".
 */

/** A cell as the rules read it: trimmed, and empty where the column is missing. */
const text = (value: string | undefined) => (value ?? "").trim();

/**
 * A registration's status as the rules read it: trimmed and in lower case, like a lead's stage,
 * and pending when blank. The save route writes pending for a new registration that names no
 * status, and a blank status has released nothing, so it cannot be what lets a second partner
 * register a property the first still holds.
 */
export function registrationStatus(row: Pick<Registration, "status">): string {
  return stageOf(row.status) || "pending";
}

const HOLDING = new Set<string>(HOLDING_STATUSES);
const holds = (row: Registration) => HOLDING.has(registrationStatus(row));
const accepted = (row: Registration | undefined) =>
  row !== undefined && ["accepted", "signed"].includes(registrationStatus(row));

/** Where a partner's agreement stands: signed on a real day no later than today, or not. A date
 * in the future or one the calendar does not have is not a signature yet. */
export type AgreementState = "signed" | "missing" | "invalid" | "future";

export function agreementState(partner: Pick<Partner, "agreement_signed_date">, today = bangkokToday()): AgreementState {
  const day = text(partner.agreement_signed_date);
  if (!day) return "missing";
  if (!isRealDay(day)) return "invalid";
  return day > today ? "future" : "signed";
}

/** Why none of this partner's registrations can be accepted today, as a sentence for a page,
 * or null when they can. It reads the agreement and the status as the save's check does, so a
 * page never warns about a partner the save accepts, or stays quiet about one it refuses. */
export function acceptanceShortfall(
  partner: Pick<Partner, "agreement_signed_date" | "status">,
  today = bangkokToday(),
): string | null {
  const day = text(partner.agreement_signed_date);
  switch (agreementState(partner, today)) {
    case "missing":
      return "The partner agreement is not signed yet";
    case "invalid":
      return `The agreement date, ${day}, is not a real date, so the agreement does not count as signed`;
    case "future":
      return `The agreement date, ${day}, is after today, so the agreement does not count as signed yet`;
  }
  return stageOf(partner.status) === "active" ? null : `The partner is ${text(partner.status) || "not active"}`;
}

/**
 * The records a registration names, for the save to check they exist, and the day to judge
 * dates against. Each list is optional: a caller that has not read one skips that check rather
 * than refusing every save.
 */
export type RegistrationContext = {
  properties?: Pick<PoolProperty, "property_id">[];
  owners?: Pick<OwnerLead, "lead_id">[];
  clients?: { client_id: string }[];
  today?: string;
};

/** The context a save checks `row` against, reading only the lists its references need. */
export async function readRegistrationContext(row: Registration): Promise<RegistrationContext> {
  const [properties, owners, clients] = await Promise.all([
    text(row.property_id) ? readProperties() : undefined,
    text(row.owner_lead_id) ? readOwnerLeads() : undefined,
    text(row.client_id) ? readClients() : undefined,
  ]);
  return { properties, owners, clients };
}

/** Why this registration may not be saved as it stands, or null. `row` is the registration
 * as it would be after the save; `before` is the registration as it stands now, undefined for
 * a new one; `others` is every other registration in the file. */
export function registrationProblem(
  row: Registration,
  before: Registration | undefined,
  others: Registration[],
  partners: Partner[],
  context: RegistrationContext = {},
): string | null {
  const today = context.today ?? bangkokToday();
  const partnerId = text(row.partner_id);
  if (!partnerId) return "A registration names the partner who made it, their PT-number. Add it first.";
  const partner = partners.find((item) => text(item.partner_id) === partnerId);
  if (!partner) return `There is no partner ${partnerId}. Add the partner first.`;

  // A reference this save sets has to name a record that exists, or the registration points
  // at nothing and the pre-check and the commission are worked out against a typo. Only what
  // the save changes is checked, so a reference that was already wrong does not block a save
  // that corrects something else.
  const changed = (key: "property_id" | "owner_lead_id" | "client_id") =>
    text(row[key]) !== "" && text(row[key]) !== text(before?.[key]);
  if (context.properties && changed("property_id")) {
    const id = text(row.property_id);
    if (!context.properties.some((item) => item.property_id === id)) {
      return `There is no pool property ${id}. Check the P-number, or leave it blank if the property is not in the pool.`;
    }
  }
  if (context.owners && changed("owner_lead_id")) {
    const id = text(row.owner_lead_id);
    if (!context.owners.some((item) => item.lead_id === id)) {
      return `There is no owner lead ${id}. Check the L-number, or leave it blank if the owner is not a lead.`;
    }
  }
  if (context.clients && changed("client_id")) {
    const id = text(row.client_id);
    if (!context.clients.some((item) => item.client_id === id)) {
      return `There is no client ${id}. Add the client record first, then name it here.`;
    }
  }

  // The partner agreement has to be signed, on a real day no later than today, and the partner
  // active, when a registration is accepted, and one that goes straight to signed is accepted
  // in the same step. Checked again when an accepted registration is moved to another partner,
  // because the move hands the property to someone the check never saw. One accepted earlier
  // that stays with its partner stays editable whatever has happened to the partner since.
  const moved = before !== undefined && text(before.partner_id) !== partnerId;
  if (accepted(row) && (!accepted(before) || moved)) {
    const day = text(partner.agreement_signed_date);
    const agreement = agreementState(partner, today);
    if (agreement === "missing") {
      return `${partnerId} has not signed the partner agreement, and no registration is accepted before it is.`;
    }
    if (agreement === "invalid") {
      return `${partnerId}'s agreement date, ${day}, is not a real date, so the agreement does not count as signed. Correct it on the partner first.`;
    }
    if (agreement === "future") {
      return `${partnerId}'s agreement date, ${day}, is after today, so the agreement does not count as signed yet, and no registration is accepted before it is.`;
    }
    if (stageOf(partner.status) !== "active") {
      return `${partnerId} is ${text(partner.status) || "not active"}, so no registration of theirs is accepted. Make the partner active first if they are working with us again.`;
    }
  }

  // The owner signs within 90 days of registration or the registration lapses, and the
  // commission runs from the day they sign, so a signed registration carries both, as real
  // days, in that order, and the signature already made.
  if (registrationStatus(row) === "signed") {
    const registered = text(row.registered_date);
    const signed = text(row.signed_date);
    if (!isRealDay(registered)) {
      return "A signed registration needs the day it was registered, as YYYY-MM-DD: the 90 days to sign run from it.";
    }
    if (!isRealDay(signed)) {
      return "A signed registration needs the day the owner signed, as YYYY-MM-DD: the commission runs from it.";
    }
    if (signed < registered) {
      return `The owner signed on ${signed}, before the registration on ${registered}. Correct whichever of the two dates is wrong.`;
    }
    if (signed > today) {
      return `The owner's signing day, ${signed}, is after today. Mark it signed once they have signed.`;
    }
    if (!text(row.client_id)) {
      return "A signed registration names the client record the owner became, its C-####.";
    }
    const last = signBy(row);
    if (last && signed > last) {
      return `The owner signed on ${signed}, after ${last}, the last day of the 90 from registration. The registration has lapsed, and that property earns no commission.`;
    }
  }

  const property = text(row.property_id);
  if (property && holds(row)) {
    const holder = others.find((item) => text(item.property_id) === property && holds(item));
    if (holder) {
      return `${property} is already registered by ${holder.partner_id} in ${holder.registration_id}, ${registrationStatus(holder)}. One partner per property.`;
    }
  }
  return null;
}

/**
 * The two dates worked out from the record use only a day the calendar has. A cell typed by
 * hand can hold 2026-13-01, and worked out from that the date arithmetic threw and took
 * /admin/registrations, the registration's page and the partner's page down with it, until
 * the cell was fixed by hand. A date that is not a real day gives no answer, and the page says
 * so with `unusableDate`.
 */

/** The last day the owner can sign: 90 days from registration. */
export function signBy(row: Registration): string | null {
  const day = text(row.registered_date);
  return isRealDay(day) ? addDaysIso(day, 90) : null;
}

/** Whether the owner has signed: the registration is signed, or its commission has ended. */
export function ownerSigned(row: Pick<Registration, "status">): boolean {
  return ["signed", "ended"].includes(registrationStatus(row));
}

/** The day commission stops: twelve months from signature, on its anniversary, held to the
 * month's last day, so a signature on 29 February ends on 28 February. Only a registration the
 * owner has signed has one: a signing day typed on one still pending or accepted is a plan, and
 * one rejected or lapsed earns nothing. */
export function commissionEnds(row: Registration): string | null {
  if (!ownerSigned(row)) return null;
  const day = text(row.signed_date);
  return isRealDay(day) ? addMonthsIso(day, 12) : null;
}

/** What a page prints where a stored date cannot be used: "no date" for a blank cell, and the
 * value itself, said to be no date, for anything else. */
export function unusableDate(value: string | undefined): string {
  const day = text(value);
  return day ? `${day}, not a valid date` : "no date";
}

/** Words that say nothing about which property or person this is: every pool row and lead
 * is full of them. The Thai ones are the same words as Thai speakers write them: the titles
 * before a name, and the parts of an address. */
const COMMON = new Set(
  (
    "the and for with near opposite behind owner owners agent agents manager host co-host cohost " +
    "confirm unknown name real known yet per post posted says page group facebook airbnb line " +
    "chiang mai mueang amphoe tambon road soi moo village house home villa pool condo townhouse " +
    "apartment residence resort building floor bed beds bedroom bedrooms thailand khun mrs miss " +
    "คุณ นาย นาง นางสาว " +
    "บ้าน หมู่บ้าน หมู่ ซอย " +
    "ถนน ตำบล อำเภอ จังหวัด " +
    "เมือง เชียงใหม่"
  )
    .normalize("NFKC")
    .split(" "),
);

/** The titles a Thai name is often written with and no space after it, longest first so that
 * the title for Miss is not read as the one for Mrs. */
const THAI_TITLES = ["นางสาว", "คุณ", "นาย", "นาง"].map((title) => title.normalize("NFKC"));

/**
 * Every word and number in a text, in lower case. A word runs over letters, numbers and the
 * marks that sit on letters: Thai writes most vowels and every tone mark as such a mark, and a
 * split at each one cut a Thai name into pieces too short to compare. NFKC folds the two ways
 * a Thai keyboard can type the same vowel into one, and a title written onto a Thai name is
 * taken off it.
 */
function tokens(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => {
      const title = THAI_TITLES.find((item) => word.startsWith(item) && word.length > item.length + 1);
      return title ? word.slice(title.length) : word;
    });
}

const isNumber = (word: string) => /^\p{N}+$/u.test(word);

function words(text: string): string[] {
  return tokens(text).filter((word) => word.length >= 3 && !COMMON.has(word) && !isNumber(word));
}

/** How many distinctive words two texts share. Loose on purpose: the pre-check is a person's
 * judgement, and a match shown that is not one costs a glance, while a match missed costs a
 * commission paid on a property we already knew. */
function shared(a: string, b: string): number {
  const left = new Set(words(a));
  return new Set(words(b).filter((word) => left.has(word))).size;
}

/**
 * Whether two addresses are the same one. The same text, give or take case and punctuation, is
 * one address however few distinctive words it has: an address of a house number, a soi and
 * Chiang Mai has none at all, and two copies of it shared nothing to count. Otherwise the house
 * numbers and distinctive words have to agree, at least two of them, so that "Chiang Mai,
 * Thailand" on the end of one copy does not hide the match.
 */
function sameAddress(a: string, b: string): boolean {
  const left = tokens(a);
  if (left.length > 0 && left.join(" ") === tokens(b).join(" ")) return true;
  const key = (text: string) =>
    new Set(tokens(text).filter((word) => isNumber(word) || (word.length >= 3 && !COMMON.has(word))));
  const one = key(a);
  const two = key(b);
  return one.size >= 2 && one.size === two.size && [...one].every((word) => two.has(word));
}

export type PrecheckMatch = { kind: "property" | "owner" | "registration"; id: string; label: string };

/** What already in our records might be this property, for the person doing the pre-check. */
export function precheckMatches(
  row: Registration,
  pool: PoolProperty[],
  owners: OwnerLead[],
  others: Registration[],
): PrecheckMatch[] {
  const matches: PrecheckMatch[] = [];
  const property = text(row.property_id);
  const ownerLead = text(row.owner_lead_id);
  const address = row.property_address ?? "";
  // A pool house's owner is named on its owner lead, never on the pool row itself.
  const ownerNames = new Map(owners.map((lead) => [lead.lead_id, lead.name]));
  for (const item of pool) {
    const place = [item.name, item.area].join(" ");
    if (
      (property && text(item.property_id) === property) ||
      sameAddress(address, place) ||
      shared(address, place) >= 2 ||
      shared(row.owner_name, ownerNames.get(item.owner_lead_id) ?? "") >= 1
    ) {
      // The supplying partner goes first, as a registration match's label writes it: a house
      // whose pool row names the partner registering it is a different case from one that
      // names nobody or names somebody else, and the pre-check cannot see that unless it is
      // shown. A blank partner leaves the label as the house alone rather than a stray comma.
      matches.push({
        kind: "property",
        id: item.property_id,
        label: [text(item.partner_id), text(item.name), text(item.area)].filter(Boolean).join(", "),
      });
    }
  }
  for (const lead of owners) {
    if ((ownerLead && text(lead.lead_id) === ownerLead) || shared(row.owner_name, lead.name) >= 1) {
      matches.push({ kind: "owner", id: lead.lead_id, label: `${lead.name}, ${lead.area}` });
    }
  }
  for (const other of others) {
    if (
      (property && text(other.property_id) === property) ||
      sameAddress(address, other.property_address ?? "") ||
      shared(address, other.property_address ?? "") >= 2
    ) {
      matches.push({
        kind: "registration",
        id: other.registration_id,
        label: `${other.partner_id}, ${other.property_address}, ${registrationStatus(other)}`,
      });
    }
  }
  return matches;
}
