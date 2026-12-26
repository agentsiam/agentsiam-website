import Link from "next/link";
import { ChannelTag } from "@/components/admin/mine-switch";
import { proseDate } from "@/lib/admin/dates";
import { ADMIN_OWNERS, ADMIN_PARTNERS, NEW_RECORD } from "@/lib/admin/routes";
import { personName, personTitle, type PropertyPerson } from "@/lib/admin/property-person";

const WHOSE: Record<PropertyPerson["case"], string> = {
  "owner lead contact": "Owner lead",
  "owner lead": "Owner lead",
  "owner contact": "Owner",
  "partner contact": "Partner",
  partner: "Partner",
};

const BUTTON =
  "rounded-full border border-hairline px-3 py-1.5 text-sm font-semibold text-text transition-colors duration-150 hover:bg-surface-2";

/**
 * A pool property's contact details, read live from the person linked to it, with the link to
 * edit them there. A property holds no details of its own, so with nobody linked this says so
 * and offers to link or add someone.
 */
export function PersonPanel({ person, problem }: { person: PropertyPerson | null; problem?: string }) {
  if (problem) {
    return (
      <section className="mt-5 rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">
        {problem}
      </section>
    );
  }
  if (!person) {
    return (
      <section className="mt-5 rounded-panel border border-dashed border-hairline bg-bg p-5 text-sm">
        <h2 className="text-base font-semibold text-text">No owner or partner linked</h2>
        <p className="mt-1 text-muted">
          A property holds no contact details of its own. Choose its owner lead or partner in the Owner
          and partner section, or add them first.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`${ADMIN_OWNERS}/${NEW_RECORD}`} className={BUTTON}>
            Add an owner lead
          </Link>
          <Link href={`${ADMIN_PARTNERS}/${NEW_RECORD}`} className={BUTTON}>
            Add a partner
          </Link>
        </div>
      </section>
    );
  }
  const holder = person.holder;
  const title = personTitle(person);
  const name = personName(person);
  return (
    <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-text">{WHOSE[person.case]}</h2>
        <Link
          href={holder.href}
          aria-label="Edit their details"
          className="shrink-0 rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          Edit
        </Link>
      </div>
      <p className="mt-3 text-text wrap-anywhere">
        <Link href={title.href} className="font-semibold text-primary hover:underline">
          {title.label}
        </Link>
      </p>
      <dl className="mt-3 space-y-2">
        {name && !title.label.includes(name) ? (
          <div>
            <dt className="text-xs text-muted">Person</dt>
            <dd className="min-w-0 text-text">
              <Link href={holder.href} className="text-primary hover:underline">
                {name}
              </Link>
            </dd>
          </div>
        ) : null}
        {person.mainChannel ? (
          <div>
            <dt className="text-xs text-muted">Main channel</dt>
            <dd className="min-w-0 text-text">
              <ChannelTag channel={person.mainChannel} />
            </dd>
          </div>
        ) : null}
        {person.channels ? (
          <div>
            <dt className="text-xs text-muted">Channels</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{person.channels}</dd>
          </div>
        ) : null}
        {person.details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{value}</dd>
          </div>
        ))}
        {person.details.length === 0 ? (
          <div>
            <dt className="text-xs text-muted">Details</dt>
            <dd className="min-w-0 text-muted">none recorded yet</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-xs text-muted">Last contact</dt>
          <dd className="min-w-0 text-text">
            {person.lastContactDate ? proseDate(person.lastContactDate) : <span className="text-muted">{person.record ? "none recorded" : "no owner lead or partner to record it on"}</span>}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted">
        Kept on the person, the same on every house they run.
      </p>
      {person.status ? <p className="mt-1 text-xs text-deep-gold">This person is marked {person.status}.</p> : null}
    </section>
  );
}
