import type { Reach } from "./reach";
import { todayInBangkok } from "@/lib/cleaning/document";
import { daysBetween } from "./dates";
import type { Due } from "./readiness";

/**
 * The order of a day's work, apart from reading it: what Today, its nav count and "Work
 * through" share. Kept free of the stores so the tests can load it.
 */

export type WorkKind = "renter" | "owner" | "partner";

export const KIND_LABEL: Record<WorkKind, string> = {
  renter: "Guest lead",
  owner: "Owner lead",
  partner: "Partner",
};

export type WorkItem = {
  kind: WorkKind;
  id: string;
  name: string;
  href: string;
  /** The lead's stage, or for a partner its status. */
  stage: string;
  nextAction: string;
  nextDate: string;
  /** The next action date as the file holds it, for a save to be checked against: `nextDate`
   * is read into ISO, and a cell written 05/12/2026 is not the text 2026-12-05. */
  nextDateRaw: string;
  due: Due;
  noStep: boolean;
  /** Nothing to work: a closed lead, unless it carries the reply to a repeat enquiry, or an
   * inactive partner. */
  closed: boolean;
  /** Who owns a guest lead. Owner leads and partners have no such column. */
  owner: string;
  /** The lead's or partner's main channel, blank when not set. */
  channel: string;
  lineUserId: string;
  /** A guest lead's phone or WhatsApp number, which finds their WhatsApp chat. */
  phone?: string;
  /** How to reach them on it, and otherwise. */
  reach: Reach;
  /** The day the lead arrived, ISO, or "" when the file does not say. */
  received: string;
  /** An open renter or owner lead still at `new`: nobody has answered it yet. Not an owner we
   * found ourselves (`origin` outbound): they never wrote, so only their next step counts. */
  isNew: boolean;
  /** An S3 owner lead nobody has pitched yet, and not one who wrote to us, which is `isNew`. */
  unpitched?: boolean;
  /** The newest day its history or last contact names, ISO, or "". */
  lastRecorded: string;
};

export type Buckets = {
  /** Open leads at `new`, whatever their date: nobody has answered them, so they come first.
   * Oldest arrival first. Paul, 07/12/2026: a new lead is actioned in time, never buried under
   * delayed items. */
  fresh: WorkItem[];
  /** S3 owner leads we found and have not pitched, with the pitch due, overdue or undated. Longest
   * known first. Paul, 30/12/2026: a lead that is not pitched is not acceptable. */
  unpitched: WorkItem[];
  /** The same, with the pitch planned for a later day, soonest first. */
  pitchPlanned: WorkItem[];
  /** Overdue by up to STALE_AFTER days, most recently missed first. */
  overdue: WorkItem[];
  /** Overdue by more than STALE_AFTER days: to re-date or close. Oldest first. */
  stale: WorkItem[];
  today: WorkItem[];
  noStep: WorkItem[];
  /** Due in the next seven days. */
  upcoming: WorkItem[];
};

const byDate = (a: WorkItem, b: WorkItem) =>
  (a.nextDate || "9999").localeCompare(b.nextDate || "9999") || a.id.localeCompare(b.id);

/** Days overdue after which an item is stale rather than just missed (Paul, 07/12/2026). */
export const STALE_AFTER = 7;

const byArrival = (a: WorkItem, b: WorkItem) =>
  (a.received || "9999").localeCompare(b.received || "9999") || a.id.localeCompare(b.id);

export function bucketsOf(items: WorkItem[], today = todayInBangkok()): Buckets {
  const fresh = items.filter((entry) => entry.isNew).sort(byArrival);
  const toPitch = items.filter((entry) => entry.unpitched && !entry.isNew);
  const planned = (entry: WorkItem) => entry.due === "upcoming" && !entry.noStep;
  // Every other bucket leaves these two out, so none is listed twice.
  const open = items.filter((entry) => !entry.closed && !entry.isNew && !entry.unpitched);
  const late = (entry: WorkItem) => -(daysBetween(today, entry.nextDate) ?? 0);
  const overdue = open.filter((entry) => entry.due === "overdue");
  return {
    fresh,
    unpitched: toPitch.filter((entry) => !planned(entry)).sort(byArrival),
    pitchPlanned: toPitch.filter(planned).sort(byDate),
    overdue: overdue.filter((entry) => late(entry) <= STALE_AFTER).sort((a, b) => byDate(b, a)),
    stale: overdue.filter((entry) => late(entry) > STALE_AFTER).sort(byDate),
    today: open.filter((entry) => entry.due === "today").sort(byDate),
    noStep: open.filter((entry) => entry.noStep).sort((a, b) => a.id.localeCompare(b.id)),
    upcoming: open
      .filter((entry) => {
        if (entry.due !== "upcoming" || entry.noStep) return false;
        const days = daysBetween(today, entry.nextDate);
        return days !== null && days <= 7;
      })
      .sort(byDate),
  };
}

/** The order a person works the day in, the order Today lists them: new leads, the pitches that
 * are due, the recently missed, the stale, what is due today, then the dropped leads. */
export function workOrder(buckets: Buckets): WorkItem[] {
  return [...buckets.fresh, ...buckets.unpitched, ...buckets.overdue, ...buckets.stale, ...buckets.today, ...buckets.noStep];
}
