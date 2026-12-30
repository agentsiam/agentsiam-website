import { todayInBangkok } from "@/lib/cleaning/document";
import { daysBetween, isRealDay } from "./dates";
import { OWNER, RENTER, type RecordSpec } from "./records";
import type { Contact, Lead, OwnerLead } from "./types";

/**
 * What a lead still needs before it can be worked, and whether its next action is due.
 *
 * The minimum is the CRM README's, "Minimum data": a person, a way to reach them, where they
 * came from and a dated next step before a lead is nurtured; for an owner, what the nurture
 * playbook and the proposal builder need before a proposal; for a renter, what the
 * renter-options skill needs before anyone sources a house. Computed on every read and never
 * written, the same way "ready to send" is on a shortlist candidate.
 */

const CLOSED = new Set(["won", "lost", "booked"]);

/**
 * A stage or status as every rule compares it: trimmed and in lower case. The files are edited
 * by hand as well as here, and "won " or "Lost" typed in a cell means what "won" and "lost" mean.
 * Compared raw, the same row counted as closed in one place and as open and overdue in another.
 */
export function stageOf(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Won, lost or booked: a lead that needs nothing more. */
export function isClosed(stage: string): boolean {
  return CLOSED.has(stageOf(stage));
}

/**
 * The next action the owner form writes when someone already on a lead writes in again. The
 * site promises every enquiry a reply within two working days, a repeat one too, and the form
 * leaves the stage to a person, so a won or lost lead keeps its stage and gets this step. Its
 * date has to come due like any other, or the promise is kept nowhere: a closed lead's dates
 * are otherwise left alone, because a lead closed with an old date still on it is not work.
 */
export const REPEAT_ENQUIRY_STEP = "Reply to their repeat website enquiry";

/** Whether a lead's next step is work: always on an open lead, and on a closed one only while
 * it carries the reply to a repeat enquiry. */
export function isWorked(row: { stage: string; next_action?: string }): boolean {
  return !isClosed(row.stage) || (row.next_action ?? "").trim().startsWith(REPEAT_ENQUIRY_STEP);
}

export type Due = "overdue" | "today" | "upcoming" | "none";

type NextStep = { stage: string; next_action?: string; next_action_date: string; tier_target?: string };

/** An owner lead's one goal, the CRM README's "The owner pipeline": `S3`, management, or `S7`,
 * renter introduction. Null where it is not set, or names something else. */
export type OwnerGoal = "S3" | "S7";

export function goalOf(row: { tier_target?: string }): OwnerGoal | null {
  const services = (row.tier_target ?? "").split(";").map((service) => service.trim().toUpperCase());
  return services.includes("S3") ? "S3" : services.includes("S7") ? "S7" : null;
}

/** An open S3 lead still at `new`: nobody has pitched management to the owner yet. */
export function isUnpitched(row: { stage: string; tier_target?: string }): boolean {
  return goalOf(row) === "S3" && stageOf(row.stage) === "new";
}

/** An S7 lead with no date. It waits for a guest who needs the house, so nothing is missing. */
function isResting(row: NextStep): boolean {
  return goalOf(row) === "S7" && !(row.next_action_date ?? "").trim();
}

/**
 * An open lead with no next action, or none dated, and nothing due now. The CRM README's
 * cadence calls that "a lead you have dropped", so it is flagged wherever the lead is listed
 * rather than shown as a blank.
 *
 * Counted once. A lead whose date is today or past is in front of someone already, as overdue
 * or due today, even when no action is written beside the date, so it is not counted here as
 * well: the Today page and the list's "No next step" view read this one rule and agree.
 */
export function lacksNextStep(row: NextStep, today = todayInBangkok()): boolean {
  if (isClosed(row.stage) || isResting(row)) return false;
  const due = dueOf(row, today);
  if (due === "overdue" || due === "today") return false;
  return !(row.next_action ?? "").trim() || !isoDay(row.next_action_date);
}

/** How far off a due date is, in words: "3 days overdue", "due today", "in 4 days". */
export function dueWords(due: Due, date: string, today = todayInBangkok()): string {
  const day = isoDay(date);
  if (!day) return "";
  const days = daysBetween(today, day) ?? 0;
  if (due === "overdue") return days === -1 ? "1 day overdue" : `${-days} days overdue`;
  if (due === "today") return "due today";
  if (days === 1) return "tomorrow";
  return days > 0 ? `in ${days} days` : "";
}

/** A date cell as ISO `YYYY-MM-DD`, from either ISO or DD/MM/YYYY, or null. Null too for a day
 * the calendar does not have, such as 2026-02-31: read as a date it sorted and counted as some
 * other day, "5 days overdue" on a lead nobody had dated. Not a date is what it is. */
export function isoDay(value: string | undefined): string | null {
  const text = (value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return isRealDay(text) ? text : null;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!dmy) return null;
  const iso = `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return isRealDay(iso) ? iso : null;
}

export function dueOf(
  row: { stage: string; next_action?: string; next_action_date: string },
  today = todayInBangkok(),
): Due {
  if (!isWorked(row)) return "none";
  const day = isoDay(row.next_action_date);
  if (!day) return "none";
  return day < today ? "overdue" : day === today ? "today" : "upcoming";
}

const DUE_ORDER: Record<Due, number> = { overdue: 0, today: 1, upcoming: 2, none: 3 };

/** Open leads first; among them overdue, then today, then upcoming by date, then undated;
 * closed leads last, except one carrying the reply to a repeat enquiry, which is work. The
 * order the day's work is done in. */
export function byDue<T extends { stage: string; next_action?: string; next_action_date: string }>(
  rows: T[],
  today = todayInBangkok(),
): T[] {
  return [...rows].sort((a, b) => {
    const closed = Number(!isWorked(a)) - Number(!isWorked(b));
    if (closed) return closed;
    // A lead still at new has had no answer yet, so it leads the list whatever its date
    // (Paul, 07/12/2026), as it leads Today.
    const fresh = Number(stageOf(b.stage) === "new") - Number(stageOf(a.stage) === "new");
    if (fresh) return fresh;
    const due = DUE_ORDER[dueOf(a, today)] - DUE_ORDER[dueOf(b, today)];
    if (due) return due;
    return (isoDay(a.next_action_date) ?? "9999").localeCompare(isoDay(b.next_action_date) ?? "9999");
  });
}

export type Gaps = {
  /** The step the lead is short of, or null when nothing is missing or the lead is closed. */
  step: string | null;
  missing: string[];
};

function label(spec: RecordSpec, key: string): string {
  return spec.fields.find((field) => field.key === key)?.label ?? key;
}

function blank(row: Record<string, string | undefined>, key: string): boolean {
  return !(row[key] ?? "").trim();
}

function gaps(
  spec: RecordSpec,
  row: Record<string, string | undefined>,
  steps: { step: string; keys: string[]; extra?: string[] }[],
): Gaps {
  if (isClosed(row.stage ?? "")) return { step: null, missing: [] };
  for (const { step, keys, extra = [] } of steps) {
    const missing = [...keys.filter((key) => blank(row, key)).map((key) => label(spec, key)), ...extra];
    if (missing.length) return { step, missing };
  }
  return { step: null, missing: [] };
}

/** An owner lead. `properties` is how many pool rows or site houses it is linked to. With its
 * Contact, the way to reach them is read from the Contact, which holds it once there is one;
 * without one, from the lead's own email, LINE ID, contact info or LINE account, as the CRM
 * README's "Minimum data" says. */
export function ownerGaps(lead: OwnerLead, properties: number, contact: Contact | null = null): Gaps {
  const row = lead as unknown as Record<string, string | undefined>;
  const reachable = contact
    ? ["email", "phone", "line_id", "line_user_id", "contact_notes"].some((key) => !blank(contact as unknown as Record<string, string>, key))
    : ["email", "line_id", "contact_info", "line_user_id"].some((key) => !blank(row, key));
  const reach = reachable ? [] : ["a way to reach them"];
  const property =
    properties === 0 && (blank(row, "property_type") || blank(row, "area")) ? ["a property"] : [];
  return gaps(OWNER, row, [
    {
      step: "to work",
      keys: [
        "name", "type", "origin", "source", "received_date", "tier_target", "assigned_to",
        ...(isResting(lead) ? [] : ["next_action", "next_action_date"]),
      ],
      extra: [...reach, ...property],
    },
    {
      step: "to propose",
      keys: ["icp", "entry_ask", "property_type", "qualification", "est_monthly_revenue_thb"],
    },
  ]);
}

/** What a guest lead lacks to be answered on the channel it is on, or null. Email needs the
 * address and LINE an ID or a LINE account. Phone needs the number; a WhatsApp chat is answered
 * from Drafts without one, and WhatsApp can withhold it, so that is never short of one. With no main channel yet, how the guest
 * wrote in decides (Paul, 29/12/2026: "cant find guest email on this page"). */
export function guestReachGap(row: Record<string, string | undefined>): string | null {
  const channel = ((row.main_channel ?? "").trim() || (row.contact_channel ?? "").trim()).toLowerCase();
  if (/\bemail\b/.test(channel)) return blank(row, "email") ? "their email address" : null;
  if (/^line\b/.test(channel)) return blank(row, "line_id") && blank(row, "line_user_id") ? "their LINE ID" : null;
  if (channel === "phone") return blank(row, "phone") ? "their phone number" : null;
  return null;
}

/** A guest lead. */
export function renterGaps(lead: Lead): Gaps {
  const row = lead as unknown as Record<string, string | undefined>;
  const dates = blank(row, "dates_requested") && blank(row, "nights") ? ["dates or nights"] : [];
  const reach = guestReachGap(row);
  return gaps(RENTER, row, [
    {
      step: "to work",
      keys: ["name", "contact_channel", "owner", "next_action", "next_action_date"],
      extra: reach ? [reach] : [],
    },
    { step: "to source", keys: ["guests", "area_wanted", "budget_thb"], extra: dates },
  ]);
}
