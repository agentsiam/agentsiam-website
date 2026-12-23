import Link from "next/link";
import { EnquiryActions, UndoButton, type RecordChoice } from "@/components/admin/enquiry-actions";
import { Problem } from "@/components/admin/problem";
import { chatRef, readEnquiries, type Enquiries } from "@/lib/admin/enquiries";
import { bangkokDay, bangkokTime, CHANNEL_LABEL, whatsAppNumber, type Entry } from "@/lib/admin/enquiry-match";
import { proseDate } from "@/lib/admin/dates";
import { requireSession } from "@/lib/admin/guard";
import { ADMIN_ENQUIRIES, adminContactPath } from "@/lib/admin/routes";
import { readRecentInquiries, storeProblem } from "@/lib/admin/store";
import { KIND_LABEL, readWorkItems } from "@/lib/admin/work-queue";
import { recordHref } from "@/lib/admin/queue";
import { contactKeys, findRepeats, REPEAT_WINDOW_DAYS } from "@/lib/lead-match";

/**
 * Enquiries to sort: who wrote to the LINE Official Account or the WhatsApp number and is in no
 * CRM record. A person says what each is; nothing becomes a lead by itself, because booked
 * guests and suppliers write to the same two places.
 */

export const dynamic = "force-dynamic";

const SET_ASIDE = { guest: "guest", supplier: "supplier", other: "not a lead" } as const;

/** The renter lead whose website form gave this WhatsApp number. The number is not in the CRM,
 * so its fingerprint is compared, and a person confirms it. A failed read only loses the hint. */
async function suggestions(entries: Entry[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const numbers = entries.filter(({ chat }) => chat.channel === "whatsapp" && whatsAppNumber(chat.id));
  if (numbers.length === 0) return found;
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - REPEAT_WINDOW_DAYS);
  const earlier = await readRecentInquiries(since.toISOString().slice(0, 10)).catch(() => []);
  for (const { chat } of numbers) {
    const keys = contactKeys({ email: "", phone: "", whatsapp: whatsAppNumber(chat.id), line: "" });
    const match = findRepeats(keys, earlier).at(-1);
    if (match) found.set(chat.key, match.lead_id);
  }
  return found;
}

export default async function EnquiriesPage() {
  await requireSession(ADMIN_ENQUIRIES);
  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  const { items, problems } = await readWorkItems();
  if (problems.length > 0) return <Problem>{problems.join(" ")} Until it can be, the people in it would look like strangers.</Problem>;
  let read: Enquiries;
  try {
    read = await readEnquiries(items);
  } catch (error) {
    return <Problem>The messages could not be checked: {error instanceof Error ? error.message : "the store did not answer"}</Problem>;
  }
  const suggested = await suggestions(read.unsorted);
  const records: RecordChoice[] = [...items]
    .sort((a, b) => Number(a.closed) - Number(b.closed) || a.name.localeCompare(b.name))
    .map((item) => ({ id: item.id, label: `${item.name || "no name"}, ${KIND_LABEL[item.kind].toLowerCase()} ${item.id}${item.closed ? ", closed" : ""}` }));

  return (
    <>
      <h1>
        Enquiries to sort <span className="text-muted">({read.unsorted.length})</span>
      </h1>
      <p className="mt-2 text-sm text-muted">
        Who wrote to the LINE Official Account or the WhatsApp number and is not in the CRM, longest waiting first. Email,
        Messenger and the personal LINE accounts are not read here.
      </p>

      {read.unsorted.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">Nobody is waiting to be sorted.</p>
      ) : (
        <ul className="mt-6 rounded-panel border border-hairline bg-bg">
          {read.unsorted.map(({ chat, contact }) => {
            const number = chat.channel === "whatsapp" ? whatsAppNumber(chat.id) : "";
            const who = chat.name || (number ? `+${number}` : "No name");
            const match = suggested.get(chat.key);
            return (
              <li key={chat.key} className="border-b border-hairline px-4 py-4 last:border-0">
                <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
                  <span className="font-semibold text-text">{who}</span>
                  <span className="text-xs text-muted">
                    {CHANNEL_LABEL[chat.channel]}
                    {number && chat.name ? `, +${number}` : ""}, wrote {bangkokTime(chat.lastInboundTs)}
                    {chat.lastTs > chat.lastInboundTs ? ", we wrote after" : ""}
                  </span>
                </div>
                <p className="mt-1 line-clamp-3 text-sm text-text wrap-anywhere">{chat.lastBody}</p>
                {contact ? (
                  <p className="mt-1 text-xs text-deep-gold">
                    This is{" "}
                    <Link href={adminContactPath(contact.id)} className="text-primary hover:underline">
                      {contact.name}
                    </Link>
                    , a contact with no lead or partner record.
                  </p>
                ) : null}
                {match ? <p className="mt-1 text-xs text-deep-gold">The same number was on the website form of {match}. Join them if it is the same person.</p> : null}
                <EnquiryActions chat={chatRef(chat.key)} who={who} records={records} suggested={match} />
              </li>
            );
          })}
        </ul>
      )}

      {read.sorted.length > 0 ? (
        <details className="mt-8 text-sm">
          <summary className="cursor-pointer font-semibold text-text">Sorted in the last 30 days ({read.sorted.length})</summary>
          <ul className="mt-3 rounded-panel border border-hairline bg-bg">
            {read.sorted.map((one) => (
              <li key={one.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2.5 last:border-0">
                <span>
                  {one.name || "No name"},{" "}
                  {one.what === "lead" ? (
                    <Link href={recordHref(one.recordId ?? "") ?? ADMIN_ENQUIRIES} className="text-primary hover:underline">
                      {one.recordId}
                    </Link>
                  ) : (
                    SET_ASIDE[one.what]
                  )}
                  <span className="text-xs text-muted">
                    , {one.by}, {proseDate(bangkokDay(one.ts))}
                  </span>
                </span>
                <UndoButton chat={chatRef(one.key)} who={one.name || "them"} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
