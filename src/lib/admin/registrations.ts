import { HOLDING_STATUSES, type OwnerLead, type Partner, type PoolProperty, type Registration } from "./types";

/**
 * The Partner Referral Programme's rules that a saved registration can break, and what the
 * pre-check should look at. The rules are service-model.md's, "Partner referral programme",
 * and the CRM README's "Partners and referral registrations".
 */

const HOLDING = new Set<string>(HOLDING_STATUSES);

/** Why this registration may not be saved as it stands, or null. `row` is the registration
 * as it would be after the save; `others` is every other registration in the file. */
export function registrationProblem(
  row: Registration,
  others: Registration[],
  partners: Partner[],
): string | null {
  const partner = partners.find((item) => item.partner_id === row.partner_id);
  if (!partner) return `There is no partner ${row.partner_id}. Add the partner first.`;

  if (row.status === "accepted" || row.status === "signed") {
    if (partner.status !== "active" || !partner.agreement_signed_date.trim()) {
      return `${partner.partner_id} has not signed the partner agreement, and no registration is accepted before it is.`;
    }
  }

  const property = row.property_id.trim();
  if (property && HOLDING.has(row.status)) {
    const holder = others.find(
      (item) => item.property_id.trim() === property && HOLDING.has(item.status),
    );
    if (holder) {
      return `${property} is already registered by ${holder.partner_id} in ${holder.registration_id}, ${holder.status}. One partner per property.`;
    }
  }
  return null;
}

/** ISO day plus a number of days or months, for the two dates worked out from the record. */
function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(iso: string, months: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The last day the owner can sign: 90 days from registration. */
export function signBy(row: Registration): string | null {
  return ISO.test(row.registered_date) ? addDays(row.registered_date, 90) : null;
}

/** The last day of commission: 12 months from signature. */
export function commissionEnds(row: Registration): string | null {
  return ISO.test(row.signed_date) ? addMonths(row.signed_date, 12) : null;
}

/** Words that say nothing about which property or person this is: every pool row and lead
 * is full of them. */
const COMMON = new Set(
  (
    "the and for with near opposite behind owner owners agent agents manager host co-host cohost " +
    "confirm unknown name real known yet per post posted says page group facebook airbnb line " +
    "chiang mai mueang amphoe tambon road soi moo village house home villa pool condo townhouse " +
    "apartment residence resort building floor bed beds bedroom bedrooms thailand khun k."
  ).split(" "),
);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !COMMON.has(word) && !/^\d+$/.test(word));
}

/** How many distinctive words two texts share. Loose on purpose: the pre-check is a person's
 * judgement, and a match shown that is not one costs a glance, while a match missed costs a
 * commission paid on a property we already knew. */
function shared(a: string, b: string): number {
  const left = new Set(words(a));
  return new Set(words(b).filter((word) => left.has(word))).size;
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
  for (const item of pool) {
    const place = [item.name, item.area].join(" ");
    if (
      (row.property_id && item.property_id === row.property_id) ||
      shared(row.property_address, place) >= 2 ||
      shared(row.owner_name, item.run_by ?? "") >= 1
    ) {
      matches.push({ kind: "property", id: item.property_id, label: `${item.name}, ${item.area}` });
    }
  }
  for (const lead of owners) {
    if ((row.owner_lead_id && lead.lead_id === row.owner_lead_id) || shared(row.owner_name, lead.name) >= 1) {
      matches.push({ kind: "owner", id: lead.lead_id, label: `${lead.name}, ${lead.area}` });
    }
  }
  for (const other of others) {
    if (
      (row.property_id && other.property_id === row.property_id) ||
      shared(row.property_address, other.property_address) >= 2
    ) {
      matches.push({
        kind: "registration",
        id: other.registration_id,
        label: `${other.partner_id}, ${other.property_address}, ${other.status}`,
      });
    }
  }
  return matches;
}
