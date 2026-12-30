import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { ReachThem } from "@/components/admin/reach-them";
import { reachOf } from "@/lib/admin/reach";
import { PeopleTabs } from "@/components/admin/people-tabs";
import { RecordList } from "@/components/admin/record-list";
import { ADMIN_PARTNERS, ADMIN_REGISTRATIONS, adminPartnerPath } from "@/lib/admin/routes";
import { PARTNER } from "@/lib/admin/records";
import { contactOfLead, readContactsIfAny, readPartners, readRegistrations, storeProblem } from "@/lib/admin/store";
import type { Partner, Registration } from "@/lib/admin/types";

/**
 * The Partner Referral Programme: every agent or agency in partners.csv, with how many
 * properties each has registered. The terms are service-model.md's.
 */

export const dynamic = "force-dynamic";

export default async function PartnersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const active: Record<string, string> = {};
  for (const { key } of PARTNER.filters ?? []) {
    const value = params[key];
    if (typeof value === "string" && value) active[key] = value;
  }

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let partners: Partner[];
  let registrations: Registration[];
  try {
    partners = await readPartners();
    registrations = await readRegistrations();
  } catch (error) {
    return <Problem>{error instanceof Error ? error.message : `Could not read ${PARTNER.file}.`}</Problem>;
  }

  // Without the contacts a linked partner is read from its own cells.
  const contacts = await readContactsIfAny().catch(() => []);

  return (
    <>
      <PeopleTabs current={ADMIN_PARTNERS} />
      <RecordList
        spec={PARTNER}
        rows={partners as unknown as Record<string, string>[]}
        pathFor={adminPartnerPath}
        active={active}
        blurb="No registration is accepted before the partner agreement is signed."
        cellFor={{ name: (row) => shownName(row), main_channel: (row) => <ReachThem line reach={reachOf(row, { contact: contactOfLead(row as unknown as Partner, contacts) })} /> }}
        extraColumns={registrations.length === 0 ? [] : [
          {
            label: "Registrations",
            render: (row) => {
              const count = registrations.filter((item) => item.partner_id === row.partner_id).length;
              return count ? String(count) : <span className="text-muted">none</span>;
            },
          },
        ]}
      />
      <p className="mt-4 text-sm">
        <Link href={ADMIN_REGISTRATIONS} className="font-semibold text-primary hover:underline">
          Every registration
        </Link>
      </p>
    </>
  );
}
