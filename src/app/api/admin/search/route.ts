import { shownName } from "@/lib/admin/names";
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import {
  adminClientPath,
  adminContactPath,
  adminLeadPath,
  adminOwnerPath,
  adminPartnerPath,
  adminPropertyPath,
  adminRegistrationPath,
} from "@/lib/admin/routes";
import type { SearchEntry } from "@/lib/admin/search";
import {
  readClients,
  readContactsIfAny,
  readLeads,
  readOwnerLeads,
  readPartners,
  readProperties,
  readRegistrations,
  storeProblem,
} from "@/lib/admin/store";

// Node runtime: the store reads the filesystem in local development.
export const runtime = "nodejs";

/** Joined with commas, the empty parts left out. */
const line = (...parts: (string | undefined)[]) => parts.map((part) => (part ?? "").trim()).filter(Boolean).join(", ");

/**
 * Every record the palette can open: ID, name, one line about it, and its page. Read whole on
 * the palette's first opening and filtered in the browser. A file that cannot be read is left
 * out and named in `problems`, so one bad file does not make the others unfindable.
 */
export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const problems: string[] = [];
  const soft = async <T,>(what: string, read: () => Promise<T[]>): Promise<T[]> => {
    try {
      return await read();
    } catch {
      problems.push(`The ${what} could not be read.`);
      return [];
    }
  };

  const [renters, owners, contacts, pool, clients, partners, registrations] = await Promise.all([
    soft("guest leads", readLeads),
    soft("owner leads", readOwnerLeads),
    soft("contacts", readContactsIfAny),
    soft("property pool", readProperties),
    soft("clients", readClients),
    soft("partners", readPartners),
    soft("partner registrations", readRegistrations),
  ]);

  const entries: SearchEntry[] = [
    ...owners.map((row) => ({
      kind: "owner" as const,
      id: row.lead_id,
      label: shownName(row),
      sub: line(row.stage, row.area),
      href: adminOwnerPath(row.lead_id),
    })),
    ...contacts.map((row) => ({
      kind: "contact" as const,
      id: row.contact_id,
      label: shownName(row),
      sub: line(row.roles, row.status === "active" ? "" : row.status),
      href: adminContactPath(row.contact_id),
    })),
    ...renters.map((row) => ({
      kind: "renter" as const,
      id: row.lead_id,
      label: shownName(row),
      sub: line(row.stage, row.dates_requested, row.area_wanted),
      href: adminLeadPath(row.lead_id),
    })),
    ...pool.map((row) => ({
      kind: "property" as const,
      id: row.property_id,
      label: row.name,
      // The owner's name for it is searchable too, since that is the name an owner or a
      // repost of their listing will use.
      sub: line(
        row.owner_property_name && row.owner_property_name !== row.name ? `owner calls it ${row.owner_property_name}` : "",
        row.area,
        row.bedrooms ? `${row.bedrooms} bed` : "",
        row.status,
      ),
      href: adminPropertyPath(row.property_id),
    })),
    ...clients.map((row) => ({
      kind: "client" as const,
      id: row.client_id,
      label: row.values.name ?? row.client_id,
      sub: line(row.values.status),
      href: adminClientPath(row.client_id),
    })),
    ...partners.map((row) => ({
      kind: "partner" as const,
      id: row.partner_id,
      label: shownName(row),
      sub: line(row.company, row.status),
      href: adminPartnerPath(row.partner_id),
    })),
    ...registrations.map((row) => ({
      kind: "registration" as const,
      id: row.registration_id,
      label: row.owner_name,
      sub: line(row.partner_id, row.status),
      href: adminRegistrationPath(row.registration_id),
    })),
  ].filter((entry) => entry.id);

  return NextResponse.json({ entries, problems }, { headers: { "Cache-Control": "no-store" } });
}
