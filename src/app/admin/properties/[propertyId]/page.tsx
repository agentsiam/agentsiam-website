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
import { PoolPhotos, SitePhotos } from "@/components/admin/pool-photos";
import { AvailabilityPanel } from "@/components/admin/availability-panel";
import { entriesOf, isReadable, type AvailabilityEntry } from "@/lib/admin/availability";
import { today } from "@/lib/admin/types";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { emptyPoolProperty, offeredTo } from "@/lib/admin/types";
import { photoSet } from "@/lib/photos";

/** One pool property. `offered_to` is shown and not edited: it is written when the property
 * is put to a renter lead, on the shortlist rather than here. */

export const dynamic = "force-dynamic";

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ propertyId: string }>;
  searchParams: Promise<{ owner?: string }>;
}) {
  await requireSession();
  const { propertyId } = await params;

  const isNew = propertyId === NEW_RECORD;
  if (!isNew && !PROPERTY_ID.test(propertyId)) notFound();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let values = emptyPoolProperty();
  // A new property added from an owner lead's page arrives with that lead as its owner.
  const fromOwner = (await searchParams).owner ?? "";
  if (isNew && OWNER_ID.test(fromOwner)) values = { ...values, owner_lead_id: fromOwner };
  if (!isNew) {
    const property = await readProperty(propertyId);
    if (!property) notFound();
    values = property;
  }

  const offered = offeredTo(values.offered_to);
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
  // A house listed on agentsiam.com keeps its photos with its page, and nothing files a second
  // copy in the pool folder, so an empty folder falls back to the listing's own photos.
  const sitePhotos = photos.length === 0 && siteHouse ? photoSet(siteHouse.photoSet) : [];
  const photoCount = photos.length || sitePhotos.length;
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

      {!isNew ? (
        <AvailabilityPanel
          propertyId={values.property_id}
          entries={ownAvailability}
          unreadable={unreadableAvailability}
          today={today()}
          problem={availabilityProblem}
          listings={{ booking_url: values.booking_url, agoda_url: values.agoda_url }}
        />
      ) : null}

      {!isNew ? (
        <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
          <h2 className="text-base font-semibold text-text">
            {photoCount === 0 ? "Photos" : `Photos (${photoCount})`}
          </h2>
          {sitePhotos.length > 0 ? (
            <>
              <p className="mt-2 text-sm text-muted">From the house&apos;s page on agentsiam.com.</p>
              <SitePhotos photos={sitePhotos} />
            </>
          ) : (
            <PoolPhotos propertyId={values.property_id} names={photos} />
          )}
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
