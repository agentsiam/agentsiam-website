import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { Highlights } from "@/components/admin/highlights";
import { PersonPanel } from "@/components/admin/person-panel";
import { ADMIN_PROPERTIES, adminLeadPath, NEW_RECORD } from "@/lib/admin/routes";
import { PROPERTY } from "@/lib/admin/records";
import {
  OWNER_ID,
  POOL_FILE,
  readActivity,
  readAvailability,
  PROPERTY_ID,
  readContactsIfAny,
  readOwnerLeads,
  readPartners,
  readProperty,
  readPageJson,
  readPagePhotos,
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
import { entriesOf, headline, isReadable, periodsOf, type AvailabilityEntry } from "@/lib/admin/availability";
import { today } from "@/lib/admin/types";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { pageStamp, switchNeeds } from "@/lib/admin/house-page";
import { LIVE_HOUSES } from "@/lib/admin/live-houses";
import { publicFacts } from "@/lib/admin/public-facts";
import { HousePageForm } from "@/components/admin/house-page-form";
import { emptyPoolProperty, offeredTo } from "@/lib/admin/types";
import { ClosedNotice, CloseProperty } from "@/components/admin/close-property";
import { isClosedHouse, specForPoolRow } from "@/lib/admin/pool-state";
import { PdfLink, type PdfNeed } from "@/components/admin/pdf-link";
import { pdfPath } from "@/lib/pdf/link";
import { priceGaps } from "@/lib/pdf/sheet";
import { guestLimit } from "@/lib/admin/guest-limit";
import { pdfFactGaps } from "@/lib/admin/key-facts";
import { areaBySlug } from "@/lib/areas";
import { SITE_URL } from "@/lib/site";

/**
 * One pool property. Under the name, the house in one line, then its price, whether it is free,
 * who it was offered to and its page. The wide column is what changes, availability first, then
 * the price and the house's own facts; beside it, what is still missing, its PDFs and its owner.
 *
 * `offered_to` is shown and not edited: it is written when the property
 * is put to a guest lead, on the shortlist rather than here.
 */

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
  const siteHouse = isNew ? undefined : siteHouseOfPoolRow(values.property_id);
  // Fails soft: a folder that cannot be read costs the gallery, never the record.
  const evidence = isNew ? null : await readPropertyEvidence(values.property_id).catch(() => null);
  const priceBook = isNew ? null : await readPriceBook().catch(() => null);
  const ratePct = priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null;
  const photos = (evidence ?? NO_EVIDENCE).photos;
  const never = Object.fromEntries(
    Object.entries(evidence?.tags ?? {}).flatMap(([name, tag]) => (tag.exclude ? [[name, tag.exclude]] : [])),
  );
  // What page.json says now, which the live page may still be catching up with.
  const pageFile = isNew ? null : await readPageJson(values.property_id).catch(() => "page.json could not be read. Reload the page.");
  const pagePhotos = siteHouse ? await readPagePhotos(values.property_id).catch(() => null) : null;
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
          evidence,
          Boolean(siteHouse),
          listingState(values, ratePct, pagePhotos, pageFile),
        );
  const choices: Record<string, { options: string[]; optionLabels: Record<string, string> }> = {};
  if (ownerLeads) {
    choices.owner_lead_id = {
      options: ownerLeads.map((lead) => lead.lead_id),
      optionLabels: Object.fromEntries(
        ownerLeads.map((lead) => [lead.lead_id, `${lead.lead_id} ${shownName(lead)}`.trim()]),
      ),
    };
  }
  if (partners) {
    choices.partner_id = {
      options: partners.map((partner) => partner.partner_id),
      optionLabels: Object.fromEntries(
        partners.map((partner) => [partner.partner_id, `${partner.partner_id} ${shownName(partner)}`.trim()]),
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

  // What holds each PDF, named as the form names it and pointing at the field that settles it.
  const labelOf = (key: string) => PROPERTY.fields.find((field) => field.key === key)?.label ?? key;
  const factNeeds: PdfNeed[] = [
    ...pdfFactGaps(values).map(({ key }) => ({ field: key, label: labelOf(key) })),
    ...photoGaps(evidence ?? NO_EVIDENCE).missing.map(
      (label) => ({ label }),
    ),
  ];
  const priceNeeds: PdfNeed[] = priceGaps(values, ratePct, Boolean(siteHouse)).map(({ key, problem }) => ({
    field: key,
    label: labelOf(key),
    ...(key === "g2_terms_agreed" ? { setTo: "Yes" } : {}),
    ...(problem ? { problem } : {}),
  }));
  const monthly = (values.monthly_short_let_thb ?? "").trim();
  const nightly = (values.nightly_from_thb ?? "").trim();
  const activity = isNew ? null : await readActivity(POOL_FILE, values.property_id);
  // The house in one line, as a person would say it.
  const count = (value: string | undefined, one: string, many: string) => {
    const text = (value ?? "").trim();
    return text ? (/^\d/.test(text) ? `${text} ${text === "1" ? one : many}` : text) : "";
  };
  const limit = guestLimit(values);
  const summary = [
    values.property_type,
    count(values.bedrooms, "bedroom", "bedrooms"),
    count(values.bathrooms, "bathroom", "bathrooms"),
    limit.from
      ? `${limit.guests} guests, counted from its ${limit.from}`
      : count(values.max_guests, "guest", "guests"),
    areaBySlug(values.area_key)?.name ?? values.area,
  ]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(", ");
  const switchFacts = {
    row: values,
    ratePct,
    closed: isClosedHouse(values),
    photos: (evidence ?? NO_EVIDENCE).page.length,
    taken: LIVE_HOUSES.filter((one) => one.row !== values.property_id).map((one) => one.house.slug),
  };
  const facts = publicFacts(values, ratePct);
  const housePage = (
    <HousePageForm
      propertyId={values.property_id}
      file={pageFile}
      stamp={pageStamp(typeof pageFile === "string" ? null : pageFile)}
      live={siteHouse?.slug ?? null}
      name={values.name}
      point={values.public_point ?? ""}
      closed={isClosedHouse(values)}
      needs={typeof pageFile === "string" ? [pageFile] : switchNeeds(pageFile, switchFacts)}
      suggested={values.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}
      auto={{ guests: facts.facts?.maxGuests ?? null, nights: facts.facts?.minStay ?? null }}
    />
  );
  const none = (words: string) => <span className="text-muted">{words}</span>;

  return (
    <>
      <h1>
        {isNew ? "New property" : `${values.property_id} ${values.name}`}
      </h1>

      {!isNew ? (
        <>
          {summary ? <p className="mt-1 text-sm text-muted">{summary}</p> : null}
          {isClosedHouse(values) ? (
            <ClosedNotice propertyId={values.property_id} status={values.status} page={siteHouse ? `/${siteHouse.slug}` : null} />
          ) : null}
          <Highlights
            items={[
              {
                label: "Price",
                value: monthly
                  ? `THB ${Number(monthly).toLocaleString("en-GB")} a month`
                  : nightly
                    ? `THB ${Number(nightly).toLocaleString("en-GB")} a night`
                    : none("not set"),
              },
              {
                label: "Availability",
                value: (
                  <a href="#availability" className="text-primary hover:underline">
                    {headline(periodsOf(ownAvailability, values.property_id, today()))}
                  </a>
                ),
              },
              {
                label: "Offered to",
                value:
                  offered.length === 0
                    ? none("nobody yet")
                    : offered.map((leadId, index) => (
                        <span key={leadId}>
                          {index > 0 ? ", " : ""}
                          <Link href={adminLeadPath(leadId)} className="text-primary hover:underline">
                            {leadId}
                          </Link>
                        </span>
                      )),
              },
              {
                label: "agentsiam.com",
                value: siteHouse ? (
                  <a href={`/${siteHouse.slug}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {siteHouse.title}
                  </a>
                ) : (
                  none("no page")
                ),
              },
            ]}
          />
        </>
      ) : null}

      <RowForm
        spec={specForPoolRow(spec, values)}
        values={values as unknown as Record<string, string>}
        isNew={isNew}
        backTo={ADMIN_PROPERTIES}
        newRowBase={ADMIN_PROPERTIES}
        listed={isNew ? undefined : Boolean(siteHouse)}
        layout={{
          top: (
            <>
          <AvailabilityPanel
            propertyId={values.property_id}
            entries={ownAvailability}
            unreadable={unreadableAvailability}
            today={today()}
            problem={availabilityProblem}
            listings={{ booking_url: values.booking_url, agoda_url: values.agoda_url }}
          />
            </>
          ),
          end: (
          <>
          {isNew ? null : housePage}
          <section id="photos" className="mt-5 scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
            <h2 className="text-base font-semibold text-text">
              {photos.length === 0 ? "Photos" : `Photos (${photos.length})`}
            </h2>
            <PoolPhotos propertyId={values.property_id} names={photos} onPage={siteHouse || pageFile !== null ? (evidence ?? NO_EVIDENCE).page : null} never={never} />
          </section>
          </>
          ),
          side: (
            <>
              <PropertyStatusPanel status={status} />
              {isClosedHouse(values) ? null : (
            <PdfLink
              priced={pdfPath(values, { priced: true })}
              unpriced={pdfPath(values, { priced: false })}
              factNeeds={status ? factNeeds : []}
              priceNeeds={priceNeeds}
              site={SITE_URL}
            />
          )}
              <PersonPanel person={person} problem={peopleProblem || undefined} />
            </>
          ),
        }}
      />

      {activity ? (
        <div className="mt-8 space-y-3">
          <ActivityPanel folded id={values.property_id} entries={activity.entries} problem={activity.problem} more={activity.more} />
          {isClosedHouse(values) ? null : (
            <CloseProperty
              propertyId={values.property_id}
              status={values.status ?? ""}
              page={siteHouse ? `/${siteHouse.slug}` : null}
              today={today()}
            />
          )}
        </div>
      ) : null}
    </>
  );
}
