import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { adminRegistrationPath } from "@/lib/admin/routes";
import { REGISTRATION } from "@/lib/admin/records";
import { commissionEnds, ownerSigned, registrationStatus, signBy, unusableDate } from "@/lib/admin/registrations";
import { readRegistrations, storeProblem } from "@/lib/admin/store";
import { todayInBangkok } from "@/lib/cleaning/document";
import type { Registration } from "@/lib/admin/types";

/**
 * Every property a partner registered. The owner must sign within 90 days of registration,
 * and the commission runs 12 months from signature; both dates are worked out here from the
 * two the record holds.
 */

export const dynamic = "force-dynamic";

export default async function RegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const active: Record<string, string> = {};
  for (const { key } of REGISTRATION.filters ?? []) {
    const value = params[key];
    if (typeof value === "string" && value) active[key] = value;
  }

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let registrations: Registration[];
  try {
    registrations = await readRegistrations();
  } catch (error) {
    return <Problem>{error instanceof Error ? error.message : `Could not read ${REGISTRATION.file}.`}</Problem>;
  }
  const today = todayInBangkok();
  const byId = new Map(registrations.map((row) => [row.registration_id, row]));

  return (
    <RecordList
      spec={REGISTRATION}
      rows={registrations as unknown as Record<string, string>[]}
      pathFor={adminRegistrationPath}
      active={active}
      blurb="Add one from the partner's page. A property already in the pool or on an owner lead when it was registered is not eligible."
      extraColumns={[
        {
          label: "Sign by",
          render: (row) => {
            const registration = byId.get(row.registration_id)!;
            const date = signBy(registration);
            if (!date) return <span className="text-muted">{unusableDate(registration.registered_date)}</span>;
            const open = ["pending", "accepted"].includes(registrationStatus(registration));
            return open && date < today ? (
              <span className="font-semibold text-deep-red">{date}, passed: mark it lapsed</span>
            ) : (
              date
            );
          },
        },
        {
          label: "Commission ends",
          render: (row) => {
            const registration = byId.get(row.registration_id)!;
            return (
              commissionEnds(registration) ?? (
                <span className="text-muted">
                  {ownerSigned(registration) ? unusableDate(registration.signed_date) : "not signed"}
                </span>
              )
            );
          },
        },
      ]}
    />
  );
}
