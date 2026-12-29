/**
 * Who a pool property's contact details belong to, read live from that person.
 *
 * A pool property holds no contact details of its own (Paul, 23/12/2026): they live on the
 * person, the Contact, or the owner lead or partner row until there is one, and the property
 * page, the guest lead page and the agent API show them from there. One resolver, in this
 * order, so every screen answers the same:
 *
 *   1. the owner lead, through its Contact
 *   2. the owner lead's own cells, when it has no Contact
 *   3. the row's own `owner_contact_id`
 *   4. the partner, through its Contact
 *   5. the partner row's own cells, when it has no Contact
 *   6. nobody
 *
 * Pure: the caller reads the files and passes the rows in, so the tests can load this alone.
 */

import { shownName } from "@/lib/admin/names";
import { reachOf, type Reach } from "./reach";
import { adminContactPath, adminOwnerPath, adminPartnerPath } from "./routes";
import type { Contact, OwnerLead, Partner, PoolProperty } from "./types";

type PropertyLinks = Pick<PoolProperty, "owner_lead_id" | "owner_contact_id" | "partner_id">;
type LeadCells = Pick<OwnerLead, "lead_id" | "name" | "contact_channel" | "main_channel" | "contact_info"> &
  Partial<Pick<OwnerLead, "nickname" | "email" | "line_id" | "line_user_id" | "contact_id" | "last_contact_date">>;
type PartnerCells = Pick<Partner, "partner_id" | "name" | "contact_channel" | "contact_info"> &
  Partial<Pick<Partner, "nickname" | "email" | "line_id" | "line_user_id" | "contact_id" | "main_channel">> & { last_contact_date?: string };
type ContactCells = Pick<Contact, "contact_id" | "name" | "status" | "email" | "phone" | "line_id" | "contact_notes"> &
  Partial<Pick<Contact, "nickname" | "line_user_id">>;

/** The rows the resolver reads. Any list may be empty: a file that could not be read. */
export type People = {
  leads: LeadCells[];
  partners: PartnerCells[];
  contacts: ContactCells[];
};

/** Which of the six cases answered. */
export type PersonCase =
  | "owner lead contact"
  | "owner lead"
  | "owner contact"
  | "partner contact"
  | "partner"
  | "none";

/** The owner lead or partner row behind the details: where a contact date is written and
 * where work on the person moves. Null only for a property reached by `owner_contact_id` alone. */
export type PersonRecord = { kind: "owner lead" | "partner"; id: string; name: string; href: string };

export type PropertyPerson = {
  case: Exclude<PersonCase, "none">;
  /** Whose details these are: the owner's side or the partner who supplied the house. */
  role: "owner" | "partner";
  /** The record that holds the details, and where they are edited. */
  holder: { kind: "contact" | "owner lead" | "partner"; id: string; name: string; href: string };
  record: PersonRecord | null;
  /** Every channel they use, as the owner lead or partner row lists them. */
  channels: string;
  /** The one channel AgentSiam uses with them. */
  mainChannel: string;
  /** The same answer every page gives on how to reach them. */
  reach: Reach;
  /** Label and value, blanks left out, in the order a person reads them. */
  details: [string, string][];
  /** Every handle as written, for the blocked check and for a one-line summary. */
  handles: string[];
  /** The person's last contact, ISO, or blank. */
  lastContactDate: string;
  /** Set when the holder is not an active Contact, so the screen can say so. */
  status: string;
};

const text = (value: string | undefined | null) => (value ?? "").trim();

function byId<T>(rows: T[], key: keyof T, id: string): T | null {
  if (!id) return null;
  return rows.find((row) => text(row[key] as string) === id) ?? null;
}

function contactDetails(contact: ContactCells): [string, string][] {
  const rows: [string, string][] = [
    ["Email", text(contact.email)],
    ["Phone", text(contact.phone)],
    ["LINE ID", text(contact.line_id)],
    ["Other ways to reach them", text(contact.contact_notes)],
  ];
  return rows.filter(([, value]) => value);
}

function contactHandles(contact: ContactCells): string[] {
  return [contact.email, contact.phone, contact.line_id, contact.contact_notes].map(text).filter(Boolean);
}

function fromContact(
  which: "owner lead contact" | "owner contact" | "partner contact",
  role: PropertyPerson["role"],
  contact: ContactCells,
  record: PersonRecord | null,
  channels: string,
  mainChannel: string,
  lastContactDate: string,
): PropertyPerson {
  return {
    case: which,
    role,
    holder: { kind: "contact", id: contact.contact_id, name: shownName(contact), href: adminContactPath(contact.contact_id) },
    record,
    channels,
    mainChannel,
    reach: reachOf({ main_channel: mainChannel }, { contact }),
    details: contactDetails(contact),
    handles: contactHandles(contact),
    lastContactDate,
    status: text(contact.status) === "active" || !text(contact.status) ? "" : text(contact.status),
  };
}

function leadRecord(lead: LeadCells): PersonRecord {
  return { kind: "owner lead", id: lead.lead_id, name: shownName(lead), href: adminOwnerPath(lead.lead_id) };
}

function partnerRecord(partner: PartnerCells): PersonRecord {
  return { kind: "partner", id: partner.partner_id, name: shownName(partner), href: adminPartnerPath(partner.partner_id) };
}

/** The person whose details a pool property shows, or null when nobody is linked. */
export function personOfProperty(property: PropertyLinks, people: People): PropertyPerson | null {
  const lead = byId(people.leads, "lead_id", text(property.owner_lead_id));
  if (lead) {
    const record = leadRecord(lead);
    const contact = byId(people.contacts, "contact_id", text(lead.contact_id));
    if (contact) {
      return fromContact(
        "owner lead contact",
        "owner",
        contact,
        record,
        text(lead.contact_channel),
        text(lead.main_channel),
        text(lead.last_contact_date),
      );
    }
    const details: [string, string][] = (
      [
        ["Email", text(lead.email)],
        ["LINE ID", text(lead.line_id)],
        ["Contact", text(lead.contact_info)],
        ["LINE account", text(lead.line_user_id) ? "linked to AgentSiam's LINE" : ""],
      ] as [string, string][]
    ).filter(([, value]) => value);
    return {
      case: "owner lead",
      role: "owner",
      holder: { ...record, kind: "owner lead" },
      record,
      channels: text(lead.contact_channel),
      mainChannel: text(lead.main_channel),
      reach: reachOf(lead),
      details,
      handles: [lead.email, lead.line_id, lead.contact_info].map(text).filter(Boolean),
      lastContactDate: text(lead.last_contact_date),
      status: "",
    };
  }

  const ownerContact = byId(people.contacts, "contact_id", text(property.owner_contact_id));
  if (ownerContact) return fromContact("owner contact", "owner", ownerContact, null, "", "", "");

  const partner = byId(people.partners, "partner_id", text(property.partner_id));
  if (partner) {
    const record = partnerRecord(partner);
    const contact = byId(people.contacts, "contact_id", text(partner.contact_id));
    if (contact) {
      return fromContact(
        "partner contact",
        "partner",
        contact,
        record,
        text(partner.contact_channel),
        text(partner.main_channel),
        text(partner.last_contact_date),
      );
    }
    const details: [string, string][] = (
      [
        ["Email", text(partner.email)],
        ["LINE ID", text(partner.line_id)],
        ["Contact", text(partner.contact_info)],
        ["LINE account", text(partner.line_user_id) ? "linked to AgentSiam's LINE" : ""],
      ] as [string, string][]
    ).filter(([, value]) => value);
    return {
      case: "partner",
      role: "partner",
      holder: { ...record, kind: "partner" },
      record,
      channels: text(partner.contact_channel),
      mainChannel: text(partner.main_channel),
      reach: reachOf(partner),
      details,
      handles: [partner.email, partner.line_id, partner.contact_info].map(text).filter(Boolean),
      lastContactDate: text(partner.last_contact_date),
      status: "",
    };
  }

  return null;
}

/**
 * Every handle of everyone linked to a property: the owner lead and its Contact, the row's own
 * Contact, and the partner and its Contact. Wider than the resolver on purpose. The blocked
 * check refuses a house when any of them is a blocked operator, so a partner's handle counts
 * even where the owner lead is the one whose details the page shows.
 */
export function linkedHandles(property: PropertyLinks, people: People): string[] {
  const found: string[] = [];
  const lead = byId(people.leads, "lead_id", text(property.owner_lead_id));
  if (lead) {
    found.push(...[lead.email, lead.line_id, lead.contact_info].map(text));
    const contact = byId(people.contacts, "contact_id", text(lead.contact_id));
    if (contact) found.push(...contactHandles(contact));
  }
  const ownerContact = byId(people.contacts, "contact_id", text(property.owner_contact_id));
  if (ownerContact) found.push(...contactHandles(ownerContact));
  const partner = byId(people.partners, "partner_id", text(property.partner_id));
  if (partner) {
    found.push(...[partner.email, partner.line_id, partner.contact_info].map(text));
    const contact = byId(people.contacts, "contact_id", text(partner.contact_id));
    if (contact) found.push(...contactHandles(contact));
  }
  return [...new Set(found.filter(Boolean))];
}

/**
 * The channel the owner messages are written for. The main channel when the owner lead or partner has
 * one, as `isEmailChannel` in owner-delivery.ts reads it: the mailbox as "email", anything
 * else as itself. Otherwise every channel the person uses. Blank with nobody linked.
 */
export function messageChannel(person: PropertyPerson | null): string {
  if (!person) return "";
  if (person.mainChannel) return person.mainChannel.startsWith("Email") ? "email" : person.mainChannel;
  return person.channels;
}

/** The details in one line, for a list row: "LINE ID somchai, phone 081 234 5678". */
export function personLine(person: PropertyPerson | null): string {
  if (!person) return "";
  return person.details.map(([label, value]) => `${label} ${value}`).join(", ");
}

/** The pool row columns that no longer hold anything, and where each detail now belongs. */
export const REMOVED_PROPERTY_COLUMNS: Record<string, string> = {
  contact_channel: "contact_channel on the owner lead or partner",
  contact_handle: "the Contact (email, phone, line_id or contact_notes), or contact_info on the owner lead or partner until it has one",
  line_id: "line_id on the Contact or the owner lead",
  first_contact_date: "the owner lead or partner's history",
  last_contact_date: "last_contact_date on the owner lead or partner",
};

/** Why a write to a property names a column it no longer has, or null. */
export function removedColumnRefusal(keys: string[]): string | null {
  const named = keys.filter((key) => Object.hasOwn(REMOVED_PROPERTY_COLUMNS, key));
  if (named.length === 0) return null;
  return (
    `A pool property holds no contact details of its own: ` +
    named.map((key) => `${key} belongs in ${REMOVED_PROPERTY_COLUMNS[key]}`).join("; ") +
    `. Link the owner lead (owner_lead_id) or partner (partner_id) and write it there. Nothing was saved.`
  );
}

/**
 * How a property names its person on screen. The role leads (the owner lead or partner a
 * user knows), never a Contact id: a Contact is where the details are kept, not something the
 * user has to think about. With no owner lead yet (a row linked straight to a Contact), the
 * person's own name stands in.
 */
export function personTitle(person: PropertyPerson): { label: string; href: string } {
  if (person.record) return { label: `${person.record.id} ${person.record.name}`.trim(), href: person.record.href };
  return { label: person.holder.name, href: person.holder.href };
}

/** The person's own name, when their details sit on a Contact under a differently named role. */
export function personName(person: PropertyPerson): string {
  if (person.holder.kind !== "contact") return "";
  return person.record && person.record.name.trim() === person.holder.name.trim() ? "" : person.holder.name;
}
