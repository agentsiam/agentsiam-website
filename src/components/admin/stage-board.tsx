import { BoardNotice } from "@/components/admin/stage-move";
import { StagePill } from "@/components/admin/stage-pill";
import { dueOf } from "@/lib/admin/readiness";
import type { StageGuideRow } from "@/lib/admin/stage-guide";

type BoardRow = { lead_id: string; stage: string; next_action_date: string };

/**
 * A lead file as columns, one per stage in the CRM README's order, each with its count and how many
 * are overdue. The owner board and the guest lead board are both this, with their own cards.
 *
 * A stage the file holds and the README does not list gets a column of its own at the end, so no
 * lead disappears from the board for being spelled differently.
 */
export function StageBoard<Row extends BoardRow>({
  stages,
  leads,
  today,
  guide = [],
  card,
}: {
  /** The columns to draw, whether or not a lead is in them. */
  stages: readonly string[];
  /** In the order each column lists them. */
  leads: Row[];
  today: string;
  /** What each stage means, from the CRM README. Left out where its words do not fit the leads. */
  guide?: StageGuideRow[];
  card: (lead: Row) => React.ReactNode;
}) {
  const words = new Map(guide.map((row) => [row.stage, row]));
  const known = new Set(stages);
  const other = Array.from(new Set(leads.map((lead) => lead.stage.trim()).filter((stage) => !known.has(stage))));
  const columns = [...stages, ...other].map((stage) => ({
    stage,
    leads: leads.filter((lead) => lead.stage.trim() === stage),
  }));

  return (
    <>
      {/* `relative` keeps each card's hidden label for a screen reader inside this scroll.
          Without it the labels escape it and make the whole page as wide as the board on a
          phone, which puts the Find box and the saved notice off the screen. */}
      <div className="relative mt-6 overflow-x-auto overscroll-x-contain pb-3">
        <ol className="flex min-w-max gap-3">
          {columns.map(({ stage, leads: inStage }) => {
            const overdue = inStage.filter((lead) => dueOf(lead, today) === "overdue").length;
            const says = words.get(stage);
            return (
              <li key={stage || "none"} className="w-64 shrink-0 rounded-panel border border-hairline bg-surface-2/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
                    {stage ? <StagePill stage={stage} /> : <span className="text-muted">no stage</span>}
                    <span className="text-muted">{inStage.length}</span>
                  </h2>
                  {overdue > 0 ? (
                    <span className="text-[0.76rem] font-semibold text-deep-red">{overdue} overdue</span>
                  ) : null}
                </div>
                {says ? (
                  <p className="mt-1.5 text-[0.76rem] leading-snug text-muted" title={`Exit criteria: ${says.exit}`}>
                    {says.means}
                  </p>
                ) : !known.has(stage) ? (
                  <p className="mt-1.5 text-[0.76rem] leading-snug text-deep-gold">Not a stage the CRM README lists.</p>
                ) : null}
                {inStage.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">None.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {inStage.map((lead) => (
                      <li key={lead.lead_id} className="rounded-box border border-hairline bg-bg p-3 text-sm">
                        {card(lead)}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <BoardNotice />
    </>
  );
}
