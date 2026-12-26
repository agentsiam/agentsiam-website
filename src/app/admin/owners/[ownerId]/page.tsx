import Link from "next/link";
import { notFound } from "next/navigation";
import { prefillFrom } from "@/lib/admin/enquiries";
import { requireSession } from "@/lib/admin/guard";
import { LineLink } from "@/components/admin/line-link";
import { LinkProperty, type PoolChoice } from "@/components/admin/link-property";
import { Problem } from "@/components/admin/problem";
import { QueueBar } from "@/components/admin/queue-bar";
import { RowForm } from "@/components/admin/row-form";
import { EraseLead } from "@/components/admin/erase-lead";
import { eraseRefusal, isErased } from "@/lib/admin/erase-rules";
import { eraserRefusal } from "@/lib/drafts";
import { CloseProperty } from "@/components/admin/close-property";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { ContactPanel } from "@/components/admin/contact-panel";
import { S7Panel } from "@/components/admin/s7-panel";
import { FactRows, Fold } from "@/components/admin/fold";
import { HistoryPanel } from "@/components/admin/history-panel";
import { ChannelTag } from "@/components/admin/mine-switch";
import { Highlights } from "@/components/admin/highlights";
import { GapsPanel } from "@/components/admin/readiness";
import { agoWords, proseDate, proseDates } from "@/lib/admin/dates";
import { isoDay, ownerGaps } from "@/lib/admin/readiness";
import { todayInBangkok } from "@/lib/cleaning/document";
import { nextInQueue, readQueue, sameRecord } from "@/lib/admin/queue";
import {
  ADMIN_CLIENTS,
  ADMIN_OWNERS,
  ADMIN_PROPERTIES,
  ADMIN_TODAY,
  adminClientPath,
  adminPropertyPath,
  NEW_RECORD,
} from "@/lib/admin/routes";
import { OWNER, ownerSpecWithContact } from "@/lib/admin/records";
import { SharedIdNotice } from "@/components/admin/shared-id-notice";
import {
  contactOfLead,
  OWNER_ID,
  OWNERS_FILE,
  readActivity,
  readContactsIfAny,
  readClients,
  linesWithId,
  readOwnerInquiry,
  readOwnerLead,
  readProperties,
  readStageGuide,
  storeProblem,
  type ClientRecord,
} from "@/lib/admin/store";
import { housesOfOwner, siteHouseOfPoolRow, type OwnerHouses } from "@/lib/admin/house-links";
import { readS7Steps, type S7Step } from "@/lib/admin/s7-steps";
import { emptyOwnerLead, type Contact, type OwnerInquiry } from "@/lib/admin/types";
import { detailRows } from "@/lib/owner-enquiry";

/**
 * One owner lead, laid out as a guest lead's page is: how to reach them, the last contact, the ICP
 * and the grade in one row under the name, then what is missing. The wide column is the work: what
 * each renter introduction needs from them, the next step, the history. Beside it, their details,
 * their houses and the rest of the row, as text until Edit.
 */

export const dynamic = "force-dynamic";

export default async function OwnerPage({
  params,
  searchParams,
}: {
  params: Promise<{ ownerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const { ownerId } = await params;

  const isNew = ownerId === NEW_RECORD;
  const queue = isNew ? null : readQueue(await searchParams);
  const enquiry = isNew ? (await searchParams).enquiry : undefined;
  if (!isNew && !OWNER_ID.test(ownerId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values = emptyOwnerLead();
  let inquiry: OwnerInquiry | null = null;
  let inquiryProblem = "";
  let sharedLines: number[] = [];
  let houses: OwnerHouses = { pool: [], site: [] };
  let s7: S7Step[] = [];
  let choices: PoolChoice[] = [];
  let contact: Contact | null = null;
  let contactProblem = "";
  if (enquiry) values = { ...values, ...(await prefillFrom("owner", enquiry)) };
  if (!isNew) {
    const lead = await readOwnerLead(ownerId);
    if (!lead) notFound();
    // A hand edit can give two rows one ID. The page shows the first row, so it says so.
    sharedLines = await linesWithId(OWNER, ownerId).catch(() => []);
    // Rows written before the newer columns existed come back without them, and an absent
    // key would leave a form input uncontrolled. The stored value always wins.
    values = { ...emptyOwnerLead(), ...lead };
    // The lead's Contact, once it has one, holds its contact details. A failed read shows the
    // lead's own frozen cells rather than losing the page, and says so.
    if ((lead.contact_id ?? "").trim()) {
      try {
        contact = contactOfLead(lead, await readContactsIfAny());
        if (!contact) contactProblem = `This lead points at contact ${lead.contact_id}, which contacts.csv does not hold.`;
      } catch (error) {
        contactProblem = error instanceof Error ? error.message : "The contacts could not be read.";
      }
    }
    // Only leads that came through the owner form have one. A failed read is not worth
    // losing the page over: the row above is the record. It is named, not passed over.
    inquiry = await readOwnerInquiry(ownerId).catch((error) => {
      inquiryProblem = error instanceof Error ? error.message : "The enquiry record could not be read.";
      return null;
    });
    // The same soft failure for the pool: the houses are a convenience beside the record.
    const pool = await readProperties().catch(() => []);
    houses = housesOfOwner(ownerId, pool);
    // Where each renter introduction with this owner stands. Read off the shortlists, the
    // pool rows and the guest leads, so a failed read only loses the panel.
    s7 = await readS7Steps(ownerId, pool).catch(() => []);
    // Every pool property not already this lead's, unlinked ones first.
    choices = pool
      .filter((row) => (row.owner_lead_id ?? "").trim() !== ownerId)
      .map((row) => ({ id: row.property_id, name: row.name, linkedTo: (row.owner_lead_id ?? "").trim() }))
      .sort((a, b) => Number(Boolean(a.linkedTo)) - Number(Boolean(b.linkedTo)) || a.id.localeCompare(b.id));
  }
  // Losing an owner is when a house stops being ours to offer, so that is when it is asked.
  const openHouses = houses.pool.filter((row) => !isClosedHouse(row));
  const houseCount = houses.pool.length + houses.site.length;
  const stageGuide = await readStageGuide();

  // A won lead's exit criteria is a client record. Which one it became, if any: read only for
  // a won lead, and a failed read only loses the panel.
  const won = !isNew && values.stage.trim() === "won";
  const clients: ClientRecord[] = won
    ? (await readClients().catch(() => [])).filter((client) => (client.values.source_lead_id ?? "").trim() === ownerId)
    : [];
  const wonExit = stageGuide.find((row) => row.stage === "won")?.exit;
  const activity = isNew ? null : await readActivity(OWNERS_FILE, ownerId);

  const attribution = inquiry
    ? ([
        ["Captured from", inquiry.attribution.captured],
        ["Landing page", inquiry.attribution.landing_path],
        ["Form page", inquiry.form_page],
        ["Referrer", inquiry.attribution.referrer],
        ["UTM source", inquiry.attribution.utm_source],
        ["UTM medium", inquiry.attribution.utm_medium],
        ["UTM campaign", inquiry.attribution.utm_campaign],
        ["UTM term", inquiry.attribution.utm_term],
        ["UTM content", inquiry.attribution.utm_content],
        ["Google click ID", inquiry.attribution.gclid],
        ["Facebook click ID", inquiry.attribution.fbclid],
      ] as [string, string][])
    : [];

  const today = todayInBangkok();
  const contactDay = isoDay(values.last_contact_date);
  // A day after today has not happened, so it reads as in the future rather than as today.
  const contactAgo = contactDay ? agoWords(contactDay, today) : "";

  // The lead's properties: the pool rows that name this lead, the listed houses beside them, and
  // a way to link one more.
  const propertiesPanel = isNew ? null : (
    <section className="rounded-panel border border-hairline bg-bg p-5 text-sm">
        <h2>{houseCount === 0 ? "Their houses" : `Their houses (${houseCount})`}</h2>
        {houseCount === 0 ? (
          <p className="mt-2 text-muted">
            No property is linked to this lead yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {houses.pool.map((row) => (
              <li key={row.property_id}>
                <Link href={adminPropertyPath(row.property_id)} className="flex items-baseline gap-2 text-text hover:underline">
                  <span className="shrink-0 font-semibold text-primary">{row.property_id}</span>
                  {row.name}
                </Link>
              </li>
            ))}
            {houses.site.map((house) => (
              <li key={house.slug}>
                <a href={`/${house.slug}`} target="_blank" rel="noreferrer" className="flex items-baseline gap-2 text-text hover:underline">
                  <span className="shrink-0 text-xs font-semibold text-muted">
                    agentsiam.com
                  </span>
                  {house.title}
                </a>
              </li>
            ))}
          </ul>
        )}
        <LinkProperty leadId={values.lead_id} choices={choices} />
        <p className="mt-2 text-xs text-muted">
          Not in the pool yet?{" "}
          <Link href={`${ADMIN_PROPERTIES}/${NEW_RECORD}?owner=${values.lead_id}`} className="underline">
            Add it to the pool
          </Link>{" "}
          with this lead as its owner.
        </p>
      </section>
  );

  // What the page asks before the next step: a lost lead's houses, a won lead's client record, and
  // what each renter introduction still needs from this owner.
  const top = (
    <>
      <S7Panel steps={s7} who="owner" />
      {!isNew && values.stage.trim() === "lost" && openHouses.length > 0 ? (
        <section id="houses" className="mt-4 scroll-mt-32 rounded-panel border border-sand bg-wash-gold p-4 text-sm text-deep-gold">
          <p>
            <span className="font-semibold">
              This lead is lost. Can we still offer {openHouses.length === 1 ? "their house" : "their houses"} to guests?
            </span>{" "}
            If yes, leave {openHouses.length === 1 ? "it" : "them"} as {openHouses.length === 1 ? "it is" : "they are"}. If no,
            close {openHouses.length === 1 ? "it" : "each one"} here.
          </p>
          {openHouses.map((row) => {
            const site = siteHouseOfPoolRow(row.property_id);
            return (
              <CloseProperty
                key={row.property_id}
                propertyId={row.property_id}
                name={row.name}
                status={row.status ?? ""}
                page={site ? `/${site.slug}` : null}
                today={today}
              />
            );
          })}
        </section>
      ) : null}
      {won ? (
        clients.length > 0 ? (
          <p className="mt-4 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">
            Won, and a client now:{" "}
            {clients.map((client, index) => (
              <span key={client.client_id}>
                {index > 0 ? ", " : ""}
                <Link href={adminClientPath(client.client_id)} className="font-semibold underline">
                  {client.client_id} {client.values.name ?? ""}
                </Link>
              </span>
            ))}
            .
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-sand bg-wash-gold p-4 text-sm text-deep-gold">
            <p>
              Won, and no client record names this lead yet.
              {wonExit ? ` The CRM README's exit criteria for won: ${wonExit}.` : ""}
            </p>
            <Link
              href={`${ADMIN_CLIENTS}/${NEW_RECORD}?lead=${ownerId}`}
              className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
            >
              Create the client record
            </Link>
          </div>
        )
      ) : null}
    </>
  );

  return (
    <>
      {queue ? <QueueBar queue={queue} /> : null}
      <h1>
        {isNew ? "New owner lead" : `${values.lead_id} ${values.name}`}
      </h1>
      {!isNew ? <SharedIdNotice id={ownerId} file={OWNER.file} lines={sharedLines} /> : null}
      {!isNew ? (
        <Highlights
          items={[
            {
              label: "Reach them",
              value: <ChannelTag channel={values.main_channel ?? ""} />,
            },
            {
              label: "Last contact",
              value:
                contactDay && contactAgo ? (
                  <>
                    {contactAgo}{" "}
                    <span className="text-xs text-muted">{proseDate(contactDay)}</span>
                  </>
                ) : (
                  <span className="text-muted">none recorded</span>
                ),
            },
            { label: "Grade", value: values.qualification || <span className="text-muted">not graded</span> },
            {
              label: "ICP",
              value: values.icp || (values.icp_suggested ? `${values.icp_suggested} (suggested)` : <span className="text-muted">not set</span>),
            },
          ]}
        />
      ) : null}
      {!isNew ? <GapsPanel gaps={ownerGaps(values, houseCount, contact)} row={values} /> : null}
      {contactProblem ? (
        <p className="mt-5 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {contactProblem} The details below are the lead&apos;s own, as they were before the contact.
        </p>
      ) : null}

      <RowForm
        layout={{
          top,
          work: <HistoryPanel history={values.history} />,
          side: (
            <>
              {contact ? <ContactPanel contact={contact} /> : null}
              <LineLink userId={values.line_user_id} />
              {propertiesPanel}
            </>
          ),
        }}
        spec={contact ? ownerSpecWithContact() : OWNER}
        values={values as unknown as Record<string, string>}
        enquiry={typeof enquiry === "string" ? enquiry : undefined}
        isNew={isNew}
        backTo={queue ? ADMIN_TODAY : ADMIN_OWNERS}
        newRowBase={ADMIN_OWNERS}
        afterSave={queue ? nextInQueue(queue) : undefined}
        lostLanding={openHouses.length > 0 ? `${sameRecord(ownerId, queue)}#houses` : undefined}
        stageGuide={stageGuide}
      />

      <div className="mt-8 space-y-3">
      {inquiry?.details && detailRows(inquiry.details).length > 0 ? (
        <Fold title="What the owner told the form">
          <FactRows rows={detailRows(inquiry.details)} />
        </Fold>
      ) : null}

      {inquiry ? (
        <Fold title="Where this lead came from">
          <FactRows rows={attribution} />
          <p className="mt-2 text-xs text-muted">
            From the enquiry as it arrived on {proseDates(inquiry.received_on)}, kept in owner-inquiries/
            beside the lead file.
          </p>
        </Fold>
      ) : null}

      {inquiryProblem ? (
        <p className="rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          Where this lead came from: the enquiry record could not be read: {inquiryProblem}
        </p>
      ) : null}

      {/* The change log quotes what each save changed, so an erased lead does not show it. */}
      {activity && !isErased(values) ? (
        <>
          <ActivityPanel folded id={ownerId} entries={activity.entries} problem={activity.problem} more={activity.more} />
          <EraseLead id={ownerId} refusal={eraserRefusal(session.who) ?? eraseRefusal("owner", values as unknown as Record<string, string>)} />
        </>
      ) : null}
      </div>
    </>
  );
}
