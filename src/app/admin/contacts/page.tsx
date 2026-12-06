import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { adminContactPath } from "@/lib/admin/routes";
import { CONTACT } from "@/lib/admin/records";
import { readContactsIfAny, readOwnerLeads, storeProblem } from "@/lib/admin/store";
import type { Contact, OwnerLead } from "@/lib/admin/types";

/**
 * Every person AgentSiam deals with on the owner side, contacts.csv, with how many owner leads
 * each has. The CRM migration's phase 3a: an owner lead with a Contact reads its contact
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
  try {
    contacts = await readContactsIfAny();
    leads = await readOwnerLeads();
  } catch (error) {
    return <Problem>{error instanceof Error ? error.message : `Could not read ${CONTACT.file}.`}</Problem>;
  }

  return (
    <RecordList
      spec={CONTACT}
      rows={contacts as unknown as Record<string, string>[]}
      pathFor={adminContactPath}
      active={active}
      blurb="One row per person. An email, phone or LINE another active contact holds is refused."
      extraColumns={[
        {
          label: "Owner leads",
          render: (row) => {
            const count = leads.filter((lead) => (lead.contact_id ?? "").trim() === row.contact_id).length;
            return count ? String(count) : <span className="text-muted">none</span>;
          },
        },
      ]}
    />
  );
}
