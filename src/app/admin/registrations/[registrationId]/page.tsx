import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { emptyRow } from "@/lib/admin/empty";
import {
  ADMIN_REGISTRATIONS,
  adminOwnerPath,
  adminPartnerPath,
  adminPropertyPath,
  adminRegistrationPath,
  NEW_RECORD,
} from "@/lib/admin/routes";
import { REGISTRATION } from "@/lib/admin/records";
import { isRealDay } from "@/lib/admin/dates";
import {
  acceptanceShortfall,
  commissionEnds,
  ownerSigned,
  precheckMatches,
  signBy,
  unusableDate,
} from "@/lib/admin/registrations";
import {
  PARTNER_ID,
  PROPERTY_ID,
  readOwnerLead,
  readOwnerLeads,
  readPartner,
  readProperties,
  readProperty,
  readRegistrations,
  REGISTRATION_ID,
  storeProblem,
} from "@/lib/admin/store";
import type { Registration } from "@/lib/admin/types";

/**
 * One registration, with what the pre-check needs beside it: anything in the pool, the owner
 * leads or the other registrations that might be the same property. Whether it is the same
 * property is a person's call, so the page shows candidates and decides nothing.
 */

export const dynamic = "force-dynamic";

const KIND_LABEL = { property: "Pool", owner: "Owner lead", registration: "Registration" } as const;

export default async function RegistrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ registrationId: string }>;
  searchParams: Promise<{ partner?: string; property?: string }>;
}) {
  await requireSession();
  const { registrationId } = await params;
  const isNew = registrationId === NEW_RECORD;
  if (!isNew && !REGISTRATION_ID.test(registrationId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values = emptyRow(REGISTRATION);
  const query = await searchParams;
  const fromPartner = query.partner ?? "";
  const fromProperty = query.property ?? "";
  if (isNew) {
    values = { ...values, status: "pending", partner_id: PARTNER_ID.test(fromPartner) ? fromPartner : "" };
    // Registered from a house the partner supplied, on their page: the pool row already names
    // the house and its owner, so the form opens with them instead of having them typed again.
    // The owner comes from the row's owner lead, because a pool house's owner is named there
    // and never on the pool row itself, which is how the pre-check reads it too. The address is
    // not prefilled at all: no column of a pool row is an address, and the address on a
    // registration is the one the partner gave.
    const row = PROPERTY_ID.test(fromProperty) ? await readProperty(fromProperty).catch(() => null) : null;
    if (row) {
      values = { ...values, property_id: row.property_id };
      const ownerLeadId = (row.owner_lead_id ?? "").trim();
      const owner = ownerLeadId ? await readOwnerLead(ownerLeadId).catch(() => null) : null;
      // Both values come from the lead that was actually found, never from the ID on the row
      // alone. A row still naming a lead that has gone would otherwise open a form the save
      // refuses, and the person would have to clear a field this page had filled for them.
      if (owner) {
        values = { ...values, owner_lead_id: owner.lead_id };
        if (owner.name.trim()) values = { ...values, owner_name: owner.name.trim() };
      }
    }
  }

  const all = await readRegistrations().catch(() => [] as Registration[]);
  if (!isNew) {
    const row = all.find((item) => item.registration_id === registrationId);
    if (!row) notFound();
    values = { ...values, ...(row as unknown as Record<string, string>) };
  }
  const registration = values as unknown as Registration;
  const partner = values.partner_id ? await readPartner(values.partner_id).catch(() => null) : null;
  const matches = isNew
    ? []
    : precheckMatches(
        registration,
        await readProperties().catch(() => []),
        await readOwnerLeads().catch(() => []),
        all.filter((item) => item.registration_id !== registrationId),
      );
  const pathOf = { property: adminPropertyPath, owner: adminOwnerPath, registration: adminRegistrationPath };
  const shortfall = partner ? acceptanceShortfall(partner) : null;

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        {isNew ? "New registration" : `${values.registration_id} ${values.owner_name}`}
      </h1>
      {partner ? (
        <p className="mt-2 text-sm">
          Registered by{" "}
          <Link href={adminPartnerPath(partner.partner_id)} className="text-primary hover:underline">
            {partner.partner_id} {shownName(partner)}
          </Link>
          {shortfall ? <span className="text-deep-gold">. {shortfall}.</span> : null}
        </p>
      ) : null}

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <h2 className="text-base font-semibold text-text">Pre-check</h2>
          <p className="mt-1 text-muted">
            Sign by {signBy(registration) ?? unusableDate(registration.registered_date)}. Commission ends{" "}
            {commissionEnds(registration) ??
              (ownerSigned(registration) ? unusableDate(registration.signed_date) : "once signed, 12 months on")}
            .
          </p>
          {matches.length === 0 ? (
            <p className="mt-2">Nothing in the pool, the owner leads or other registrations shares a word with this owner or address.</p>
          ) : (
            <>
              <p className="mt-2 text-deep-gold">
                These share a word with the owner&apos;s name or the address. If one is this property, and it
                was in our records before{" "}
                {isRealDay(values.registered_date.trim()) ? values.registered_date.trim() : "the registration"}, the
                registration is rejected.
              </p>
              <ul className="mt-2 space-y-1">
                {matches.map((match) => (
                  <li key={`${match.kind}-${match.id}`}>
                    <span className="text-xs text-muted">{KIND_LABEL[match.kind]}</span>{" "}
                    <Link href={pathOf[match.kind](match.id)} className="font-semibold text-primary hover:underline">
                      {match.id}
                    </Link>{" "}
                    {match.label}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <RowForm
        spec={REGISTRATION}
        values={values}
        isNew={isNew}
        backTo={ADMIN_REGISTRATIONS}
        newRowBase={ADMIN_REGISTRATIONS}
      />
    </>
  );
}
