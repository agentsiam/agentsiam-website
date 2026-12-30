import { todayInBangkok } from "@/lib/cleaning/document";
import { dueOf, dueWords, lacksNextStep, type Due, type Gaps } from "@/lib/admin/readiness";
import { proseDates } from "@/lib/admin/dates";

/**
 * Whether a lead's next action is due, and what it is still missing, in the design
 * system's verdict washes: red for overdue, gold for due today, for a lead with no next step
 * and for missing data.
 */

type NextStepRow = { stage: string; next_action?: string; next_action_date: string; tier_target?: string };

const PILL = "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold";

/**
 * One cell for a list: how far off the next action is, in words, with the date under it.
 *
 * An open lead with no next action or no date for it says so in gold rather than showing a
 * blank: the CRM README calls it a dropped lead, and a blank cell is exactly how one hides.
 */
export function DueFlag({ row, today = todayInBangkok() }: { row: NextStepRow; today?: string }) {
  const due = dueOf(row, today);
  const words = dueWords(due, row.next_action_date, today);
  const date = proseDates(row.next_action_date ?? "");
  const noAction = !(row.next_action ?? "").trim();

  if (due === "overdue" || due === "today") {
    return (
      <span className="flex flex-col items-start gap-1">
        <span className={`${PILL} ${due === "overdue" ? "bg-wash-red text-deep-red" : "bg-wash-gold text-deep-gold"}`}>
          {due === "overdue" ? words.charAt(0).toUpperCase() + words.slice(1) : "Due today"}
        </span>
        <span className="text-xs">{date}</span>
        {noAction ? <span className="text-xs text-deep-gold">no action written</span> : null}
      </span>
    );
  }

  if (lacksNextStep(row)) {
    return (
      <span className="flex flex-col items-start gap-1">
        <span className={`${PILL} bg-wash-gold text-deep-gold`}>No next step</span>
        {date ? <span className="text-xs">{date}</span> : null}
      </span>
    );
  }

  if (!date) return null;
  return (
    <span className="flex flex-col items-start gap-0.5">
      <span className="whitespace-nowrap text-xs">{date}</span>
      {words ? <span className="whitespace-nowrap text-xs text-muted">{words}</span> : null}
    </span>
  );
}

/** Past this many, a list says how many are missing and the lead's page says which. */
const NAMED = 2;

/** One cell for a list: what is missing for the next step, or that nothing is. */
export function GapsCell({ gaps }: { gaps: Gaps }) {
  if (!gaps.step) return <span className="text-muted">nothing</span>;
  return (
    <span className="text-xs" title={gaps.missing.join(", ")}>
      <span className="font-semibold text-deep-gold">{gaps.step}:</span>{" "}
      {gaps.missing.length > NAMED ? `${gaps.missing.length} missing` : gaps.missing.join(", ")}
    </span>
  );
}

/** The panel at the head of a lead's page. Nothing is drawn when nothing is missing. */
export function GapsPanel({ gaps, row }: { gaps: Gaps; row: NextStepRow }) {
  const due: Due = dueOf(row);
  const dropped = lacksNextStep(row) && due !== "overdue" && due !== "today";
  if (!gaps.step && due !== "overdue" && due !== "today" && !dropped) return null;
  const lines = [
    due === "overdue" ? `The next action is ${dueWords(due, row.next_action_date)}.` : "",
    due === "today" ? "The next action is due today." : "",
    dropped ? "There is no next step. A lead with no next action and no date is a lead you have dropped." : "",
  ].filter(Boolean);
  return (
    <p className="mt-4 rounded-box bg-wash-gold px-4 py-2.5 text-sm text-deep-gold">
      {lines.map((line) => (
        <span key={line} className="font-semibold">
          {line}{" "}
        </span>
      ))}
      {gaps.step ? `Missing ${gaps.step}: ${gaps.missing.join(", ")}.` : null}
    </p>
  );
}
