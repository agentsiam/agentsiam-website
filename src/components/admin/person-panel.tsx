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
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-text">
          {WHOSE[person.case]}:{" "}
          <Link href={title.href} className="text-primary hover:underline">
            {title.label}
          </Link>
        </h2>
        <Link href={holder.href} className={BUTTON}>
          Edit their details
        </Link>
      </div>
      {/* Label above value on a phone, side by side from sm up, as the contact panel does. */}
      <dl className="mt-3 grid grid-cols-1 gap-y-1.5 sm:grid-cols-[max-content_1fr] sm:gap-x-6">
        {name ? (
          <div className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">Person</dt>
            <dd className="min-w-0 text-text">
              <Link href={holder.href} className="text-primary hover:underline">
                {name}
              </Link>
            </dd>
          </div>
        ) : null}
        {person.mainChannel ? (
          <div className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">Main channel</dt>
            <dd className="min-w-0 text-text">
              <ChannelTag channel={person.mainChannel} />
            </dd>
          </div>
        ) : null}
        {person.channels ? (
          <div className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">Channels</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{person.channels}</dd>
          </div>
        ) : null}
        {person.details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">{label}</dt>
            <dd className="min-w-0 text-text wrap-anywhere">{value}</dd>
          </div>
        ))}
        {person.details.length === 0 ? (
          <div className="contents">
            <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">Details</dt>
            <dd className="min-w-0 text-muted">none recorded yet</dd>
          </div>
        ) : null}
        <div className="contents">
          <dt className="text-muted max-sm:mt-1.5 max-sm:text-xs">Last contact</dt>
          <dd className="min-w-0 text-text">
            {person.lastContactDate ? proseDate(person.lastContactDate) : <span className="text-muted">{person.record ? "none recorded" : "no owner lead or partner to record it on"}</span>}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted">
        Details live on the person, not the house, so a change there shows on every house they run.
      </p>
      {person.status ? <p className="mt-1 text-xs text-deep-gold">This person is marked {person.status}.</p> : null}
    </section>
  );
}
