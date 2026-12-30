import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { ReachThem } from "@/components/admin/reach-them";
import { reachOf } from "@/lib/admin/reach";
import { isClosed } from "@/lib/admin/readiness";
import { Problem } from "@/components/admin/problem";
import { PeopleTabs } from "@/components/admin/people-tabs";
import { RecordList } from "@/components/admin/record-list";
import { ADMIN_CONTACTS, adminContactPath, adminOwnerPath, adminPartnerPath } from "@/lib/admin/routes";
import { CONTACT } from "@/lib/admin/records";
import { readContactsIfAny, readOwnerLeads, readPartners, storeProblem } from "@/lib/admin/store";
import type { Contact, OwnerLead, Partner } from "@/lib/admin/types";

/**
 * Every person AgentSiam deals with on the owner side, contacts.csv, by name, with the owner
 * leads and partners each one is. The CT-#### id is left off the list: it means nothing to the
 * person reading, and the lead or partner a person is says who they are. The CRM migration's phase 3a: an owner lead with a Contact reads its contact
 * details from here.
 */

export const dynamic = "force-dynamic";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const active: Record<string, string> = {};
  for (const { key } of CONTACT.filters ?? []) {
    const value = params[key];
    if (typeof value === "string" && value) active[key] = value;
  }

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let contacts: Contact[];
  let leads: OwnerLead[];
  let partners: Partner[];
  try {
    contacts = await readContactsIfAny();
    leads = await readOwnerLeads();
    partners = await readPartners();
  } catch (error) {
    return <Problem>{error instanceof Error ? error.message : `Could not read ${CONTACT.file}.`}</Problem>;
  }

  return (
    <>
      <PeopleTabs current={ADMIN_CONTACTS} />
      <RecordList
        spec={CONTACT}
        rows={contacts as unknown as Record<string, string>[]}
        pathFor={adminContactPath}
        active={active}
        blurb="One row per person. An email, phone or LINE another active contact holds is refused."
        hideId
        extraColumns={[
          {
            label: "Reach them",
            render: (row) => {
              const roles = [
                ...leads.filter((lead) => !isClosed(lead.stage)),
                ...partners,
                ...leads,
              ].filter((role) => (role.contact_id ?? "").trim() === row.contact_id);
              const mainChannel = roles.find((role) => (role.main_channel ?? "").trim())?.main_channel ?? "";
              return <ReachThem line reach={reachOf({ main_channel: mainChannel }, { contact: row })} />;
            },
          },
          {
            label: "Linked to",
            render: (row) => {
              const links = [
                ...leads
                  .filter((lead) => (lead.contact_id ?? "").trim() === row.contact_id)
                  .map((lead) => ({ key: lead.lead_id, href: adminOwnerPath(lead.lead_id), text: `Owner lead ${lead.lead_id}` })),
                ...partners
                  .filter((partner) => (partner.contact_id ?? "").trim() === row.contact_id)
                  .map((partner) => ({ key: partner.partner_id, href: adminPartnerPath(partner.partner_id), text: `Partner ${partner.partner_id}` })),
              ];
              if (!links.length) return <span className="text-muted">nothing yet</span>;
              return (
                <span className="flex flex-wrap gap-x-3 gap-y-1">
                  {links.map((link) => (
                    <Link key={link.key} href={link.href} className="text-primary hover:underline">
                      {link.text}
                    </Link>
                  ))}
                </span>
              );
            },
          },
        ]}
      />
    </>
  );
}
