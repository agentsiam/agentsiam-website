import { shownName } from "@/lib/admin/names";
import { NameHeading } from "@/components/admin/name-heading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { isErased } from "@/lib/admin/erase-rules";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { LineLink } from "@/components/admin/line-link";
import { Highlights } from "@/components/admin/highlights";
import { ReachThem } from "@/components/admin/reach-them";
import { reachOf } from "@/lib/admin/reach";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { SharedIdNotice } from "@/components/admin/shared-id-notice";
import { StagePill } from "@/components/admin/stage-pill";
import { isClosed } from "@/lib/admin/readiness";
import { emptyRow } from "@/lib/admin/empty";
import { ADMIN_CONTACTS, adminOwnerPath, adminPartnerPath, adminPropertyPath, NEW_RECORD } from "@/lib/admin/routes";
import { CONTACT } from "@/lib/admin/records";
import {
  CONTACT_ID,
  CONTACTS_FILE,
  contactOfProperty,
  linesWithId,
  readActivity,
  readContactsIfAny,
  readOwnerLeads,
  readPartners,
  readProperties,
  storeProblem,
} from "@/lib/admin/store";
import type { OwnerLead, Partner, PoolProperty } from "@/lib/admin/types";

/** One person: their details as a form, then the owner leads and partners they are, and the
 * houses in the pool those run. Named by name, never by their CT-#### id. */

export const dynamic = "force-dynamic";

export default async function ContactPage({ params }: { params: Promise<{ contactId: string }> }) {
  await requireSession();
  const { contactId } = await params;
  const isNew = contactId === NEW_RECORD;
  if (!isNew && !CONTACT_ID.test(contactId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values: Record<string, string> = { ...emptyRow(CONTACT), status: "active" };
  let leads: OwnerLead[] = [];
  let partners: Partner[] = [];
  let houses: PoolProperty[] = [];
  let mergedName = "";
  let sharedLines: number[] = [];
  if (!isNew) {
    const contacts = await readContactsIfAny();
    const contact = contacts.find((row) => row.contact_id === contactId);
    if (!contact) notFound();
    values = { ...values, ...(contact as unknown as Record<string, string>) };
    sharedLines = await linesWithId(CONTACT, contactId).catch(() => []);
    // The leads and the pool are beside the record, not the record: a failed read loses
    // only its panel.
    const allLeads = await readOwnerLeads().catch(() => []);
    leads = allLeads.filter((lead) => (lead.contact_id ?? "").trim() === contactId);
    partners = (await readPartners().catch(() => [])).filter(
      (partner) => (partner.contact_id ?? "").trim() === contactId,
    );
    const partnerIds = new Set(partners.map((partner) => partner.partner_id));
    houses = (await readProperties().catch(() => [])).filter(
      (row) =>
        contactOfProperty(row, allLeads, contacts)?.contact_id === contactId ||
        partnerIds.has((row.partner_id ?? "").trim()),
    );
    mergedName = contacts.find((row) => row.contact_id === (contact.merged_into ?? "").trim())?.name ?? "";
  }
  // The channel is kept on the lead or partner a person is, an open one before a closed one.
  const roles = [...leads.filter((lead) => !isClosed(lead.stage)), ...partners, ...leads];
  const mainChannel = roles.find((role) => (role.main_channel ?? "").trim())?.main_channel ?? "";
  const activity = isNew ? null : await readActivity(CONTACTS_FILE, contactId);

  return (
    <>
      {isNew ? (
        <h1>New contact</h1>
      ) : (
        <NameHeading kind="contact" id={contactId} name={values.name ?? ""} nickname={values.nickname} showId={false} />
      )}
      {!isNew ? <SharedIdNotice id={contactId} file={CONTACT.file} lines={sharedLines} /> : null}
      {!isNew ? (
        <Highlights
          items={[
            { label: "Reach them", value: <ReachThem reach={reachOf({ main_channel: mainChannel }, { contact: values })} />, wide: true },
          ]}
        />
      ) : null}
      {!isNew ? <LineLink userId={values.line_user_id} /> : null}
      {!isNew && values.status === "merged" && values.merged_into ? (
        <p className="mt-3 rounded-panel border border-sand bg-wash-gold p-4 text-sm text-deep-gold">
          Merged into{" "}
          <Link href={`${ADMIN_CONTACTS}/${values.merged_into}`} className="font-semibold underline">
            {mergedName || values.merged_into}
          </Link>
          , which is the record now.
        </p>
      ) : null}

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          {leads.length === 0 && partners.length > 0 ? null : (
            <h2 className="text-base font-semibold text-text">
              {leads.length === 0 ? "Owner leads" : `Owner leads (${leads.length})`}
            </h2>
          )}
          {leads.length === 0 ? (
            partners.length > 0 ? null : <p className="mt-2 text-muted">No owner lead points at this contact.</p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline">
              {leads.map((lead) => (
                <li key={lead.lead_id} className="flex flex-wrap items-center gap-3 py-2">
                  <Link href={adminOwnerPath(lead.lead_id)} className="font-semibold text-primary hover:underline">
                    {lead.lead_id}
                  </Link>
                  <span>{shownName(lead)}</span>
                  <StagePill stage={lead.stage} />
                  <span className="text-muted">{lead.area}</span>
                </li>
              ))}
            </ul>
          )}
          {partners.length > 0 ? (
            <>
              <h2 className={`${leads.length ? "mt-5 " : ""}text-base font-semibold text-text`}>
                {partners.length === 1 ? "Partner" : `Partners (${partners.length})`}
              </h2>
              <ul className="mt-3 divide-y divide-hairline">
                {partners.map((partner) => (
                  <li key={partner.partner_id} className="flex flex-wrap items-center gap-3 py-2">
                    <Link href={adminPartnerPath(partner.partner_id)} className="font-semibold text-primary hover:underline">
                      {partner.partner_id}
                    </Link>
                    <span>{partner.company || shownName(partner)}</span>
                    <span className="text-muted">{partner.status}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <h2 className="mt-5 text-base font-semibold text-text">
            {houses.length === 0 ? "Houses in the pool" : `Houses in the pool (${houses.length})`}
          </h2>
          {houses.length === 0 ? (
            <p className="mt-2 text-muted">None linked.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {houses.map((row) => (
                <li key={row.property_id}>
                  <Link
                    href={adminPropertyPath(row.property_id)}
                    className="inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-1.5 text-text transition-colors duration-150 hover:bg-surface-2"
                  >
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">
                      {row.property_id}
                    </span>
                    {row.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <RowForm spec={CONTACT} values={values} isNew={isNew} backTo={ADMIN_CONTACTS} newRowBase={ADMIN_CONTACTS} />

      {activity && !isErased(values) ? (
        <ActivityPanel id={contactId} label="this contact" entries={activity.entries} problem={activity.problem} more={activity.more} />
      ) : null}
    </>
  );
}
