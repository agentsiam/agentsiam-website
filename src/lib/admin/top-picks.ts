/**
 * The five properties worth asking about first for one renter lead.
 *
 * Paul, 01/12/2026: the "Ask pool owners" list showed every pool row, which by then was
 * twenty-two, and helped nobody find the right house. The admin is now shown five
 * suggestions drawn from the whole portfolio, the pool and the houses on agentsiam.com, in
 * four steps in this order: availability, price, bedrooms, location.
 *
 * **The system suggests; a person decides.** Nothing here adds to a shortlist, asks an owner
 * or hides a house for good. The shortlist is the decision, and a house a person put there
 * themselves is never displaced by this ranking: it is shown as on the shortlist and does
 * not take one of the five places.
 *
 * Each step grades a house as `fits`, `lower` (allowed, ranked below the ones that fit) or
 * `out` (kept out of the five). The thresholds are the ones Paul approved:
 *
 * 1. Availability. Fits when the owner confirmed these dates for this lead, or Beds24 shows
 *    every night free. Lower when nobody knows yet: still suggested, labelled "ask owner".
 *    Out when the owner said no for these dates, or the pool row says not available.
 * 2. Price, the total for the stay against the renter's total budget. Fits up to 100%.
 *    Lower up to 115%, or when no usable rate or budget is recorded. Out over 115%.
 * 3. Bedrooms. Fits at the minimum asked or one more. Lower when not recorded. Out below the
 *    minimum, or two or more above it (renter-options: never show far more bedrooms than the
 *    renter needs).
 * 4. Location. Fits in the area asked for, or when any area will do. Lower in a neighbouring
 *    area, or when the house's area is not on the list. Out elsewhere.
 *
 * Also out, whatever the steps say: an owner already asked about the same renter on an
 * earlier lead, which the repeat warning exists for. And never suggested at all, not even
 * to fill a place: a house the caller says is refused, which is a pool row the blocked
 * check refuses, because a save of that house would be refused too.
 *
 * Sorting compares the four grades in step order, so availability decides first and location
 * last; a tie goes to the cheaper stay. When fewer than five are left, the closest misses fill the places, each labelled with
 * what it misses, rather than the list going short without saying why.
 *
 * Pure functions only. The page does the reading, including the one Beds24 call.
 */

import { AREAS, distanceKm, type Area } from "@/lib/areas";
import { PROPERTIES, type Property } from "@/lib/property";
import { BUDGET_UNITS, CURRENCIES } from "@/lib/stay-request";
import { budgetAsWritten } from "@/lib/stay-request-record";
import type { Candidate, Inquiry, Lead, PoolProperty } from "./types";
import type { Requirement } from "./owner-delivery";

export const TOP_PICKS = 5;

/** Up to this share of the budget still counts as a stretch rather than out of reach. */
export const PRICE_STRETCH = 1.15;

/** Area centres at most this far apart, crow-flies, count as neighbours. Five kilometres puts
 * Nimman, Old City, Santitham, Chang Phueak and Chang Khian together, and Chang Khlan, Wat Ket
 * and Pa Daet together, and leaves Hang Dong, Mae Rim and San Sai each on their own. */
export const NEIGHBOUR_KM = 5;

/** A month, for turning a stay into months and a monthly rate into a stay. */
const DAYS_PER_MONTH = 30;

/** From this many nights a monthly rate applies, the same line long-stay-rate-policy.md draws. */
const MONTHLY_FROM_NIGHTS = 28;

export type Grade = "fits" | "lower" | "out";

export type Step = { grade: Grade; reason: string };

export type Steps = {
  availability: Step;
  price: Step;
  bedrooms: Step;
  location: Step;
};

/** A house the ranking can see, whichever file it came from. */
export type PortfolioHouse =
  | { source: "pool"; key: string; name: string; pool: PoolProperty }
  | { source: "site"; key: string; name: string; site: Property };

export type Pick = {
  house: PortfolioHouse;
  steps: Steps;
  /** Set when the house is out for a reason outside the four steps. */
  excluded: string;
  /** The candidate on this lead's shortlist that is this house, if there is one. */
  onShortlist: Candidate | null;
  /** True when it fills a place only because fewer than five passed. */
  nearMiss: boolean;
  /** The house's price for the stay in baht, when one can be worked out. Breaks ties. */
  stayTotal: number | null;
};

/** What the page found out about a Beds24 house's nights, for availability and price. */
export type LiveCalendar = {
  /** Every night of the stay free in Beds24. Null when the calendar could not be read. */
  allFree: boolean | null;
  /** The sum of Beds24's nightly rates, or null where a night has none loaded. */
  total: number | null;
};

/* ---------------------------------------------------------------------------------------
 * Reading the requirement.
 * ------------------------------------------------------------------------------------- */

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
export type BudgetAsked = { amount: number | null; unit: string; currency: string };

/** "25,000 THB per month", the way the form writes the row's budget, or that without the
 * currency or the unit, with the form's own currencies and units; null for anything else. */
const BUDGET_IN_ROW = new RegExp(
  `^(.+?)(?:\\s+(${CURRENCIES.join("|")}))?(?:\\s+(${BUDGET_UNITS.join("|")}))?$`,
  "i",
);

/**
 * The renter's budget for the ranking. A lead entered by hand has only its row, read as it
 * always was: the first number, with no unit, so it is compared by hand. A form lead's budget
 * comes from the enquiry record unless the row now states a different one: the row is where
 * a person corrects it, and the enquiry record cannot be edited in the admin. A row giving the
 * same amount in more words, "up to 30,000 THB per month, slightly flexible", is the same
 * budget, and one giving a different amount in words of its own is compared by hand.
 */
export function budgetAsked(lead: Lead, inquiry: Inquiry | null): BudgetAsked {
  const rowText = (typeof lead.budget_thb === "string" ? lead.budget_thb : "").trim();
  const firstAmount = Number(rowText.match(/\d[\d,]*/)?.[0]?.replace(/,/g, "")) || null;
  const byHand: BudgetAsked = { amount: firstAmount, unit: "", currency: "THB" };
  if (!inquiry) return byHand;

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

  const match = rowText.match(BUDGET_IN_ROW);
  const amount = match ? bahtAmount(match[1]) : null;
  if (match && amount !== null) {
    const stated: BudgetAsked = {
      amount,
      // The column is budget_thb: a row that names no currency is in baht.
      currency: match[2]?.toUpperCase() ?? "THB",
      unit: match[3]?.toLowerCase() ?? "",
    };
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

export function budgetOf(
  amount: number | null,
  unit: string,
  currency: string,
  nights: number | null,
): Budget {
  if (amount === null || !(amount > 0)) return { total: null, reason: "no budget recorded" };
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

/** The area the renter asked for, by name on the site's list. Null when any area will do. */
function wantedArea(requirement: Requirement): Area | null | "unlisted" {
  const wanted = requirement.area.trim().toLowerCase();
  if (!wanted || wanted === "any") return null;
  return (
    AREAS.find((area) => area.name.toLowerCase() === wanted || area.slug === wanted) ??
    "unlisted"
  );
}

/* ---------------------------------------------------------------------------------------
 * The four steps.
 * ------------------------------------------------------------------------------------- */

function availabilityStep(
  house: PortfolioHouse,
  candidate: Candidate | null,
  live: LiveCalendar | null,
  datesKnown: boolean,
): Step {
  if (candidate?.available === "yes") {
    return { grade: "fits", reason: "owner confirmed these dates" };
  }
  if (candidate?.available === "no") {
    return { grade: "out", reason: "owner said these dates are not free" };
  }
  if (house.source === "pool" && /^not available/i.test(house.pool.status.trim())) {
    return { grade: "out", reason: `pool status: ${house.pool.status.trim()}` };
  }
  if (house.source === "site" && house.site.beds24) {
    if (!datesKnown) return { grade: "lower", reason: "no exact dates to check in Beds24" };
    if (live?.allFree === true) return { grade: "fits", reason: "free in Beds24 for these dates" };
    if (live?.allFree === false) return { grade: "out", reason: "not free in Beds24 for these dates" };
    return { grade: "lower", reason: "Beds24 could not be read; check the calendar" };
  }
  return { grade: "lower", reason: "not known yet: ask owner" };
}

/** The house's own price for the stay, in baht, or null with the reason. */
function stayPrice(
  house: PortfolioHouse,
  nights: number | null,
  live: LiveCalendar | null,
): { total: number | null; note: string } {
  if (nights === null) return { total: null, note: "no number of nights to price" };
  if (house.source === "site") {
    if (house.site.beds24 && live?.total != null) {
      return { total: live.total, note: "Beds24 rates for these nights" };
    }
    if (house.site.fromPrice !== null && house.site.currency === "THB") {
      return { total: house.site.fromPrice * nights, note: "from the site's nightly floor" };
    }
    return { total: null, note: "no rate on the site" };
  }
  const nightlyCell = (house.pool.nightly_from_thb ?? "").trim();
  const monthlyCell = (house.pool.monthly_short_let_thb ?? "").trim();
  const nightly = bahtAmount(nightlyCell);
  const monthly = bahtAmount(monthlyCell);
  const hasNightly = nightly !== null && nightly > 0;
  const hasMonthly = monthly !== null && monthly > 0;
  if (nights >= MONTHLY_FROM_NIGHTS && hasMonthly) {
    return { total: (monthly * nights) / DAYS_PER_MONTH, note: "monthly rate" };
  }
  if (hasNightly) {
    return {
      total: nightly * nights,
      note:
        nights >= MONTHLY_FROM_NIGHTS
          ? "nightly rate only; a monthly price is usually lower"
          : "nightly rate",
    };
  }
  if (hasMonthly) return { total: null, note: "monthly rate only, for a stay under a month" };
  // Something is written but it is not an amount: say what, so the row can be put right,
  // rather than reporting that no rate was recorded.
  const unreadable = [nightlyCell, monthlyCell].find((cell) => cell && bahtAmount(cell) === null);
  if (unreadable) {
    return {
      total: null,
      note: `rate "${unreadable}" is not an amount in baht; correct the pool row`,
    };
  }
  return { total: null, note: "no rate recorded" };
}

function thb(value: number): string {
  return `${Math.round(value).toLocaleString("en-GB")} THB`;
}

function priceStep(
  house: PortfolioHouse,
  budget: Budget,
  nights: number | null,
  live: LiveCalendar | null,
): Step {
  if (budget.total === null) return { grade: "lower", reason: budget.reason };
  const price = stayPrice(house, nights, live);
  if (price.total === null) return { grade: "lower", reason: price.note };
  const share = price.total / budget.total;
  const words = `about ${thb(price.total)} against ${thb(budget.total)}, ${price.note}`;
  if (share <= 1) return { grade: "fits", reason: `within budget: ${words}` };
  if (share <= PRICE_STRETCH) return { grade: "lower", reason: `a stretch: ${words}` };
  // A nightly rate stood in for a monthly one, so the total overstates the price: never
  // enough on its own to keep a house out.
  if (price.note.startsWith("nightly rate only")) {
    return { grade: "lower", reason: `over budget on the nightly rate: ${words}` };
  }
  return { grade: "out", reason: `over budget: ${words}` };
}

/** Bedrooms as a number. A studio is one room to sleep in. */
function bedroomsOf(house: PortfolioHouse): number | null {
  if (house.source === "site") return house.site.bedrooms;
  const text = house.pool.bedrooms.trim().toLowerCase();
  if (!text || text === "unknown") return null;
  if (text.startsWith("studio")) return 1;
  return firstNumber(text);
}

function bedroomsStep(house: PortfolioHouse, requirement: Requirement): Step {
  const minimum = firstNumber(requirement.bedroomsMinimum);
  if (minimum === null) return { grade: "fits", reason: "no bedroom minimum given" };
  const theirs = bedroomsOf(house);
  if (theirs === null) return { grade: "lower", reason: "bedrooms not recorded" };
  const label = `${theirs} ${theirs === 1 ? "bedroom" : "bedrooms"}`;
  if (theirs < minimum) return { grade: "out", reason: `${label}, asked for ${requirement.bedroomsMinimum}` };
  // "5+" carries its own "or more", so a bigger house is not too big.
  const open = requirement.bedroomsMinimum.includes("+");
  if (!open && theirs >= minimum + 2) {
    return { grade: "out", reason: `${label}, far more than the ${minimum} asked for` };
  }
  return { grade: "fits", reason: label };
}

function houseArea(house: PortfolioHouse): Area | null {
  const slug = house.source === "site" ? house.site.areaSlug : house.pool.area_key.trim();
  return AREAS.find((area) => area.slug === slug) ?? null;
}

function locationStep(house: PortfolioHouse, requirement: Requirement): Step {
  const wanted = wantedArea(requirement);
  if (wanted === null) return { grade: "fits", reason: "any area is fine" };
  if (wanted === "unlisted") {
    return { grade: "lower", reason: `asked for "${requirement.area}", which is not on the area list` };
  }
  const theirs = houseArea(house);
  if (!theirs) return { grade: "lower", reason: "area not matched to the list; check by hand" };
  if (theirs.slug === wanted.slug) return { grade: "fits", reason: `in ${theirs.name}` };
  const km = distanceKm(theirs, wanted);
  if (km <= NEIGHBOUR_KM) {
    return { grade: "lower", reason: `in ${theirs.name}, next to ${wanted.name}` };
  }
  return { grade: "out", reason: `in ${theirs.name}, asked for ${wanted.name}` };
}

/* ---------------------------------------------------------------------------------------
 * The portfolio and the ranking.
 * ------------------------------------------------------------------------------------- */

/**
 * Houses on agentsiam.com that are also pool rows, by site slug. Kept here rather than on
 * the house in src/lib/property.ts, which ships to the browser: a CRM ID has no business in
 * the public JavaScript. Add a line when a pool house is given a page.
 */
export const SITE_HOUSE_POOL_ROWS: Record<string, string> = {
  changkhlanpoolvilla: "P-0012",
  gardenpavilion: "P-0007",
  thaigardenhouse: "P-0024",
  arisecharoenmueang: "P-0025",
  changkhlantownhouse: "P-0015",
  hangdonggardenhouse: "P-0023",
  condonearcentralairport: "P-0019",
  saraphitinyhouse: "P-0039",
  saraphitinyhouse2: "P-0040",
  cosmoshouse: "P-0026",
  maerimhouse: "P-0027",
  courtyardvilla: "P-0028",
  jasminevilla: "P-0029",
  silveroakvilla: "P-0030",
  midcenturyvilla: "P-0031",
  atriumvilla: "P-0032",
  gardenvilla: "P-0033",
};

/**
 * Every house the ranking can suggest: each pool row, and each house on agentsiam.com that
 * is not a pool row already. A site house that is also in the pool is ranked once, as the
 * pool row, because that is where its owner's terms, contact and rates are kept.
 */
export function portfolio(pool: PoolProperty[], site: Property[] = PROPERTIES): PortfolioHouse[] {
  const poolIds = new Set(pool.map((row) => row.property_id));
  return [
    ...pool.map((row): PortfolioHouse => ({
      source: "pool",
      key: row.property_id,
      name: row.name,
      pool: row,
    })),
    ...site
      .filter((house) => !poolIds.has(SITE_HOUSE_POOL_ROWS[house.slug] ?? ""))
      .map((house): PortfolioHouse => ({
        source: "site",
        key: house.slug,
        name: house.title,
        site: house,
      })),
  ];
}

const ORDER: Record<Grade, number> = { fits: 0, lower: 1, out: 2 };
const STEP_ORDER = ["availability", "price", "bedrooms", "location"] as const;

function compare(a: Pick, b: Pick): number {
  for (const step of STEP_ORDER) {
    const diff = ORDER[a.steps[step].grade] - ORDER[b.steps[step].grade];
    if (diff !== 0) return diff;
  }
  // Equal on all four steps: the cheaper stay first, a known price before an unknown one,
  // then by name, so the order is stable and favours neither the pool nor the site.
  if (a.stayTotal !== b.stayTotal) {
    if (a.stayTotal === null) return 1;
    if (b.stayTotal === null) return -1;
    return a.stayTotal - b.stayTotal;
  }
  return a.house.name.localeCompare(b.house.name);
}

function outCount(pick: Pick): number {
  return STEP_ORDER.filter((step) => pick.steps[step].grade === "out").length + (pick.excluded ? 1 : 0);
}

export function isOut(pick: Pick): boolean {
  return outCount(pick) > 0;
}

/** Why a near miss is a miss, in words. */
export function missReasons(pick: Pick): string[] {
  const reasons = STEP_ORDER.filter((step) => pick.steps[step].grade === "out").map(
    (step) => pick.steps[step].reason,
  );
  return pick.excluded ? [pick.excluded, ...reasons] : reasons;
}

export type Ranking = {
  /** Up to five suggestions, best first, not counting houses already on the shortlist. */
  top: Pick[];
  /** Every house, graded, in rank order: what "show all" lists. */
  all: Pick[];
  budget: Budget;
};

export function rankPortfolio(input: {
  requirement: Requirement;
  budget: { amount: number | null; unit: string; currency: string };
  houses: PortfolioHouse[];
  shortlist: Candidate[];
  earlier: { leadId: string; candidates: Candidate[] }[];
  /** Beds24 calendars by site slug, for the houses that have one. */
  live: Record<string, LiveCalendar>;
  /** Houses that may not be suggested, by key, with the reason. Graded like the rest, so
   * the full list can say why, and never given a place in the five, not even as a near
   * miss. */
  refused?: ReadonlyMap<string, string>;
}): Ranking {
  const { requirement, houses, shortlist, earlier, live } = input;
  const refused = input.refused ?? new Map<string, string>();
  const nights = nightsOf(requirement);
  const budget = budgetOf(input.budget.amount, input.budget.unit, input.budget.currency, nights);
  const datesKnown = Boolean(requirement.checkIn && requirement.checkOut);

  const graded = houses.map((house): Pick => {
    const candidate =
      house.source === "pool"
        ? (shortlist.find((entry) => entry.property_id === house.key) ?? null)
        : (shortlist.find(
            (entry) => entry.property_name.trim().toLowerCase() === house.name.trim().toLowerCase(),
          ) ?? null);
    const calendar = house.source === "site" ? (live[house.key] ?? null) : null;
    const askedBefore =
      house.source === "pool"
        ? earlier.flatMap(({ leadId, candidates }) =>
            candidates
              .filter((entry) => entry.property_id === house.key && entry.asked_on)
              .map(() => leadId),
          )
        : [];
    return {
      house,
      steps: {
        availability: availabilityStep(house, candidate, calendar, datesKnown),
        price: priceStep(house, budget, nights, calendar),
        bedrooms: bedroomsStep(house, requirement),
        location: locationStep(house, requirement),
      },
      excluded:
        refused.get(house.key) ??
        (askedBefore.length > 0
          ? `already asked for the same renter on ${askedBefore.join(", ")}`
          : ""),
      onShortlist: candidate,
      nearMiss: false,
      stayTotal: stayPrice(house, nights, calendar).total,
    };
  });

  const all = [...graded].sort(compare);
  const open = all.filter((pick) => pick.onShortlist === null && !refused.has(pick.house.key));
  const passing = open.filter((pick) => !isOut(pick));
  const misses = open
    .filter(isOut)
    .sort((a, b) => outCount(a) - outCount(b) || compare(a, b))
    .map((pick) => ({ ...pick, nearMiss: true }));
  const top = [...passing, ...misses].slice(0, TOP_PICKS);

  return { top, all, budget };
}
