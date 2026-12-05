import type { Due, Gaps } from "@/lib/admin/readiness";

/**
 * Whether a lead's next action is due, and what it is still missing, in the design
 * system's verdict washes: red for overdue, gold for due today or for missing data.
 */

const DUE_TEXT: Record<Due, string> = {
  overdue: "Overdue",
  today: "Due today",
  upcoming: "",
  none: "",
};

const DUE_TONE: Record<Due, string> = {
  overdue: "bg-wash-red text-deep-red",
  today: "bg-wash-gold text-deep-gold",
  upcoming: "",
  none: "",
};

export function DueFlag({ due, date }: { due: Due; date: string }) {
  if (!DUE_TEXT[due]) return date ? <span className="text-xs">{date}</span> : <span className="text-muted">no date</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${DUE_TONE[due]}`}>
        {DUE_TEXT[due]}
      </span>
      <span className="text-xs">{date}</span>
    </span>
  );
}

/** One cell for a list: what is missing for the next step, or that nothing is. */
export function GapsCell({ gaps }: { gaps: Gaps }) {
  if (!gaps.step) return <span className="text-muted">nothing</span>;
  return (
    <span className="text-xs">
      <span className="font-semibold text-deep-gold">{gaps.step}:</span> {gaps.missing.join(", ")}
    </span>
  );
}

/** The panel at the head of a lead's page. Nothing is drawn when nothing is missing. */
export function GapsPanel({ gaps, due }: { gaps: Gaps; due: Due }) {
  if (!gaps.step && due !== "overdue" && due !== "today") return null;
  return (
    <div className="mt-4 rounded-panel border border-hairline bg-wash-gold p-4 text-sm text-deep-gold">
      {due === "overdue" ? <p className="font-semibold">The next action is overdue.</p> : null}
      {due === "today" ? <p className="font-semibold">The next action is due today.</p> : null}
      {gaps.step ? (
        <p className={due === "overdue" || due === "today" ? "mt-1" : ""}>
          Missing {gaps.step}: {gaps.missing.join(", ")}.
        </p>
      ) : null}
    </div>
  );
}
