import { dueOf, isClosed, lacksNextStep } from "./readiness";

/**
 * The saved views over a lead list, as tabs: the same rows, cut the ways a day's work asks
 * for them. "All" is the default, so a list opened without a view is the list it always was.
 * Each view is a rule on the row as the file holds it, never a stored flag, so a lead moves
 * between views the moment its row changes.
 */

export const LEAD_VIEWS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "due", label: "Due now" },
  { key: "no-step", label: "No next step" },
  { key: "nurture", label: "Nurture" },
  { key: "closed", label: "Closed" },
] as const;

export type LeadView = (typeof LEAD_VIEWS)[number]["key"];

export const VIEW_PARAM = "view";

/** The view in the address, or the one the list opens on. */
export function readView(value: string | string[] | undefined, opensOn: LeadView = "all"): LeadView {
  return LEAD_VIEWS.find((view) => view.key === value)?.key ?? opensOn;
}

type ViewRow = { stage: string; next_action?: string; next_action_date: string; tier_target?: string };

/** Whether a lead belongs in a view, judged on the day it is in Chiang Mai. */
export function inView(row: ViewRow, view: LeadView, today: string): boolean {
  const stage = row.stage.trim();
  switch (view) {
    case "all":
      return true;
    case "open":
      return !isClosed(stage);
    case "due": {
      const due = dueOf(row, today);
      return due === "overdue" || due === "today";
    }
    case "no-step":
      return lacksNextStep(row);
    case "nurture":
      return stage === "nurture";
    case "closed":
      return isClosed(stage);
  }
}

/** How many rows each view holds, for the counts on the tabs. */
export function viewCounts(rows: ViewRow[], today: string): Record<LeadView, number> {
  const counts = Object.fromEntries(LEAD_VIEWS.map((view) => [view.key, 0])) as Record<LeadView, number>;
  for (const row of rows) for (const view of LEAD_VIEWS) if (inView(row, view.key, today)) counts[view.key] += 1;
  return counts;
}
