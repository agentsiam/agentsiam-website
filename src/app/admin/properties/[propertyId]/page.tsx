import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { ContactPanel } from "@/components/admin/contact-panel";
import { ChannelTag } from "@/components/admin/mine-switch";
import { ADMIN_PROPERTIES, adminLeadPath, adminOwnerPath, NEW_RECORD } from "@/lib/admin/routes";
import { PROPERTY } from "@/lib/admin/records";
import {
  listPoolPhotos,
  OWNER_ID,
  readAvailability,
  PROPERTY_ID,
  contactOfProperty,
  readContactsIfAny,
  readOwnerLead,
  readOwnerLeads,
  readProperty,
  storeProblem,
} from "@/lib/admin/store";
import { PoolPhotos } from "@/components/admin/pool-photos";
import { AvailabilityPanel } from "@/components/admin/availability-panel";
import { entriesOf, isReadable, type AvailabilityEntry } from "@/lib/admin/availability";
import { today } from "@/lib/admin/types";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { emptyPoolProperty, offeredTo } from "@/lib/admin/types";
import { otaCheckLinks } from "@/lib/admin/ota-links";
import { INPUT } from "@/components/admin/fields";

/** One pool property. `offered_to` is shown and not edited: it is written when the property
 * is put to a renter lead, on the shortlist rather than here. */

export const dynamic = "force-dynamic";

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ propertyId: string }>;
  searchParams: Promise<{ owner?: string; from?: string; to?: string; adults?: string }>;
}) {
  await requireSession();
  const { propertyId } = await params;

  const isNew = propertyId === NEW_RECORD;
  if (!isNew && !PROPERTY_ID.test(propertyId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values = emptyPoolProperty();
  // A new property added from an owner lead's page arrives with that lead as its owner.
  const query = await searchParams;
  const fromOwner = query.owner ?? "";
  if (isNew && OWNER_ID.test(fromOwner)) values = { ...values, owner_lead_id: fromOwner };
  if (!isNew) {
    const property = await readProperty(propertyId);
    if (!property) notFound();
    values = property;
  }

  const offered = offeredTo(values.offered_to);
  // Dates typed in the check form below, carried in the address so the links are shareable.
  const checkFrom = /^\d{4}-\d{2}-\d{2}$/.test(query.from ?? "") ? query.from! : "";
  const checkTo = /^\d{4}-\d{2}-\d{2}$/.test(query.to ?? "") ? query.to! : "";
  const checkAdults = /^\d{1,2}$/.test(query.adults ?? "") ? Number(query.adults) : null;
  const checkStay = checkFrom && checkTo && checkFrom < checkTo ? { checkIn: checkFrom, checkOut: checkTo, adults: checkAdults } : null;
  const checkLinks = isNew ? [] : otaCheckLinks(values, checkStay);
  const ownerId = (values.owner_lead_id ?? "").trim();
  const owner =
    !isNew && OWNER_ID.test(ownerId) ? await readOwnerLead(ownerId).catch(() => null) : null;
  // The owner as a Contact, through the owner lead or the row's own link. Soft, like the
  // photos: the pool row's own contact cells, in the form below, are still there.
  const ownerContact = isNew
    ? null
    : contactOfProperty(values, owner ? [owner] : [], await readContactsIfAny().catch(() => []));
  const siteHouse = isNew ? undefined : siteHouseOfPoolRow(values.property_id);
  // Fails soft: a folder that cannot be read costs the gallery, never the record.
  const photos = isNew ? [] : await listPoolPhotos(values.property_id).catch(() => []);
  // Soft as well: a file that cannot be read is said in the block, and the record still opens.
  let availability: AvailabilityEntry[] = [];
  let availabilityProblem: string | null = null;
  if (!isNew) {
    try {
      availability = await readAvailability();
    } catch (error) {
      availabilityProblem = error instanceof Error ? error.message : "The availability answers could not be read.";
    }
  }
  const ownAvailability = entriesOf(availability, values.property_id);
  // Owner lead is picked from the owner leads, shown with each owner's name, rather than typed.
  // Soft: if they cannot be read the field stays a text box, and the save still checks the ID.
  const ownerLeads = await readOwnerLeads().catch(() => null);
  const spec = ownerLeads
    ? {
        ...PROPERTY,
        fields: PROPERTY.fields.map((field) =>
          field.key === "owner_lead_id"
            ? {
                ...field,
                kind: "select" as const,
                options: ownerLeads.map((lead) => lead.lead_id),
                optionLabels: Object.fromEntries(
                  ownerLeads.map((lead) => [lead.lead_id, `${lead.lead_id} ${lead.name}`.trim()]),
                ),
              }
            : field,
        ),
      }
    : PROPERTY;
  const unreadableAvailability = availability
    .filter((entry) => entry.property_id === values.property_id && !isReadable(entry))
    .map((entry) => entry.availability_id);

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        {isNew ? "New property" : `${values.property_id} ${values.name}`}
      </h1>

      {!isNew ? (
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {owner ? (
            <Link
              href={adminOwnerPath(owner.lead_id)}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-bg px-3 py-1.5 text-text transition-colors duration-150 hover:bg-surface-2"
            >
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">
                Owner lead {owner.lead_id}
              </span>
              {owner.name}
              {/* Read from the owner lead on every load, never copied onto the pool row, so a
                  change there shows here at once. */}
              <span className="text-muted">·</span>
              <ChannelTag channel={owner.main_channel ?? ""} />
            </Link>
          ) : (
            <span className="rounded-full border border-dashed border-hairline px-3 py-1.5 text-muted">
              {ownerId ? `Owner lead ${ownerId} not found` : "No owner lead linked"}
            </span>
          )}
          {siteHouse ? (
            <a
              href={`/${siteHouse.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-bg px-3 py-1.5 text-text transition-colors duration-150 hover:bg-surface-2"
            >
              <span className="rounded-full bg-wash-gold px-2 py-0.5 text-xs font-semibold text-deep-gold">
                agentsiam.com
              </span>
              {siteHouse.title}
            </a>
          ) : null}
        </div>
      ) : null}

      {ownerContact ? <ContactPanel contact={ownerContact} title="Owner" /> : null}

      {offered.length > 0 ? (
        <p className="mt-2 text-sm text-muted">
          Offered to{" "}
          {offered.map((leadId, index) => (
            <span key={leadId}>
              {index > 0 ? ", " : ""}
              <Link href={adminLeadPath(leadId)} className="text-primary hover:underline">
                {leadId}
              </Link>
            </span>
          ))}
          . That column is written when a property is put to a lead, on the shortlist.
        </p>
      ) : null}

      {checkLinks.length > 0 ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <h2 className="text-base font-semibold text-text">Check dates on Booking.com and Agoda</h2>
          <p className="mt-1 text-xs text-muted">
            Opens each listing with the dates filled in. Read what it shows, then record the answer below. Its Airbnb calendar, if it has one, is read automatically.
          </p>
          {/* A plain GET form: the dates go into the address and the links are drawn on the server. */}
          <form method="get" className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-muted">
              Check-in
              <input type="date" name="from" defaultValue={checkFrom} className={INPUT} />
            </label>
            <label className="text-xs text-muted">
              Check-out
              <input type="date" name="to" defaultValue={checkTo} className={INPUT} />
            </label>
            <label className="text-xs text-muted">
              Adults
              <input type="number" name="adults" min={1} max={50} defaultValue={checkAdults ?? ""} className={INPUT} />
            </label>
            <button type="submit" className="rounded-full border border-hairline px-3 py-1.5 text-sm text-text hover:bg-surface-2">
              Fill in
            </button>
          </form>
          <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
            <span className="text-muted">{checkStay ? `${checkFrom} to ${checkTo} on` : "Open the listing on"}</span>
            {checkLinks.map((link) => (
              <a key={link.site} href={link.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                {link.site}
              </a>
            ))}
          </p>
          {checkFrom && checkTo && !checkStay ? (
            <p className="mt-2 text-xs text-deep-red">Check-out has to be after check-in.</p>
          ) : null}
        </section>
      ) : null}

      {!isNew ? (
        <AvailabilityPanel
          propertyId={values.property_id}
          entries={ownAvailability}
          unreadable={unreadableAvailability}
          today={today()}
          problem={availabilityProblem}
        />
      ) : null}

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <h2 className="text-base font-semibold text-text">
            {photos.length === 0 ? "Photos" : `Photos (${photos.length})`}
          </h2>
          <PoolPhotos propertyId={values.property_id} names={photos} />
        </section>
      ) : null}

      <RowForm
        spec={spec}
        values={values as unknown as Record<string, string>}
        isNew={isNew}
        backTo={ADMIN_PROPERTIES}
        newRowBase={ADMIN_PROPERTIES}
      />
    </>
  );
}
