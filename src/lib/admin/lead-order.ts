import { daysBetween, isRealDay } from "./dates";
import { byDue, isoDay, isWorked } from "./readiness";

/**
 * The orders a lead list can be read in. "To do first" is the default and is the order the
 * day's work is done in, `byDue`; the others are asked for in the address, so an order can be
 * bookmarked and survives a change of view. Each list offers the one that suits its leads: a
 * guest has an arrival to beat, and an owner goes quiet when nobody has written.
 */
export const GUEST_ORDERS = ["work", "newest", "oldest", "arrival"] as const;
export const OWNER_ORDERS = ["work", "newest", "oldest", "quiet"] as const;

export type LeadOrder = (typeof GUEST_ORDERS)[number] | (typeof OWNER_ORDERS)[number];

export const ORDER_LABELS: Record<LeadOrder, string> = {
  work: "To do first",
  newest: "Newest",
  oldest: "Oldest",
  arrival: "Arriving soonest",
  quiet: "Longest without contact",
};

export const ORDER_PARAM = "order";

export function readOrder(value: string | string[] | undefined, offered: readonly LeadOrder[]): LeadOrder {
  return offered.find((order) => order === value) ?? "work";
}

type OrderRow = {
  lead_id: string;
  stage: string;
  received_date: string;
  next_action?: string;
  next_action_date: string;
  dates_requested?: string;
  last_contact_date?: string;
};

/** The first day a guest asked for, or null. `dates_requested` is written by hand as well as
 * by the form, "2026-12-29 to 2027-01-05 (a few days either way)", and its first real day is
 * the arrival. Words with no day in them give null rather than a guess. */
export function arrivalDay(lead: Pick<OrderRow, "dates_requested">): string | null {
  return (lead.dates_requested ?? "").match(/\b\d{4}-\d{2}-\d{2}\b/g)?.find(isRealDay) ?? null;
}

/** Days until an open lead's guest arrives, below zero once the day has passed. Null for a
 * closed lead, or when no day was given. */
export function daysToArrival(lead: OrderRow, today: string): number | null {
  const day = isWorked(lead) ? arrivalDay(lead) : null;
  return day ? daysBetween(today, day) : null;
}

const idNumber = (lead: OrderRow) => Number(lead.lead_id.replace(/\D/g, "")) || 0;

/** Days in order, with a lead that has no day last whichever way the days run. */
function compareDays(a: string | null, b: string | null, direction: 1 | -1): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -direction : direction;
}

export function orderLeads<T extends OrderRow>(leads: T[], order: LeadOrder, today: string): T[] {
  if (order === "work") return byDue(leads, today);
  if (order === "arrival") {
    // Closed leads last: a lost lead's arrival is nobody's deadline.
    return [...leads].sort(
      (a, b) =>
        Number(!isWorked(a)) - Number(!isWorked(b)) ||
        compareDays(arrivalDay(a), arrivalDay(b), 1) ||
        idNumber(a) - idNumber(b),
    );
  }
  if (order === "quiet") {
    // An open lead nobody has contacted has waited since it came in.
    const lastWord = (lead: T) => isoDay(lead.last_contact_date) ?? isoDay(lead.received_date);
    return [...leads].sort(
      (a, b) =>
        Number(!isWorked(a)) - Number(!isWorked(b)) ||
        compareDays(lastWord(a), lastWord(b), 1) ||
        idNumber(a) - idNumber(b),
    );
  }
  // Leads received on one day are told apart by their ID, which is given in order of arrival.
  const direction = order === "newest" ? -1 : 1;
  return [...leads].sort(
    (a, b) =>
      compareDays(isoDay(a.received_date), isoDay(b.received_date), direction) ||
      direction * (idNumber(a) - idNumber(b)),
  );
}
