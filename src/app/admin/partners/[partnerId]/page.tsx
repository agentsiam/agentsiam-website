import Link from "next/link";
import { notFound } from "next/navigation";
import { prefillFrom } from "@/lib/admin/enquiries";
import { requireSession } from "@/lib/admin/guard";
import { Highlights } from "@/components/admin/highlights";
import { ReachThem } from "@/components/admin/reach-them";
import { reachOf } from "@/lib/admin/reach";
import { NameHeading } from "@/components/admin/name-heading";
import { Problem } from "@/components/admin/problem";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { QueueBar } from "@/components/admin/queue-bar";
import { RowForm } from "@/components/admin/row-form";
import { StagePill } from "@/components/admin/stage-pill";
import { S7Panel } from "@/components/admin/s7-panel";
import { ContactPanel } from "@/components/admin/contact-panel";
import { readS7Steps, type S7Step } from "@/lib/admin/s7-steps";
import { emptyRow } from "@/lib/admin/empty";
import { nextInQueue, readQueue } from "@/lib/admin/queue";
import {
  ADMIN_PARTNERS,
  ADMIN_REGISTRATIONS,
  ADMIN_TODAY,
  adminOwnerPath,
  adminPropertyPath,
  adminRegistrationPath,
  NEW_RECORD,
} from "@/lib/admin/routes";
import { proseDates } from "@/lib/admin/dates";
import { PARTNER, partnerSpecWithContact } from "@/lib/admin/records";
import { acceptanceShortfall, signBy, unusableDate } from "@/lib/admin/registrations";
import {
  PARTNER_ID,
  PARTNERS_FILE,
  readActivity,
  readPartner,
  contactOfLead,
  readContactsIfAny,
  readProperties,
  readRegistrations,
  storeProblem,
} from "@/lib/admin/store";
import type { Contact, PoolProperty, Registration } from "@/lib/admin/types";

/**
 * One partner: the row as a form, the properties they registered, and the houses they
 * brought us.
 *
 * The two lists are deliberately apart and named apart. A pool row naming this partner says
 * the agency brought us the house; a registration is their claim on the management referral
 * commission, dated, with a clock on it. Supplying a house does not register it, and nothing
 * here turns one into the other: the link beside each house opens the registration form with
 * the partner and the house already in it, and a person decides the rest.
 */

export const dynamic = "force-dynamic";

export default async function PartnerPage({
  params,
  searchParams,
}: {
  params: Promise<{ partnerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const { partnerId } = await params;
  const isNew = partnerId === NEW_RECORD;
  const queue = isNew ? null : readQueue(await searchParams);
  const enquiry = isNew ? (await searchParams).enquiry : undefined;
  if (!isNew && !PARTNER_ID.test(partnerId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values = emptyRow(PARTNER);
  let registrations: Registration[] = [];
  let supplied: PoolProperty[] = [];
  let s7: S7Step[] = [];
  let contact: Contact | null = null;
  let contactProblem = "";
  if (enquiry) values = { ...values, ...(await prefillFrom("partner", enquiry)) };
  if (!isNew) {
    const partner = await readPartner(partnerId);
    if (!partner) notFound();
    values = { ...values, ...(partner as unknown as Record<string, string>) };
    registrations = (await readRegistrations().catch(() => [])).filter((row) => row.partner_id === partnerId);
    // Soft like the registrations above: a pool file that cannot be read costs this block and
    // never the partner's record.
    const pool = await readProperties().catch(() => []);
    supplied = pool.filter((row) => (row.partner_id ?? "").trim() === partnerId);
    // Where each renter introduction through this partner's houses stands, as on an owner
    // lead's page: an agent is asked about a renter's dates the way an owner is. A failed read
    // only loses the panel.
    s7 = await readS7Steps(partnerId, pool).catch(() => []);
    // The person behind the partner, when they have one: their details live there and show on
    // every house this partner runs. A failed read is named rather than losing the page.
    if ((partner.contact_id ?? "").trim()) {
      try {
        contact = contactOfLead(partner, await readContactsIfAny());
        if (!contact) contactProblem = `This partner points at a person (${partner.contact_id}) the contacts file does not hold.`;
      } catch (error) {
        contactProblem = error instanceof Error ? error.message : "The person's details could not be read.";
      }
    }
  }
  // Only once they have registered something. A partner row is every agent and agency we deal
  // with, so most of them supply houses and never join the referral programme, and telling one
  // of those that their partner agreement is unsigned is nagging them about paperwork they will
  // never sign. A registration is the one signal on today's data that says they are acting in
  // the programme at all. It is not the real test: that is an active partner-referral Deal,
  // which nothing can write yet, and this gate goes when that arrives. The registration's own
  // page keeps the warning whatever happens here, because accepting is decided there.
  const shortfall =
    isNew || registrations.length === 0
      ? null
      : acceptanceShortfall({ status: values.status ?? "", agreement_signed_date: values.agreement_signed_date ?? "" });
  const activity = isNew ? null : await readActivity(PARTNERS_FILE, partnerId);

  return (
    <>
      {queue ? <QueueBar queue={queue} /> : null}
      {isNew ? (
        <h1>New partner</h1>
      ) : (
        <NameHeading kind="partner" id={partnerId} name={values.name ?? ""} nickname={values.nickname} />
      )}
      {!isNew && values.lead_id ? (
        <p className="mt-2 text-sm">
          Also owner lead{" "}
          <Link href={adminOwnerPath(values.lead_id)} className="text-primary hover:underline">
            {values.lead_id}
          </Link>
        </p>
      ) : null}

      {!isNew ? (
        <Highlights
          items={[
            { label: "Reach them", value: <ReachThem reach={reachOf(values, { contact })} /> },
            {
              label: "Last contact",
              value: values.last_contact_date ? proseDates(values.last_contact_date) : <span className="text-muted">none recorded</span>,
            },
            { label: "Status", value: values.status || <span className="text-muted">not set</span> },
            { label: "Grade", value: values.qualification || <span className="text-muted">not graded</span> },
          ]}
        />
      ) : null}

      {contact ? <ContactPanel contact={contact} /> : null}
      {contactProblem ? (
        <section className="mt-5 rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">{contactProblem}</section>
      ) : null}

      <S7Panel steps={s7} who="partner" />

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold text-text">
              {registrations.length === 0 ? "Registrations" : `Registrations (${registrations.length})`}
            </h2>
            <Link
              href={`${ADMIN_REGISTRATIONS}/${NEW_RECORD}?partner=${values.partner_id}`}
              className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
            >
              Register a property
            </Link>
          </div>
          {shortfall ? (
            <p className="mt-2 text-deep-gold">
              {shortfall}, so a registration can be recorded as pending but not accepted.
            </p>
          ) : null}
          {registrations.length === 0 ? (
            <p className="mt-2 text-muted">None yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline">
              {registrations.map((row) => (
                <li key={row.registration_id} className="flex flex-wrap items-center gap-3 py-2">
                  <Link href={adminRegistrationPath(row.registration_id)} className="font-semibold text-primary hover:underline">
                    {row.registration_id}
                  </Link>
                  <span>{row.owner_name}</span>
                  <span className="text-muted">{row.property_address}</span>
                  <StagePill stage={row.status} />
                  <span className="text-xs text-muted">sign by {signBy(row) ?? unusableDate(row.registered_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <h2 className="text-base font-semibold text-text">
            {supplied.length === 0 ? "Houses supplied" : `Houses supplied (${supplied.length})`}
          </h2>
          <p className="mt-1 text-muted">
            Pool rows naming this partner as the agency that brought us the house, which is not the
            same act as registering it.
          </p>
          {supplied.length === 0 ? (
            <p className="mt-2 text-muted">None yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline">
              {supplied.map((row) => (
                <li key={row.property_id} className="flex flex-wrap items-center gap-3 py-2">
                  <Link href={adminPropertyPath(row.property_id)} className="font-semibold text-primary hover:underline">
                    {row.property_id}
                  </Link>
                  <span>{row.name}</span>
                  <span className="text-muted">{row.area}</span>
                  <Link
                    href={`${ADMIN_REGISTRATIONS}/${NEW_RECORD}?partner=${values.partner_id}&property=${row.property_id}`}
                    className="ml-auto text-primary hover:underline"
                  >
                    Register this house
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <RowForm
        spec={contact ? partnerSpecWithContact() : PARTNER}
        values={values}
        enquiry={typeof enquiry === "string" ? enquiry : undefined}
        isNew={isNew}
        backTo={queue ? ADMIN_TODAY : ADMIN_PARTNERS}
        newRowBase={ADMIN_PARTNERS}
        afterSave={queue ? nextInQueue(queue) : undefined}
      />

      {activity ? (
        <ActivityPanel id={partnerId} entries={activity.entries} problem={activity.problem} more={activity.more} />
      ) : null}
    </>
  );
}
