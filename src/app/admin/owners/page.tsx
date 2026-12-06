import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { matchesFilters, RecordList } from "@/components/admin/record-list";
import { DueFlag, GapsCell } from "@/components/admin/readiness";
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
  await requireSession();
  const params = await searchParams;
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
  const ordered = byDue(leads).filter((lead) => inView(lead, view, today));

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
          render: (row) => {
            const houses = housesOfOwner(row.lead_id, pool);
            const lead = byId.get(row.lead_id)!;
            return <GapsCell gaps={ownerGaps(lead, houses.pool.length + houses.site.length, contactOfLead(lead, contacts))} />;
          },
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
            leads.filter((lead) => matchesFilters(OWNER, lead as unknown as Record<string, string>, active)),
            today,
          )}
          params={active}
        />
      }
      keep={view === "all" ? {} : { [VIEW_PARAM]: view }}
      headerLinks={
        <Link href={ADMIN_OWNER_BOARD} className="text-sm text-primary hover:underline">
          See as a board
        </Link>
      }
      blurb="In the order to work them: overdue first, then due today, then by date. Missing is what a lead lacks before it can be worked, then before a proposal."
    />
  );
}
