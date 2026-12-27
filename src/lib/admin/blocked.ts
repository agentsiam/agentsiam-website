/**
 * The blocked operators, and the check that refuses one.
 *
 * AgentSiam goes to owners directly and never sources through another management company's
 * channels. The list lives in the document store, at
 * as-salesmarketing/01-crm/blocked-operators.json in agentsiam-consulting, which is the
 * source of truth; the CRM README points at it rather than restating it. This module only
 * reads that shape and decides whether a candidate matches it.
 *
 * What the check cannot do is as important as what it can. A blocked operator that co-hosts
 * on an owner's own Airbnb account produces a listing that reads as the owner's, and no
 * amount of string matching catches that. Those outlets carry `matchable: false` and the
 * screen says so instead of implying the check is complete.
 */

import type { PoolProperty } from "./types";

export type BlockedOutlet = {
  kind: string;
  value: string;
  channel?: string;
  known_as?: string;
  /** Absent means the identification is settled. False means it is believed but not
   * established, and the outlet is still refused. */
  confirmed?: boolean;
  /** False means no automatic check can catch it. */
  matchable?: boolean;
  note?: string;
};

export type BlockedOperator = {
  operator: string;
  blocked_since: string;
  outlets: BlockedOutlet[];
};

export type BlockedList = {
  about?: string;
  outlet_kinds?: Record<string, string>;
  fields?: Record<string, string>;
  operators: BlockedOperator[];
};

export type BlockedMatch = {
  operator: string;
  outlet: BlockedOutlet;
  /** Which field of the candidate matched, in words a person reads. */
  field: string;
  /** What that field held. */
  value: string;
};

export const OUTLET_KINDS = ["domain", "link", "phone", "handle", "name"] as const;

/** Letters and digits only, of any script, lowercased and in one Unicode form. Everything
 * else is punctuation someone typed one of several ways: @poolvilla-cnx, poolvilla cnx and
 * Poolvilla-CNX are one handle. Thai keeps its vowel and tone marks, which are part of the
 * word: reduced to a to z, a Thai name was empty and an outlet written in Thai could never
 * match anything. */
function letters(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

/** How long a `letters` key is, for the four-character floor. Vowel and tone marks do not
 * count, so a Thai word is measured by its letters, as a Latin one is: บ้าน, "house", is three
 * and would otherwise pass as four and match half the pool. */
function keyLength(key: string): number {
  return key.replace(/\p{M}/gu, "").length;
}

/** Digits only. */
function digits(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/** The shortest number this will match on, and how much of a blocked number is compared. */
const PHONE_DIGITS = 8;

/**
 * The key a blocked phone number is matched on: its last eight digits. Numbers are written
 * with and without the country code and with and without the leading 0, so the end of the
 * number is what identifies it: a Bangkok or Chiang Mai landline is eight digits after that
 * 0 and a mobile nine, and both end in the same eight however they are written. Null when
 * there are too few digits to identify anything.
 */
function phoneKey(value: string): string | null {
  const all = digits(value);
  return all.length >= PHONE_DIGITS ? all.slice(-PHONE_DIGITS) : null;
}

/**
 * The runs of a text that could be phone numbers, each as its digits: digits with the
 * spaces, dots, dashes, brackets and plus signs people write between them, split at anything
 * else. Comparing the whole text's digits missed a blocked number with more digits after
 * it, "081 234 5678, LINE: villa2024", because the 2024 became part of the number.
 */
function digitRuns(value: string): string[] {
  return (value.match(/[+\d][\d\s().+-]*/g) ?? []).map(digits).filter(Boolean);
}

/** The web addresses written inside a sentence, such as a pool row's source. */
function linksIn(text: string): string[] {
  return text.match(/(?:https?:\/\/|www\.)[^\s,;"'<>()]+/gi) ?? [];
}

function host(link: string): string | null {
  const trimmed = link.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function flatLink(link: string): string {
  return link
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

export type CandidateFacts = {
  propertyName: string;
  /** Source link, map link, photo links: anywhere a blocked outlet's address can hide. */
  links: string[];
  /** The owner or manager contact handle, and anything else handle-shaped. */
  handles: string[];
};

/**
 * The first outlet the candidate matches, or null.
 *
 * First rather than all, because one match is already a refusal and the person needs to
 * know which outlet caught it rather than a list. Unconfirmed outlets refuse exactly like
 * confirmed ones; the refusal says which it was.
 */
export function findBlocked(list: BlockedList, facts: CandidateFacts): BlockedMatch | null {
  const links = facts.links.map((link) => link.trim()).filter(Boolean);
  const handles = facts.handles.map((handle) => handle.trim()).filter(Boolean);
  const name = facts.propertyName.trim();

  for (const operator of list.operators ?? []) {
    for (const outlet of operator.outlets ?? []) {
      if (outlet.matchable === false) continue;
      const found = matchOutlet(outlet, { name, links, handles });
      if (found) return { operator: operator.operator, outlet, ...found };
    }
  }
  return null;
}

function matchOutlet(
  outlet: BlockedOutlet,
  candidate: { name: string; links: string[]; handles: string[] },
): { field: string; value: string } | null {
  const target = outlet.value.trim();
  if (!target) return null;

  if (outlet.kind === "domain") {
    const wanted = host(target);
    if (!wanted) return null;
    for (const link of candidate.links) {
      const found = host(link);
      if (found && (found === wanted || found.endsWith(`.${wanted}`))) {
        return { field: "a link", value: link };
      }
    }
    return null;
  }

  if (outlet.kind === "link") {
    const wanted = flatLink(target);
    if (wanted.length < 4) return null;
    for (const link of candidate.links) {
      if (flatLink(link).includes(wanted)) return { field: "a link", value: link };
    }
    for (const handle of candidate.handles) {
      if (flatLink(handle).includes(wanted)) return { field: "the contact", value: handle };
    }
    return null;
  }

  if (outlet.kind === "phone") {
    const wanted = phoneKey(target);
    if (!wanted) return null;
    for (const handle of candidate.handles) {
      if (digitRuns(handle).some((run) => run.includes(wanted))) {
        return { field: "the contact", value: handle };
      }
    }
    for (const link of candidate.links) {
      if (digitRuns(link).some((run) => run.includes(wanted))) return { field: "a link", value: link };
    }
    return null;
  }

  if (outlet.kind === "handle") {
    const wanted = letters(target);
    // A two-letter handle would match half the world. Four is the shortest that identifies.
    if (keyLength(wanted) < 4) return null;
    for (const handle of candidate.handles) {
      if (letters(handle).includes(wanted)) return { field: "the contact", value: handle };
    }
    for (const link of candidate.links) {
      if (letters(link).includes(wanted)) return { field: "a link", value: link };
    }
    if (letters(candidate.name).includes(wanted)) {
      return { field: "the property name", value: candidate.name };
    }
    return null;
  }

  if (outlet.kind === "name") {
    const wanted = letters(target);
    if (keyLength(wanted) < 4) return null;
    if (letters(candidate.name).includes(wanted)) {
      return { field: "the property name", value: candidate.name };
    }
    for (const handle of candidate.handles) {
      if (letters(handle).includes(wanted)) return { field: "the contact", value: handle };
    }
    return null;
  }

  return null;
}

/** The sentence a refusal shows. Written here so the screen and the API cannot word it two
 * different ways. */
export function refusalReason(match: BlockedMatch): string {
  const outlet = match.outlet.known_as
    ? `${match.outlet.value} (${match.outlet.known_as})`
    : match.outlet.value;
  const channel = match.outlet.channel ? `${match.outlet.channel} ` : "";
  const unconfirmed =
    match.outlet.confirmed === false
      ? " That identification is not established yet, and the outlet is blocked until it is."
      : "";
  const field = match.field.charAt(0).toUpperCase() + match.field.slice(1);
  return (
    `Refused. ${field} is ${match.value}, which matches the blocked ${channel}outlet ` +
    `${outlet}, belonging to ${match.operator}. AgentSiam goes to owners directly and never ` +
    `sources through another management company's channels.${unconfirmed}`
  );
}

/** Outlets no check can catch, for the screen to show as a standing warning. */
export function unmatchableOutlets(list: BlockedList): Array<{ operator: string; outlet: BlockedOutlet }> {
  const found: Array<{ operator: string; outlet: BlockedOutlet }> = [];
  for (const operator of list.operators ?? []) {
    for (const outlet of operator.outlets ?? []) {
      if (outlet.matchable === false) found.push({ operator: operator.operator, outlet });
    }
  }
  return found;
}

export function candidateFacts(candidate: {
  property_name: string;
  source_link: string;
  map_link: string;
  photo_links: string[];
  contact_handle: string;
}): CandidateFacts {
  return {
    propertyName: candidate.property_name,
    links: [candidate.source_link, candidate.map_link, ...candidate.photo_links],
    handles: [candidate.contact_handle],
  };
}

type PoolRowFacts = Pick<
  PoolProperty,
  "property_id" | "name" | "source" | "map_link" | "contact_handle" | "line_id"
>;

/**
 * Everywhere on a pool row a blocked outlet can hide: the name, the source, the links
 * written inside the source, the map link, the contact and the LINE ID. Wider than the
 * candidate made from the row, on purpose: a pool row's source is usually a sentence with
 * the link inside it, which that candidate drops, and its LINE ID has no field on a
 * candidate at all.
 */
export function poolFacts(row: PoolRowFacts): CandidateFacts {
  const source = row.source ?? "";
  return {
    propertyName: row.name ?? "",
    links: [...linksIn(source), source, row.map_link ?? ""],
    handles: [row.contact_handle ?? "", row.line_id ?? ""],
  };
}

/**
 * The first outlet a pool row matches, worded as the pool row's, or null.
 *
 * One check for every way a pool house reaches a lead: Add from pool, a candidate typed by
 * name that the save links to the row, and the houses that fit on the lead's page. `personHandles`
 * is every handle of everyone linked to the row, from `linkedHandles` in property-person.ts. A candidate
 * typed with no contact used to pass while Add from pool refused the same house, because
 * only the candidate's own fields were checked.
 */
export function findBlockedPoolRow(
  list: BlockedList,
  row: PoolRowFacts,
  personHandles: string[],
): BlockedMatch | null {
  const match = findBlocked(list, poolFacts(row));
  if (match) return { ...match, field: `${match.field} on pool row ${row.property_id}` };
  // The house's contact details live on its owner lead, partner or Contact, so those are where
  // a blocked operator's handle now sits. The row's own cells above are still read until the
  // last of them is blank.
  const personal = findBlocked(list, { propertyName: "", links: [], handles: personHandles });
  return personal
    ? { ...personal, field: `the contact of the person linked to pool row ${row.property_id}` }
    : null;
}

/**
 * Why an outlet could never match anything, or null when it can. Asked before an outlet is
 * added, because one the check can never catch sits on the list looking like protection: a
 * phone number with too few digits, a name or handle with fewer than four letters once the
 * punctuation is gone, a domain that is not one.
 */
export function outletProblem(kind: string, value: string): string | null {
  const target = value.trim();
  if (kind === "domain") {
    const name = host(target);
    return name && name.includes(".")
      ? null
      : "That is not a domain. Write it as example.com, with no spaces.";
  }
  if (kind === "link") {
    return flatLink(target).length >= 4 ? null : "That link is too short to identify anything.";
  }
  if (kind === "phone") {
    return phoneKey(target)
      ? null
      : `A phone number needs at least ${PHONE_DIGITS} digits, or it would match other numbers.`;
  }
  if (kind === "handle" || kind === "name") {
    return keyLength(letters(target)) >= 4
      ? null
      : "That needs at least four letters or digits once punctuation is left out, or it would match half the world.";
  }
  return null;
}
