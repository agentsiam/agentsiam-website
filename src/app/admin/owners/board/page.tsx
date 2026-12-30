import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { DueFlag } from "@/components/admin/readiness";
import { BoardNotice, StageMove } from "@/components/admin/stage-move";
import { StagePill } from "@/components/admin/stage-pill";
import { todayInBangkok } from "@/lib/cleaning/document";
import { agoWords } from "@/lib/admin/dates";
import { byDue, dueOf, goalOf, isClosed, isoDay, type OwnerGoal } from "@/lib/admin/readiness";
import { ADMIN_OWNER_BOARD, ADMIN_OWNERS, adminOwnerPath, NEW_RECORD } from "@/lib/admin/routes";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { OWNER } from "@/lib/admin/records";
import { readOwnerLeads, readProperties, readStageGuide, storeProblem } from "@/lib/admin/store";
import { OWNER_LOST_REASONS, OWNER_STAGES, type OwnerLead } from "@/lib/admin/types";

/**
 * The owner pipeline as a board: one column per stage, in the CRM README's order, each lead a
 * card with what decides the next call. It opens on S3, the management pipeline; S7 and every lead
 * are one click away. The same rows as the list, read the same way on every
 * request; the list is for filtering and the board is for seeing where the pipeline stands.
 *
 * A card moves to another stage from the board itself, through the same route and the same
 * stage rule as the form. A stage the file holds and the README does not list gets a column
 * of its own at the end, so no lead disappears from the board for being spelled differently.
 */

export const dynamic = "force-dynamic";

function lastContact(lead: OwnerLead, today: string): string {
  const day = isoDay(lead.last_contact_date);
  // A day after today reads as in the future, not as today.
  const ago = day ? agoWords(day, today) : "";
  return ago ? `Last contact ${ago}` : "No contact recorded";
}

function Card({ lead, today, houses }: { lead: OwnerLead; today: string; houses: string[] }) {
  const icp = lead.icp || (lead.icp_suggested ? `${lead.icp_suggested} (suggested)` : "");
  return (
    <li className="rounded-box border border-hairline bg-bg p-3 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <Link href={adminOwnerPath(lead.lead_id)} className="font-semibold text-primary hover:underline">
          {lead.lead_id}
        </Link>
        {lead.qualification ? (
          <span
            title="Grade"
            className="rounded-full bg-surface-2 px-2 py-0.5 text-[0.76rem] font-semibold text-text"
          >
            Grade {lead.qualification}
          </span>
        ) : null}
      </div>
      <p className="mt-0.5 font-medium text-text">{shownName(lead) || <span className="text-muted">no name</span>}</p>
      {icp ? <p className="text-xs text-muted">{icp}</p> : null}
      <div className="mt-2">
        <DueFlag row={lead} today={today} />
      </div>
      {lead.next_action ? <p className="mt-1 line-clamp-3 text-xs text-text">{lead.next_action}</p> : null}
      <p className="mt-1.5 text-xs text-muted">{lastContact(lead, today)}</p>
      <StageMove
        id={lead.lead_id}
        stage={lead.stage.trim()}
        stages={OWNER_STAGES}
        lostReasons={OWNER_LOST_REASONS}
        nextDate={isoDay(lead.next_action_date) ?? ""}
        houses={houses}
        cells={{ stage: lead.stage, next_action_date: lead.next_action_date, lost_reason: lead.lost_reason }}
      />
    </li>
  );
}

const GOALS: { key: OwnerGoal | "all"; label: string; counts: string }[] = [
  { key: "S3", label: "S3, management", counts: "Counts towards houses signed." },
  { key: "S7", label: "S7, renter introduction", counts: "Counts towards lets agreed. No date is needed until a guest wants the house." },
  { key: "all", label: "All", counts: "" },
];

export default async function OwnerBoardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession(ADMIN_OWNER_BOARD);
  const asked = (await searchParams).goal;
  const goal = GOALS.find((entry) => entry.key === asked) ?? GOALS[0];

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let leads: OwnerLead[];
  try {
    leads = await readOwnerLeads();
  } catch (error) {
    return <Problem>{error instanceof Error ? error.message : `Could not read ${OWNER.file}.`}</Problem>;
  }
  const guide = new Map((await readStageGuide()).map((row) => [row.stage, row]));
  const today = todayInBangkok();

  // The houses each owner still has in the pool, said when their lead is moved to lost. A failed
  // read costs that line, never the board.
  const housesOf = new Map<string, string[]>();
  for (const row of await readProperties().catch(() => [])) {
    const owner = (row.owner_lead_id ?? "").trim();
    if (owner && !isClosedHouse(row)) housesOf.set(owner, [...(housesOf.get(owner) ?? []), row.property_id]);
  }

  const openWith = (key: OwnerGoal | "all") =>
    leads.filter((lead) => !isClosed(lead.stage) && (key === "all" || goalOf(lead) === key)).length;
  const noGoal = leads.filter((lead) => !isClosed(lead.stage) && !goalOf(lead)).length;
  const shown = goal.key === "all" ? leads : leads.filter((lead) => goalOf(lead) === goal.key);

  const known = new Set<string>(OWNER_STAGES);
  const other = Array.from(new Set(shown.map((lead) => lead.stage.trim()).filter((stage) => !known.has(stage))));
  const columns = [...OWNER_STAGES, ...other].map((stage) => ({
    stage,
    leads: byDue(shown.filter((lead) => lead.stage.trim() === stage)),
  }));

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1>Owner pipeline</h1>
        <div className="flex items-center gap-3">
          <Link href={ADMIN_OWNERS} className="text-sm text-primary hover:underline">
            See as a list
          </Link>
          <Link
            href={adminOwnerPath(NEW_RECORD)}
            className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
          >
            Add an owner lead
          </Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">
        {goal.counts} Move a card from here; open it to change anything else.
      </p>
      <nav aria-label="Goal" className="mt-4 flex flex-wrap gap-2 text-sm">
        {GOALS.map((entry) => (
          <Link
            key={entry.key}
            href={entry.key === "S3" ? ADMIN_OWNER_BOARD : `${ADMIN_OWNER_BOARD}?goal=${entry.key}`}
            aria-current={entry.key === goal.key ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 font-semibold ${
              entry.key === goal.key ? "bg-ink text-bg" : "border border-hairline bg-bg text-text hover:bg-surface-2"
            }`}
          >
            {entry.label} <span className="font-normal">({openWith(entry.key)} open)</span>
          </Link>
        ))}
      </nav>
      {noGoal > 0 ? (
        <p className="mt-3 text-sm text-deep-gold">
          {noGoal === 1 ? "1 open lead has" : `${noGoal} open leads have`} no goal yet. Under All, open it and set its
          Service target to S3 or S7.
        </p>
      ) : null}

      {/* `relative` keeps each card's hidden label for a screen reader inside this scroll.
          Without it the labels escape it and make the whole page as wide as the board on a
          phone, which puts the Find box and the saved notice off the screen. */}
      <div className="relative mt-6 overflow-x-auto overscroll-x-contain pb-3">
        <ol className="flex min-w-max gap-3">
          {columns.map(({ stage, leads: inStage }) => {
            const overdue = inStage.filter((lead) => dueOf(lead, today) === "overdue").length;
            const words = guide.get(stage);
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
                {words ? (
                  <p className="mt-1.5 text-[0.76rem] leading-snug text-muted" title={`Exit criteria: ${words.exit}`}>
                    {words.means}
                  </p>
                ) : !known.has(stage) ? (
                  <p className="mt-1.5 text-[0.76rem] leading-snug text-deep-gold">Not a stage the CRM README lists.</p>
                ) : null}
                {inStage.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">None.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {inStage.map((lead) => (
                      <Card key={lead.lead_id} lead={lead} today={today} houses={housesOf.get(lead.lead_id) ?? []} />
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
