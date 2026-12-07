import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { matchesFilters, RecordList } from "@/components/admin/record-list";
import { DueFlag, GapsCell } from "@/components/admin/readiness";
import { ChannelTag, MINE_PARAM, MineSwitch, OwnerTag, readMine } from "@/components/admin/mine-switch";
import { NextAction } from "@/components/admin/next-action";
import { StagePill } from "@/components/admin/stage-pill";
import { ViewTabs } from "@/components/admin/view-tabs";
import { todayInBangkok } from "@/lib/cleaning/document";
import { housesOfOwner } from "@/lib/admin/house-links";
import { byDue, ownerGaps } from "@/lib/admin/readiness";
import { ADMIN_OWNER_BOARD, adminOwnerPath } from "@/lib/admin/routes";
import { OWNER } from "@/lib/admin/records";
import { contactOfLead, readContactsIfAny, readOwnerLeads, readProperties, storeProblem } from "@/lib/admin/store";
import type { OwnerLead } from "@/lib/admin/types";
import { inView, readView, VIEW_PARAM, viewCounts } from "@/lib/admin/views";

/**
 * The owner pipeline: every row of leads.csv.
 *
 * Dynamic on every request, like the renter list. A cached pipeline would show a stage
 * somebody has already moved on from, and this page exists to be read before the day's
 * calls.
 */

export const dynamic = "force-dynamic";

export default async function OwnersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const mine = readMine(params[MINE_PARAM]);
  const table = params.layout === "table";
  const active: Record<string, string> = {};
  for (const { key } of OWNER.filters ?? []) {
    const value = params[key];
    if (typeof value === "string" && value) active[key] = value;
  }
  const view = readView(params[VIEW_PARAM]);

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let leads: OwnerLead[];
  try {
    leads = await readOwnerLeads();
  } catch (error) {
    return (
      <Problem>{error instanceof Error ? error.message : `Could not read ${OWNER.file}.`}</Problem>
    );
  }

  // The pool says which leads already have a property, which is half of one gap. A failed
  // read costs only that: the list is still the record.
  const pool = await readProperties().catch(() => []);
  // The same for the contacts: without them a linked lead is read from its own cells.
  const contacts = await readContactsIfAny().catch(() => []);
  const byId = new Map(leads.map((lead) => [lead.lead_id, lead]));
  const today = todayInBangkok();
  const ordered = byDue(leads).filter(
    (lead) => inView(lead, view, today) && (!mine || lead.assigned_to === session.who),
  );
  // What every link on the page carries, so switching one thing keeps the others.
  const kept: Record<string, string> = {
    ...(view === "all" ? {} : { [VIEW_PARAM]: view }),
    ...(mine ? { [MINE_PARAM]: "1" } : {}),
  };
  const hrefWith = (extra: Record<string, string>) => {
    const text = new URLSearchParams({ ...active, ...kept, ...extra }).toString();
    return text ? `?${text}` : "?";
  };
  const missingOf = (lead: OwnerLead) => {
    const houses = housesOfOwner(lead.lead_id, pool);
    return ownerGaps(lead, houses.pool.length + houses.site.length, contactOfLead(lead, contacts));
  };

  return (
    <RecordList
      spec={OWNER}
      rows={ordered as unknown as Record<string, string>[]}
      extraColumns={[
        {
          label: "Due",
          render: (row) => <DueFlag row={byId.get(row.lead_id)!} />,
        },
        {
          label: "Missing",
          render: (row) => <GapsCell gaps={missingOf(byId.get(row.lead_id)!)} />,
        },
      ]}
      pathFor={adminOwnerPath}
      active={active}
      total={leads.length}
      // Counted over the leads the filters let through, so a tab's number is what it opens.
      tabs={
        <ViewTabs
          current={view}
          counts={viewCounts(
            leads.filter(
              (lead) =>
                matchesFilters(OWNER, lead as unknown as Record<string, string>, active) &&
                (!mine || lead.assigned_to === session.who),
            ),
            today,
          )}
          params={{ ...active, ...(mine ? { [MINE_PARAM]: "1" } : {}), ...(table ? { layout: "table" } : {}) }}
        />
      }
      switcher={
        <MineSwitch
          mine={mine}
          who={session.who}
          params={{ ...active, ...(view === "all" ? {} : { [VIEW_PARAM]: view }), ...(table ? { layout: "table" } : {}) }}
        />
      }
      keep={{ ...kept, ...(table ? { layout: "table" } : {}) }}
      layout={{ table, rowsHref: hrefWith({}), tableHref: hrefWith({ layout: "table" }) }}
      rowView={(row) => {
        const lead = byId.get(row.lead_id)!;
        return (
          <div className="grid gap-2 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,11rem)] sm:gap-4">
            <div className="min-w-0">
              <Link href={adminOwnerPath(lead.lead_id)} className="font-semibold text-primary hover:underline">
                {lead.lead_id}
              </Link>{" "}
              <span className="text-text">{lead.name || <span className="text-muted">no name</span>}</span>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <StagePill stage={lead.stage} />
                <OwnerTag owner={lead.assigned_to ?? ""} />
                <ChannelTag channel={lead.main_channel ?? ""} />
              </div>
            </div>
            <div className="min-w-0 text-sm">
              {lead.next_action ? (
                <NextAction text={lead.next_action} />
              ) : (
                <p className="text-deep-gold">No next action written.</p>
              )}
              <p className="mt-0.5 text-xs text-muted">
                {[lead.property_type, lead.area].filter(Boolean).join(", ") || "property and area not recorded"}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm sm:flex-col">
              <DueFlag row={lead} />
              <GapsCell gaps={missingOf(lead)} />
            </div>
          </div>
        );
      }}
      headerLinks={
        <Link href={ADMIN_OWNER_BOARD} className="text-sm text-primary hover:underline">
          See as a board
        </Link>
      }
      blurb="In the order to work them: overdue first, then due today, then by date. Missing is what a lead lacks before it can be worked, then before a proposal."
    />
  );
}
