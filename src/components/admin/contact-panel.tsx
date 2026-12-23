import Link from "next/link";
import { adminContactPath } from "@/lib/admin/routes";
import type { Contact } from "@/lib/admin/types";

/**
 * A Contact's details where a record points at it: an owner lead, a pool house. Read only
 * here; the details are edited on the contact's own page, which is the one place they live
 * (CRM migration phase 3a).
 */
export function ContactPanel({ contact, title = "Their details" }: { contact: Contact; title?: string }) {
  const rows: [string, string][] = [
    ["Email", contact.email],
    ["Phone", contact.phone],
    ["LINE ID", contact.line_id],
    ["Other ways to reach them", contact.contact_notes],
  ];
  return (
    <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-text">
          {title}:{" "}
          <Link href={adminContactPath(contact.contact_id)} className="text-primary hover:underline">
            {contact.name}
          </Link>
        </h2>
        <Link
          href={adminContactPath(contact.contact_id)}
          className="rounded-full border border-hairline px-3 py-1.5 text-sm font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          Edit their details
        </Link>
      </div>
      {/* Label above value on a phone, side by side from sm up: two columns at 390px squeezed
          an email address into a third of the width and broke it mid-word. */}
      <dl className="mt-3 grid grid-cols-1 gap-y-1.5 sm:grid-cols-[max-content_1fr] sm:gap-x-6">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">{label}</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{value?.trim() ? value : <span className="text-muted">none</span>}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">
        Kept on the person, so they are the same on every lead, partner and house they are linked to.
      </p>
      {contact.status !== "active" ? (
        <p className="mt-1 text-xs text-deep-gold">This person is marked {contact.status}.</p>
      ) : null}
    </section>
  );
}
