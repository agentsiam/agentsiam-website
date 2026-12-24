import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { PersonPanel } from "@/components/admin/person-panel";
import { ChannelTag } from "@/components/admin/mine-switch";
import { ADMIN_PROPERTIES, adminLeadPath, adminOwnerPath, NEW_RECORD } from "@/lib/admin/routes";
import { PROPERTY } from "@/lib/admin/records";
import {
  OWNER_ID,
  readAvailability,
  PROPERTY_ID,
  readContactsIfAny,
  readOwnerLeads,
  readPartners,
  readProperty,
  readPriceBook,
  readPropertyEvidence,
  storeProblem,
} from "@/lib/admin/store";
import { personOfProperty } from "@/lib/admin/property-person";
import { listingState } from "@/lib/admin/listing-state";
import { introductionFee } from "@/lib/admin/owner-delivery";
import { NO_EVIDENCE, photoGaps, propertyStatus } from "@/lib/admin/property-status";
import { PropertyStatusPanel } from "@/components/admin/property-status-panel";
import { PoolPhotos } from "@/components/admin/pool-photos";
import { AvailabilityPanel } from "@/components/admin/availability-panel";
import { entriesOf, isReadable, type AvailabilityEntry } from "@/lib/admin/availability";
import { today } from "@/lib/admin/types";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { emptyPoolProperty, offeredTo } from "@/lib/admin/types";
import { PdfLink } from "@/components/admin/pdf-link";
import { pdfPath } from "@/lib/pdf/link";
import { priceGap } from "@/lib/pdf/sheet";
import { photoSet } from "@/lib/photos";
import { SITE_URL } from "@/lib/site";

/** One pool property. `offered_to` is shown and not edited: it is written when the property
 * is put to a guest lead, on the shortlist rather than here. */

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
  const siteHouse = isNew ? undefined : siteHouseOfPoolRow(values.property_id);
  // Fails soft: a folder that cannot be read costs the gallery, never the record.
  const evidence = isNew ? null : await readPropertyEvidence(values.property_id).catch(() => null);
  const priceBook = isNew ? null : await readPriceBook().catch(() => null);
  const ratePct = priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null;
  const photos = (evidence ?? NO_EVIDENCE).photos;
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
  // Owner lead and partner are picked from their own records, each shown with its name, rather
  // than typed: an ID typed from memory is the one way either link is silently wrong. Soft, and
  // one list at a time: a list that cannot be read leaves its own field a text box, and the
  // save still checks the ID against the field's pattern either way.
  const [ownerLeads, partners, contacts] = await Promise.all([
    readOwnerLeads().catch(() => null),
    readPartners().catch(() => null),
    readContactsIfAny().catch(() => null),
  ]);
  const owner = ownerLeads?.find((lead) => lead.lead_id === ownerId) ?? null;
  // The house's contact details, read live from the person linked to it: a change there shows
  // here at once, and nothing is copied onto the pool row. Soft like the photos, but said: a
  // list that cannot be read would otherwise read as nobody linked.
  const peopleProblem =
    ownerLeads && partners && contacts
      ? ""
      : "The owner leads, partners or contacts could not be read, so this house's contact details cannot be shown. Reload the page to try again.";
  const person =
    isNew || peopleProblem
      ? null
      : personOfProperty(values, { leads: ownerLeads ?? [], partners: partners ?? [], contacts: contacts ?? [] });
  const status =
    isNew || peopleProblem || !evidence
      ? null
      : propertyStatus(
          values,
          { leads: ownerLeads ?? [], partners: partners ?? [], contacts: contacts ?? [] },
          { ...evidence, sitePhotos: siteHouse ? photoSet(siteHouse.photoSet).length : 0 },
          Boolean(siteHouse),
          siteHouse ? listingState(values, ratePct) : null,
        );
  const choices: Record<string, { options: string[]; optionLabels: Record<string, string> }> = {};
  if (ownerLeads) {
    choices.owner_lead_id = {
      options: ownerLeads.map((lead) => lead.lead_id),
      optionLabels: Object.fromEntries(
        ownerLeads.map((lead) => [lead.lead_id, `${lead.lead_id} ${lead.name}`.trim()]),
      ),
    };
  }
  if (partners) {
    choices.partner_id = {
      options: partners.map((partner) => partner.partner_id),
      optionLabels: Object.fromEntries(
        partners.map((partner) => [partner.partner_id, `${partner.partner_id} ${partner.name}`.trim()]),
      ),
    };
  }
  const spec =
    Object.keys(choices).length === 0
      ? PROPERTY
      : {
          ...PROPERTY,
          fields: PROPERTY.fields.map((field) => {
            const choice = choices[field.key];
            return choice ? { ...field, kind: "select" as const, ...choice } : field;
          }),
        };
  const unreadableAvailability = availability
    .filter((entry) => entry.property_id === values.property_id && !isReadable(entry))
    .map((entry) => entry.availability_id);

  // The PDF's photos live in their own panel, so Key facts only says whether there are enough.
  const sitePhotos = siteHouse ? photoSet(siteHouse.photoSet).length : 0;
  const photosShort = photoGaps({ ...(evidence ?? NO_EVIDENCE), sitePhotos }).missing;
  const photoLine = (
    <p className="border-t border-hairline pt-4 text-sm text-muted">
      <a href="#photos" className="font-semibold text-text hover:underline">
        Photos
      </a>
      {photosShort.length > 0 ? (
        <span className="ml-2 rounded-full bg-wash-gold px-2 py-0.5 text-xs font-semibold text-deep-gold">
          Needed for the PDF: {photosShort.join("; ")}
        </span>
      ) : (
        ` ${Math.max(photos.length, sitePhotos)}, enough for the PDF.`
      )}
    </p>
  );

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

      {!isNew ? (
        <PdfLink
          priced={pdfPath(values, { priced: true })}
          unpriced={pdfPath(values, { priced: false })}
          priceGap={priceGap(values, ratePct, Boolean(siteHouse))}
          site={SITE_URL}
          missing={status?.lines.find((line) => line.output === "pdf")?.missing ?? []}
          toCheck={status?.lines.find((line) => line.output === "pdf")?.toCheck ?? []}
        />
      ) : null}

      <RowForm
        spec={spec}
        values={values as unknown as Record<string, string>}
        isNew={isNew}
        backTo={ADMIN_PROPERTIES}
        newRowBase={ADMIN_PROPERTIES}
        listed={isNew ? undefined : Boolean(siteHouse)}
        slots={isNew ? undefined : { photos: photoLine }}
        afterNext={
          isNew ? undefined : (
            <>
              <PropertyStatusPanel status={status} />
              <PersonPanel person={person} problem={peopleProblem || undefined} />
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
              <AvailabilityPanel
                propertyId={values.property_id}
                entries={ownAvailability}
                unreadable={unreadableAvailability}
                today={today()}
                problem={availabilityProblem}
                listings={{ booking_url: values.booking_url, agoda_url: values.agoda_url }}
              />
              <section id="photos" className="mt-5 scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
                <h2 className="text-base font-semibold text-text">
                  {photos.length === 0 ? "Photos" : `Photos (${photos.length})`}
                </h2>
                <PoolPhotos propertyId={values.property_id} names={photos} />
              </section>
            </>
          )
        }
      />
    </>
  );
}
