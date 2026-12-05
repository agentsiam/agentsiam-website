import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { DueFlag, GapsCell } from "@/components/admin/readiness";
import { housesOfOwner } from "@/lib/admin/house-links";
import { byDue, dueOf, ownerGaps } from "@/lib/admin/readiness";
import { adminOwnerPath } from "@/lib/admin/routes";
import { OWNER } from "@/lib/admin/records";
import { readOwnerLeads, readProperties, storeProblem } from "@/lib/admin/store";
import type { OwnerLead } from "@/lib/admin/types";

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
  const byId = new Map(leads.map((lead) => [lead.lead_id, lead]));
  const ordered = byDue(leads);

  return (
    <RecordList
      spec={OWNER}
      rows={ordered as unknown as Record<string, string>[]}
      extraColumns={[
        {
          label: "Due",
          render: (row) => <DueFlag due={dueOf(byId.get(row.lead_id)!)} date={row.next_action_date} />,
        },
        {
          label: "Missing",
          render: (row) => {
            const houses = housesOfOwner(row.lead_id, pool);
            return <GapsCell gaps={ownerGaps(byId.get(row.lead_id)!, houses.pool.length + houses.site.length)} />;
          },
        },
      ]}
      pathFor={adminOwnerPath}
      active={active}
      blurb="In the order to work them: overdue first, then due today, then by date. Missing is what a lead lacks before it can be worked, then before a proposal."
    />
  );
}
