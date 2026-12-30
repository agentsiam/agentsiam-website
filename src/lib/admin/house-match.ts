/**
 * Which pool houses fit one guest lead, best first, for the lead's page and for agents.
 *
 * The rule is written in one place, the CRM README in agentsiam-consulting, "Choosing houses for a
 * guest lead" (Paul, 27/12/2026). This file is that rule as code: change it there first.
 *
 * A house first has to pass every limit: no booked night, not closed, the minimum stay, the beds,
 * the bedrooms, the price and no must-have known to be missing. One that fails is listed with the
 * reasons and never suggested. What passes is ordered by points out of 100, plus up to CHANCE.told
 * for how likely it is to be free, so an owner who may well say yes is asked first. What nobody has recorded
 * gets half its points and is named, so a blank never reads as a yes or a no. Only the first few
 * owners are asked at once, `ask_now`; the rest wait in line until one says no or does not answer.
 *
 * It suggests; a person decides. Nothing here writes to a shortlist or asks an owner. Pure.
 */

import { AREAS, distanceKm, type Area } from "@/lib/areas";
import { BUDGET_UNITS, CURRENCIES } from "@/lib/stay-request";
import { budgetAsWritten } from "@/lib/stay-request-record";
import { FREE_CURRENT_DAYS, verdictFor, type AvailabilityEntry, type AvailabilityVerdict } from "./availability";
import { addDaysIso, daysBetween } from "./dates";
import { guestLimit } from "./guest-limit";
import type { Requirement } from "./owner-delivery";
import { isClosedHouse } from "./pool-state";
import { splitList } from "./property-features";
import { allInPrice } from "./public-facts";
import type { Candidate, Inquiry, Lead, PoolProperty } from "./types";

/** The most a house may cost the guest, as a share of their budget. */
export const PRICE_LIMIT = 1.15;
/** The most bedrooms over what the guest needs. */
export const EXTRA_BEDROOMS = 1;
/** Points out of 100. */
export const POINTS = { bedrooms: 30, price: 30, mustHaves: 25, area: 15 } as const;

/** Added to the points for the order only. told: the owner said these nights were free, too long ago
 * to count as confirmed. likely: free on the listing, or after a booking ends. */
export const CHANCE = { told: 10, likely: 5 } as const;
/** A house booked at check-in is still named when it is free at most this many days later. */
export const MOVE_DAYS = 7;

/** The most owners asked and not yet answered at once, for one guest. */
export const ASK_AT_ONCE = 5;
/** The most owners asked in all, for one guest. */
export const ASK_AT_MOST = 10;
/** With this many houses confirmed free at a known price, nobody else is asked. */
export const ENOUGH_CONFIRMED = 2;
/** Days an ask holds its place. `asked_on` is a day with no hour, so the next house is asked from
 * the day after. */
const ASK_WAITS_DAYS = 1;

/** Area centres at most this far apart, crow-flies, count as neighbours. */
const NEIGHBOUR_KM = 5;
/** A month, for turning a stay into months and a monthly rate into a stay. */
const DAYS_PER_MONTH = 30;
/** From this many nights a monthly rate applies, the same line long-stay-rate-policy.md draws. */
const MONTHLY_FROM_NIGHTS = 28;

function firstNumber(value: string): number | null {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : null;
}

/**
 * An amount of baht as people type it into a cell: "16000", "16,000", "16 000", "16,000.50",
 * "฿16,000", "THB 16,000", "16,000 THB", "16000 baht", "16000 บาท", "16k" or "16.5k". Null
 * for anything else, a range, a rate per night or month, or a sentence, because a price
 * guessed from those ranks a house as firmly as a real one would. Before this, "16,000" read
 * as no rate at all, and a house that fitted dropped out of the five.
 */
export function bahtAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const match = value
    .trim()
    .match(
      /^(?:฿|thb)?\s*(\d{1,3}(?:,\d{3})+|\d{1,3}(?:\s\d{3})+|\d+)(\.\d{1,2})?\s*(k)?\s*(?:฿|thb|baht|บาท)?$/i,
    );
  if (!match) return null;
  const amount = Number(`${match[1].replace(/[,\s]/g, "")}${match[2] ?? ""}`) * (match[3] ? 1000 : 1);
  return Number.isFinite(amount) ? amount : null;
}

function nightsOf(requirement: Requirement): number | null {
  const nights = firstNumber(requirement.nights);
  return nights !== null && nights > 0 ? nights : null;
}

/** What the renter said they would pay, before it is turned into a total for the stay. */
export type BudgetAsked = {
  amount: number | null;
  unit: string;
  currency: string;
  /** The guest was asked and will not say. The row holds "not given". */
  withheld?: boolean;
};

/** "25,000 THB per month", the way the form writes the row's budget, or that without the
 * currency or the unit, with the form's own currencies and units; null for anything else. */
const BUDGET_IN_ROW = new RegExp(
  `^(.+?)(?:\\s+(${CURRENCIES.join("|")}))?(?:\\s+(${BUDGET_UNITS.join("|")}))?$`,
  "i",
);

/**
 * The renter's budget for the ranking. A lead entered by hand has only its row: an amount written
 * with its unit, "30,000 THB per month", is used, and anything else is the first number with no
 * unit, so it is compared by hand. A form lead's budget
 * comes from the enquiry record unless the row now states a different one: the row is where
 * a person corrects it, and the enquiry record cannot be edited in the admin. A row giving the
 * same amount in more words, "up to 30,000 THB per month, slightly flexible", is the same
 * budget, and one giving a different amount in words of its own is compared by hand.
 */
export function budgetAsked(lead: Lead, inquiry: Inquiry | null): BudgetAsked {
  const rowText = (typeof lead.budget_thb === "string" ? lead.budget_thb : "").trim();
  if (/^not given$/i.test(rowText)) return { amount: null, unit: "", currency: "THB", withheld: true };
  const firstAmount = Number(rowText.match(/\d[\d,]*/)?.[0]?.replace(/,/g, "")) || null;
  const byHand: BudgetAsked = { amount: firstAmount, unit: "", currency: "THB" };
  const match = rowText.match(BUDGET_IN_ROW);
  const amount = match ? bahtAmount(match[1]) : null;
  const stated: BudgetAsked | null =
    match && amount !== null
      ? {
          amount,
          // The column is budget_thb: a row that names no currency is in baht.
          currency: match[2]?.toUpperCase() ?? "THB",
          unit: match[3]?.toLowerCase() ?? "",
        }
      : null;
  if (!inquiry) return stated ?? byHand;

  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const fromForm: BudgetAsked = {
    amount: bahtAmount(inquiry.budget_amount),
    unit: text(inquiry.budget_unit),
    currency: text(inquiry.budget_currency),
  };
  // budgetAsWritten calls a number method on the amount, which a hand-edited record may
  // not hold.
  const written =
    typeof inquiry.budget_amount === "number" || inquiry.budget_amount === null
      ? budgetAsWritten(inquiry)
      : null;
  if (!rowText || rowText === written) return fromForm;

  if (stated) {
    const same =
      stated.amount === fromForm.amount &&
      stated.currency === (fromForm.currency || "THB") &&
      (stated.unit === "" || stated.unit === fromForm.unit);
    return same ? fromForm : stated;
  }
  return firstAmount !== null && firstAmount === fromForm.amount ? fromForm : byHand;
}

/** The renter's budget as a total for the stay in baht, or null with the reason. */
export type Budget = { total: number | null; reason: string };

const NO_BUDGET = "no budget recorded";
const WITHHELD = "the guest will not give a budget, so send the price of each house";

export function budgetOf(
  amount: number | null,
  unit: string,
  currency: string,
  nights: number | null,
): Budget {
  if (amount === null || !(amount > 0)) return { total: null, reason: NO_BUDGET };
  // No exchange rate is held anywhere the admin can read, and a remembered one is a guess.
  if (currency && currency !== "THB") {
    return { total: null, reason: `budget is in ${currency}; compare by hand` };
  }
  if (!unit) {
    return { total: null, reason: "budget has no unit (night, month or whole stay); compare by hand" };
  }
  if (unit === "whole stay") return { total: amount, reason: "" };
  if (nights === null) return { total: null, reason: "no number of nights to price" };
  if (unit === "per night") return { total: amount * nights, reason: "" };
  if (unit === "per month") return { total: (amount * nights) / DAYS_PER_MONTH, reason: "" };
  return { total: null, reason: "budget unit not recognised" };
}

/* ---------------------------------------------------------------------------------------
 * What the guest needs.
 * ------------------------------------------------------------------------------------- */

export type Need = {
  checkIn: string;
  checkOut: string;
  nights: number | null;
  guests: number | null;
  /** Fewest and most bedrooms; `most` is null when they asked for "5+". Null when neither bedrooms
   * nor guests are known, and then no house is matched: every size would fit. */
  bedrooms: { fewest: number; most: number | null } | null;
  /** Where the bedroom count came from, in words. */
  bedroomsFrom: string;
  budget: Budget;
  areas: Area[] | "any" | "not recognised";
  mustHaves: string[];
  /** What a reader has to know before trusting the list. */
  notes: string[];
};

export function needOf(requirement: Requirement, budget: BudgetAsked, inquiry: Inquiry | null): Need {
  const notes: string[] = [];
  let { checkIn, checkOut } = requirement;
  if (!checkIn || !checkOut) {
    // A lead entered by hand has its dates in words on the row.
    const typed: string[] = requirement.datesAsTyped.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
    const length = typed.length === 2 ? daysBetween(typed[0], typed[1]) : null;
    if (length !== null && length > 0) {
      checkIn = typed[0];
      checkOut = typed[1];
      notes.push(`Dates read from the lead's row, "${requirement.datesAsTyped}".`);
    } else {
      checkIn = "";
      checkOut = "";
      notes.push("No exact dates, so no house could be checked for booked nights.");
    }
  }
  const nights =
    checkIn && checkOut ? daysBetween(checkIn, checkOut) : nightsOf(requirement);

  const { adults, children } = requirement;
  const guests: number | null = adults !== null ? adults + children : firstNumber(requirement.guestsAsTyped);
  const forParty =
    adults !== null
      ? Math.ceil(adults / 2) + Math.ceil(children / 2)
      : guests !== null
        ? Math.ceil(guests / 2)
        : null;
  const asked = firstNumber(requirement.bedroomsMinimum);
  // The form on a house's page starts at that house's own number, so it says nothing about the guest.
  const fromHousePage = Boolean(inquiry?.property_ref);
  const useParty = forParty !== null && forParty > 0 && (asked === null || fromHousePage);
  const fewest = useParty ? forParty : asked;
  const open = !useParty && requirement.bedroomsMinimum.includes("+");
  if (fewest === null) notes.push("No houses are matched until the number of guests or bedrooms is known. Ask the guest.");

  const total: Budget = budget.withheld
    ? { total: null, reason: WITHHELD }
    : budgetOf(budget.amount, budget.unit, budget.currency, nights);
  if (total.total === null) notes.push(`Price not checked: ${total.reason}.`);

  const wanted = requirement.area.trim().toLowerCase();
  const named = AREAS.filter((area) => wanted.includes(area.name.toLowerCase()) || wanted === area.slug);
  const areas =
    !wanted || /^(any|not stated)\b/.test(wanted) || (wanted.startsWith("open") && named.length === 0)
      ? "any"
      : named.length > 0
        ? named
        : "not recognised";
  if (areas === "not recognised") notes.push(`"${requirement.area}" is not on our area list, so area was not checked.`);

  const pets = requirement.pets.trim().toLowerCase();
  if (!requirement.fromForm) notes.push("Entered by hand: must-haves are in words on the lead, read them yourself.");
  return {
    checkIn,
    checkOut,
    nights,
    guests,
    bedrooms: fewest === null ? null : { fewest, most: open ? null : fewest + EXTRA_BEDROOMS },
    bedroomsFrom: fewest === null ? "" : useParty ? "from the number of guests" : "as asked",
    budget: total,
    areas,
    mustHaves: [...requirement.mustHaves, ...(pets && pets !== "none" ? ["pets allowed"] : [])],
    notes,
  };
}

/* ---------------------------------------------------------------------------------------
 * One house against it.
 * ------------------------------------------------------------------------------------- */

/** What one part of the match gives: its points, why the house is out, and what is not known. */
type Part = { points: number; out?: string; ask?: string[] };

const share = (points: number, of: number) => points * of;

/** The words in `features` that meet a must-have, and what they still leave to be asked. */
const MEETS: Record<string, { words: string[]; confirm?: Record<string, string> }> = {
  "fast wifi": { words: ["fast-wifi", "wifi"], confirm: { wifi: "wifi speed" } },
  "a desk": { words: ["workspace"] },
  parking: { words: ["parking"] },
  "a kitchen": { words: ["full-kitchen", "kitchen"] },
  "air conditioning in every room": { words: ["aircon"], confirm: { aircon: "whether every room has air conditioning" } },
  "a washing machine": { words: ["washer"] },
  "pets allowed": { words: ["pet-friendly"] },
};

function bedroomsPart(house: PoolProperty, need: Need): Part {
  const text = house.bedrooms.trim().toLowerCase();
  const theirs = text.startsWith("studio") ? 1 : firstNumber(text);
  if (need.bedrooms === null || theirs === null) return { points: share(POINTS.bedrooms, 0.5), ask: ["bedrooms"] };
  const { fewest, most } = need.bedrooms;
  const label = `${theirs} ${theirs === 1 ? "bedroom" : "bedrooms"}`;
  if (theirs < fewest) return { points: 0, out: `too small: ${label}, needs ${fewest}` };
  if (most !== null && theirs > most) return { points: 0, out: `too big: ${label}, needs ${fewest}, at most ${most}` };
  return { points: most === null || theirs === fewest ? POINTS.bedrooms : share(POINTS.bedrooms, 0.75) };
}

const baht = (value: number) => `THB ${Math.round(value).toLocaleString("en-GB")}`;

/** What the guest pays for the stay, our share included where the guest pays it. */
function guestPrice(
  house: PoolProperty,
  candidate: Candidate | null,
  nights: number | null,
  ratePct: number | null,
): { total: number | null; nightlyForMonth: boolean; ask: string } {
  const quoted = candidate?.total_price_thb;
  const none = { total: null, nightlyForMonth: false };
  if (typeof quoted === "number" && quoted > 0) {
    // The owner's own total for this stay beats any rate on the row.
    const priced = allInPrice({ ...house, monthly_short_let_thb: String(quoted), nightly_from_thb: "" }, ratePct);
    return { total: priced.monthlyPrice ?? null, nightlyForMonth: false, ask: priced.monthlyPrice ? "" : "price" };
  }
  if (nights === null) return { ...none, ask: "" };
  const cells = { monthly: bahtAmount(house.monthly_short_let_thb), nightly: bahtAmount(house.nightly_from_thb) };
  const priceOf = (monthly: number | null, nightly: number | null) =>
    allInPrice(
      { ...house, monthly_short_let_thb: monthly ? String(monthly) : "", nightly_from_thb: nightly ? String(nightly) : "" },
      ratePct,
    );
  if (nights >= MONTHLY_FROM_NIGHTS && cells.monthly) {
    const price = priceOf(cells.monthly, null).monthlyPrice;
    return price ? { total: (price * nights) / DAYS_PER_MONTH, nightlyForMonth: false, ask: "" } : { ...none, ask: "price" };
  }
  if (cells.nightly) {
    const price = priceOf(null, cells.nightly).fromPrice;
    const month = nights >= MONTHLY_FROM_NIGHTS;
    return price ? { total: price * nights, nightlyForMonth: month, ask: month ? "monthly price" : "" } : { ...none, ask: "price" };
  }
  return { ...none, ask: cells.monthly ? "price for a stay under a month" : "price" };
}

function pricePart(price: ReturnType<typeof guestPrice>, budget: Budget): Part {
  const ask = price.ask ? [price.ask] : [];
  if (budget.total === null || price.total === null) return { points: share(POINTS.price, 0.5), ask };
  const part = price.total / budget.total;
  const words = `${baht(price.total)} for the stay against ${baht(budget.total)}`;
  if (part <= 1) return { points: POINTS.price, ask };
  if (part <= PRICE_LIMIT) return { points: 12, ask };
  // The only price on record counts, also when a month might cost less than its nights.
  const from = price.nightlyForMonth ? "no monthly price on record, and the nightly rate adds up to " : "";
  return { points: 0, out: `over budget: ${from}${words}` };
}

function mustHavesPart(house: PoolProperty, need: Need): Part & { missing: string[] } {
  const has = splitList(house.features ?? "", ",");
  const lacks = splitList(house.lacks ?? "", ",");
  const missing: string[] = [];
  const ask: string[] = [];
  let reached = 0;
  const unknown = (what: string) => {
    ask.push(what);
    reached += 0.5;
  };
  for (const wanted of need.mustHaves) {
    if (wanted === "a pool") {
      const pool = house.pool.trim().toLowerCase();
      if (pool === "none") missing.push("no pool");
      else if (pool === "private" || pool === "shared") reached += 1;
      else unknown("pool");
    } else if (wanted === "walkable to shops") {
      const walkable = house.walkable.trim().toLowerCase();
      if (walkable === "no") missing.push("not walkable to shops");
      else if (walkable === "yes") reached += 1;
      else unknown(wanted);
    } else {
      const rule = MEETS[wanted];
      const word = rule?.words.find((one) => has.includes(one));
      if (!word) {
        if (rule?.words.some((one) => lacks.includes(one))) missing.push(`does not have ${wanted}`);
        else unknown(wanted);
        continue;
      }
      reached += 1;
      const confirm = rule.confirm?.[word];
      if (confirm) ask.push(confirm);
    }
  }
  const all = need.mustHaves.length;
  return { points: all === 0 ? POINTS.mustHaves : share(POINTS.mustHaves, reached / all), ask, missing };
}

function areaPart(house: PoolProperty, need: Need): Part {
  if (need.areas === "any") return { points: POINTS.area };
  if (need.areas === "not recognised") return { points: share(POINTS.area, 0.5) };
  const theirs = AREAS.find((area) => area.slug === (house.area_key ?? "").trim());
  if (!theirs) return { points: share(POINTS.area, 0.5), ask: ["area"] };
  if (need.areas.some((area) => area.slug === theirs.slug)) return { points: POINTS.area };
  if (need.areas.some((area) => distanceKm(area, theirs) <= NEIGHBOUR_KM)) return { points: share(POINTS.area, 0.6) };
  return { points: 0 };
}

export type MatchedHouse = {
  property_id: string;
  name: string;
  points: number;
  bedrooms: string;
  pool: string;
  area: string;
  availability: string;
  /** Added to `points` for the order: how likely it is to be free. */
  chance: number;
  /** What the guest pays for the stay in baht, for our own use; null when not known. */
  guest_price_for_stay: number | null;
  /** The price is a nightly rate added up, which a month usually undercuts. */
  price_from_nightly_rate: boolean;
  /** What nobody has recorded, to ask the owner. */
  to_ask: string[];
  /** Why it is listed last although it passes. */
  doubts: string[];
  /** The note on the pool row, as written. */
  status_note: string;
  on_shortlist: boolean;
  /** The day the owner was asked for this guest and has not answered since; blank when not. */
  asked_on: string;
  /** The day this guest was offered it; blank when they were not. */
  offered_on: string;
};

/** Fits in every way but the first nights, which are booked. `move_to` is the first check-in, at most
 * MOVE_DAYS later, from which no night of a stay of the same length is booked. */
export type MovedHouse = MatchedHouse & { move_to: string };

export type LeftOutHouse = { property_id: string; name: string; reasons: string[]; on_shortlist: boolean };

export type HouseMatches = {
  /** What to do now, in one line. */
  next_step: string;
  /** How many owners have been asked for this guest, whatever they answered. */
  owners_asked: number;
  /** The houses this guest was offered and has not turned down, whether or not they still fit. */
  offered: { property_id: string; name: string; offered_on: string }[];
  /** Every night free, as the owner said in the last seven days. */
  confirmed: MatchedHouse[];
  /** The owners to ask today. */
  ask_now: MatchedHouse[];
  /** Asked for this guest and not answered yet. A late answer still counts. */
  asked: MatchedHouse[];
  /** Fits, and is asked when a place comes free. */
  next_in_line: MatchedHouse[];
  /** Passes the limits but has a doubt, so its owner is asked only when a person says so. */
  has_problem: MatchedHouse[];
  /** Fits if the guest can arrive a few days later. Offered only while fewer than two are confirmed. */
  if_guest_moves: MovedHouse[];
  left_out: LeftOutHouse[];
};

export function matchHouses(input: {
  need: Need;
  houses: PoolProperty[];
  shortlist: Candidate[];
  availability: AvailabilityEntry[];
  /** The price book's introduction fee, for houses whose guest pays it. */
  ratePct: number | null;
  /** Houses the blocked check refuses, by ID, with why. */
  refused: ReadonlyMap<string, string>;
  today: string;
}): HouseMatches {
  const { need, today } = input;
  const result: HouseMatches = {
    next_step: "Ask the guest how many people are coming, or how many bedrooms they need.",
    owners_asked: input.shortlist.filter((entry) => entry.asked_on).length,
    offered: input.shortlist
      .filter((entry) => entry.status !== "rejected" && offeredOn(entry))
      .map((entry) => ({
        property_id: entry.property_id,
        name: input.houses.find((house) => house.property_id === entry.property_id)?.name ?? entry.property_name,
        offered_on: offeredOn(entry),
      })),
    confirmed: [],
    ask_now: [],
    asked: [],
    next_in_line: [],
    has_problem: [],
    if_guest_moves: [],
    left_out: [],
  };
  if (need.bedrooms === null) return result;
  const fits: MatchedHouse[] = [];

  for (const house of input.houses) {
    const id = house.property_id;
    const candidate = input.shortlist.find((entry) => entry.property_id === id) ?? null;
    const verdict =
      need.checkIn && need.checkOut
        ? verdictFor(input.availability, id, need.checkIn, need.checkOut, today)
        : { state: "unknown" as const, says: "no exact dates to check" };
    const price = guestPrice(house, candidate, need.nights, input.ratePct);
    const mustHaves = mustHavesPart(house, need);
    const parts: Part[] = [bedroomsPart(house, need), pricePart(price, need.budget), mustHaves, areaPart(house, need)];

    const minNights = firstNumber(house.min_nights ?? "");
    const { guests: sleeps, from: sleepsFrom } = guestLimit(house);
    const nightsTaken = [
      verdict.state === "booked" ? verdict.says : "",
      candidate?.available === "no" ? "owner said not free for these dates" : "",
    ].filter(Boolean);
    const otherReasons = [
      input.refused.get(id) ?? "",
      isClosedHouse(house) ? "closed" : "",
      candidate?.status === "rejected" ? `rejected for this guest: ${candidate.rejected_reason || "no reason given"}` : "",
      minNights !== null && need.nights !== null && minNights > need.nights ? `minimum stay ${minNights} nights` : "",
      sleeps !== null && need.guests !== null && sleeps < need.guests 
        ? `sleeps ${sleeps}${sleepsFrom ? `, counted from its ${sleepsFrom}` : ""}, party of ${need.guests}`
        : "",
      ...parts.map((part) => part.out ?? ""),
      ...mustHaves.missing,
    ].filter(Boolean);
    const reasons = [...nightsTaken, ...otherReasons];
    const onShortlist = candidate !== null;
    const matched = (found: AvailabilityVerdict): MatchedHouse => ({
      property_id: id,
      name: house.name,
      points: Math.round(parts.reduce((sum, part) => sum + part.points, 0)),
      bedrooms: house.bedrooms,
      pool: house.pool,
      area: house.area,
      availability: found.says,
      chance: chanceOf(found),
      guest_price_for_stay: price.total === null ? null : Math.round(price.total),
      price_from_nightly_rate: price.nightlyForMonth,
      to_ask: parts.flatMap((part) => part.ask ?? []),
      doubts: house.owner_lead_id || house.partner_id ? [] : ["no owner or agent on record to ask"],
      status_note: house.status,
      on_shortlist: onShortlist,
      asked_on: candidate && isUnanswered(candidate) ? candidate.asked_on : "",
      offered_on: candidate ? offeredOn(candidate) : "",
    });
    // Only what the calendar says can move: an owner's bare "not free" gives no other day.
    const later = verdict.state === "booked" && otherReasons.length === 0 ? laterStay(input.availability, id, need, today) : null;
    if (later) result.if_guest_moves.push({ ...matched(later.verdict), move_to: later.from });
    if (reasons.length > 0) {
      result.left_out.push({ property_id: id, name: house.name, reasons, on_shortlist: onShortlist });
      continue;
    }

    const said = candidate?.available === "yes" ? daysBetween(candidate.availability_confirmed_on, today) : null;
    const saidHere = said !== null && said >= 0 && said <= FREE_CURRENT_DAYS;
    const confirmed = saidHere || (verdict.state === "free" && verdict.byOwner === true);
    const one = matched(verdict);
    if (saidHere && verdict.state === "unknown") one.availability = "owner confirmed these dates for this guest";
    (confirmed ? result.confirmed : fits).push(one);
  }

  const order = (a: MatchedHouse, b: MatchedHouse) =>
    Number(a.doubts.length > 0) - Number(b.doubts.length > 0) ||
    b.points + b.chance - (a.points + a.chance) ||
    (a.guest_price_for_stay ?? Infinity) - (b.guest_price_for_stay ?? Infinity) ||
    a.property_id.localeCompare(b.property_id);
  result.confirmed.sort(order);
  fits.sort(order);
  result.if_guest_moves.sort(order);
  shareOut(result, fits, need, today);
  return result;
}

/** How likely the nights are to be free, out of what is on record. */
function chanceOf(verdict: AvailabilityVerdict): number {
  if (verdict.state !== "free" && verdict.state !== "recheck") return 0;
  return verdict.byOwner ? CHANCE.told : CHANCE.likely;
}

/** The first stay of the same length, at most MOVE_DAYS later, with no booked night in it. */
function laterStay(
  entries: AvailabilityEntry[],
  propertyId: string,
  need: Need,
  today: string,
): { from: string; verdict: AvailabilityVerdict } | null {
  if (!need.checkIn || need.checkIn < today) return null;
  for (let days = 1; days <= MOVE_DAYS; days += 1) {
    const from = addDaysIso(need.checkIn, days);
    const verdict = verdictFor(entries, propertyId, from, addDaysIso(need.checkOut, days), today);
    if (verdict.state !== "booked") return { from, verdict };
  }
  return null;
}

/** The day the guest was offered this house, a house a person marked as sent included. */
function offeredOn(entry: Candidate): string {
  return entry.offered_on || (entry.status === "sent to guest" || entry.status === "booked" ? entry.updated_on : "");
}

/** Asked, with no answer since. An old yes that was asked about again waits like a first ask. */
function isUnanswered(entry: Candidate): boolean {
  if (!entry.asked_on) return false;
  return entry.available !== "yes" || entry.asked_on > (entry.availability_confirmed_on || "");
}

/** Whether a confirmed house can go to the guest: a price for the stay and nothing in doubt. */
export function isSettled(house: MatchedHouse): boolean {
  return house.guest_price_for_stay !== null && !house.price_from_nightly_rate && house.doubts.length === 0;
}

/** Who is asked now and who waits, out of the houses that fit, best first. */
function shareOut(result: HouseMatches, fits: MatchedHouse[], need: Need, today: string) {
  const ready = result.confirmed.filter(isSettled);
  const settled = ready.length;
  result.asked = fits.filter((house) => house.asked_on);
  result.has_problem = fits.filter((house) => !house.asked_on && house.doubts.length > 0);
  const line = fits.filter((house) => !house.asked_on && house.doubts.length === 0);

  const waiting = result.asked.filter((house) => (daysBetween(house.asked_on, today) ?? 0) < ASK_WAITS_DAYS).length;
  // An owner who said yes without a price is still being talked to, so they hold a place too.
  const talking = result.confirmed.length - settled;
  const hasDates = Boolean(need.checkIn && need.checkOut);
  // Nights already gone cannot be asked for.
  const arrivalPassed = hasDates && need.checkIn < today;
  // Without a budget to compare with, an owner could be asked about a price that cannot fit. A
  // guest who was asked and will not say is shown the prices instead.
  const hasBudget = need.budget.total !== null || need.budget.reason === WITHHELD;
  const places =
    settled >= ENOUGH_CONFIRMED || !hasDates || arrivalPassed || !hasBudget
      ? 0
      : Math.max(0, Math.min(ASK_AT_ONCE - waiting - talking, ASK_AT_MOST - result.owners_asked));
  result.ask_now = line.slice(0, places);
  result.next_in_line = line.slice(places);

  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const guestChoice = `${result.if_guest_moves.length > 0 ? "ask the guest if they can arrive a few days later, " : ""}offer the guest what is confirmed, or ask them to change the budget, the dates or the size`;
  result.next_step =
    settled >= ENOUGH_CONFIRMED
      ? ready.every((house) => house.offered_on)
        ? `The ${settled} houses confirmed free have been offered. Wait for the guest's answer and ask nobody else.`
        : `${settled} houses are confirmed free with a price. Send the guest the options and ask nobody else.`
      : !hasDates
        ? "Ask the guest for exact dates before any owner is asked."
      : arrivalPassed
        ? "The arrival day on this lead has passed. Write the new dates on it, or ask the guest for them, before any owner is asked."
        : !hasBudget
          ? need.budget.reason === NO_BUDGET
            ? "Ask the guest for their budget before any owner is asked."
            : `Write the budget on the lead in baht with its unit, such as "30,000 THB per month", before any owner is asked: ${need.budget.reason}.`
        : result.ask_now.length > 0
          ? `Ask ${count(result.ask_now.length, "owner", "owners")} now: the nights and the total price first.`
          : result.owners_asked >= ASK_AT_MOST
            ? `${result.owners_asked} owners have been asked, the most for one guest. Now ${guestChoice}.`
            : waiting + talking > 0
              ? `Wait for ${count(waiting + talking, "owner", "owners")} to answer.`
              : `No other house in the pool fits without a problem. Look for a new house, ${guestChoice}.`;
}
