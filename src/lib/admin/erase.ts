import { contactKeys } from "@/lib/lead-match";
import { forgetChats } from "./enquiries";
import { eraseRefusal, isErased, traceOf } from "./erase-rules";
import {
  eraseContactRow,
  eraseLeadFiles,
  eraseLeadRow,
  findMentions,
  readClients,
  readContactsIfAny,
  readInquiry,
  readLead,
  readOwnerLead,
  readOwnerLeads,
  readPartners,
  RefusedError,
  StoreError,
} from "./store";

export type EraseResult = {
  /** What was removed, in words. */
  erased: string[];
  /** Records that still name the person, by ID or file, for somebody to read. */
  mentioned: string[];
  /** What this site cannot reach. */
  byHand: string[];
};

/**
 * Erase one lead's personal data everywhere this site keeps it: the LINE and WhatsApp
 * conversations and drafts, the enquiry, shortlist and activity files, the owner's Contact, then
 * the row. The row goes last because it holds the handles the rest is found by, so an erase that
 * failed part way is finished by running it again.
 */
export async function eraseLead(kind: "owner" | "renter", id: string, who: string): Promise<EraseResult> {
  const row = (kind === "owner" ? await readOwnerLead(id) : await readLead(id)) as unknown as Record<string, string> | null;
  if (!row) throw new RefusedError(`${id} is not in the CRM.`);
  if (isErased(row)) throw new RefusedError(`${id} is already erased.`);
  const refused = eraseRefusal(kind, row);
  if (refused) throw new RefusedError(refused);

  const erased: string[] = [];
  const byHand: string[] = [];
  let contact: Record<string, string> | null = null;
  let contactKept = "";
  if (kind === "owner") {
    const client = (await readClients()).find((one) => (one.values.source_lead_id ?? "").trim() === id);
    if (client) throw new RefusedError(`${id} is owner client ${client.client_id}, whose records are kept. Nothing was erased.`);
    const contactId = (row.contact_id ?? "").trim();
    if (contactId) {
      contact = ((await readContactsIfAny()).find((one) => one.contact_id === contactId) ?? null) as Record<string, string> | null;
      const [leads, partners] = await Promise.all([readOwnerLeads(), readPartners()]);
      const shared = [
        ...leads.filter((one) => one.lead_id !== id && (one.contact_id ?? "").trim() === contactId).map((one) => one.lead_id),
        ...partners.filter((one) => (one.contact_id ?? "").trim() === contactId).map((one) => one.partner_id),
      ];
      if (shared.length > 0) contactKept = `Contact ${contactId}, kept because ${shared.join(" and ")} still ${shared.length === 1 ? "uses" : "use"} it.`;
    }
  }

  const people = contact ? [row, contact] : [row];
  const trace = traceOf(people);
  // A guest's number is only on the enquiry, as a fingerprint, and that file goes too. So one that
  // cannot be read stops the erase here, before anything is removed.
  const inquiry = kind === "renter" ? await readInquiry(id) : null;
  const chats = await forgetChats({
    recordId: id,
    lineUserIds: people.map((one) => (one.line_user_id ?? "").trim()).filter(Boolean),
    phones: trace.phones,
    isTheirs: (number) => {
      const held = new Set(inquiry?.contact_keys ?? []);
      return contactKeys({ email: "", phone: "", whatsapp: number, line: "" }).some((key) => held.has(key));
    },
  });
  if (chats === null) byHand.push("LINE and WhatsApp conversations: the message store is not connected here.");
  else if (chats > 0) erased.push(`${chats} LINE or WhatsApp ${chats === 1 ? "conversation" : "conversations"} on this site, with their drafts`);

  const files = await eraseLeadFiles(kind, id, who);
  if (files.length > 0) erased.push(`Files: ${files.join(", ")}`);
  if (contact && !contactKept) {
    await eraseContactRow(contact.contact_id, who);
    erased.push(`Contact ${contact.contact_id}`);
  }
  await eraseLeadRow(kind, id, who);
  erased.push(`The details, notes and history of ${id}`);

  if (contactKept) byHand.push(contactKept);
  // The erase is done by now, so a search that fails is said and never reads as a failed erase.
  let mentioned: string[] = [];
  try {
    mentioned = await findMentions(trace, id);
  } catch (error) {
    if (!(error instanceof StoreError)) throw error;
    byHand.push("The other CRM records could not be searched for their name: look through them.");
  }
  byHand.push(
    "Emails in hi@agentsiam.com, the newsletter list if they joined it, and any photo or screenshot of theirs.",
    "Chats in the LINE and WhatsApp apps themselves, and Buzz threads that name them.",
    "Earlier versions of these files in GitHub's history, which this cannot remove.",
  );
  return { erased, mentioned, byHand };
}
