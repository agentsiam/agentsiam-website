import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { ChannelTag } from "@/components/admin/mine-switch";
import { RecordList } from "@/components/admin/record-list";
import { ADMIN_REGISTRATIONS, adminPartnerPath } from "@/lib/admin/routes";
import { PARTNER } from "@/lib/admin/records";
import { readPartners, readRegistrations, storeProblem } from "@/lib/admin/store";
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

  return (
    <>
      <RecordList
        spec={PARTNER}
        rows={partners as unknown as Record<string, string>[]}
        pathFor={adminPartnerPath}
        active={active}
        blurb="No registration is accepted before the partner agreement is signed."
        cellFor={{ name: (row) => shownName(row), main_channel: (row) => <ChannelTag channel={row.main_channel ?? ""} /> }}
        extraColumns={[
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
