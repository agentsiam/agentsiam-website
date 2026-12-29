import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { adminContactPath } from "@/lib/admin/routes";
import type { Contact } from "@/lib/admin/types";

/**
 * A Contact's details where a record points at it: an owner lead, a pool house. Read only
 * here; the details are edited on the contact's own page, which is the one place they live
 * (CRM migration phase 3a).
 */
export function ContactPanel({ contact, title = "Their details" }: { contact: Contact; title?: string }) {
  const all: [string, string][] = [
    ["Email", contact.email],
    ["Phone", contact.phone],
    ["LINE ID", contact.line_id],
    ["Other ways to reach them", contact.contact_notes],
  ];
  const rows = all.filter(([, value]) => value?.trim());
  const empty = all.filter(([, value]) => !value?.trim());
  return (
    <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-text">{title}</h2>
        <Link
          href={adminContactPath(contact.contact_id)}
          aria-label="Edit their details"
          className="shrink-0 rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          Edit
        </Link>
      </div>
      <p className="mt-3 text-text wrap-anywhere">
        <Link href={adminContactPath(contact.contact_id)} className="font-semibold text-primary hover:underline">
          {shownName(contact)}
        </Link>
      </p>
      <dl className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {empty.length > 0 ? (
        <p className="mt-3 text-xs text-muted">Not filled in: {empty.map(([label]) => label).join(", ")}</p>
      ) : null}
      <p className="mt-2 text-xs text-muted">
        Kept on the person, the same on every lead and house of theirs.
      </p>
      {contact.status !== "active" ? (
        <p className="mt-1 text-xs text-deep-gold">This person is marked {contact.status}.</p>
      ) : null}
    </section>
  );
}
