import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaMap } from "@/components/area-map";
import { PhotoGallery } from "@/components/photo-gallery";
import { StayRequestForm } from "@/components/stay-request-form";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { IconChip } from "@/components/icon";
import { GUIDE_DISTANCES, GUIDE_PLACES } from "@/lib/guide.generated";
import { guideStart, guideStartLabel } from "@/lib/guide-start";
import { FEATURE_ICONS, ORIENTATION_ANCHORS } from "@/lib/orientation";
import { PHOTOS } from "@/lib/photos.generated";
import { AREAS } from "@/lib/areas";
import { COSMOS_HOUSE, propertyFacts, unitKey } from "@/lib/property";
import { CONTACT_EMAIL, pageMeta, routeOgImage, SITE_NAME } from "@/lib/site";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { alt as ogAlt } from "./opengraph-image";
import type { Dictionary } from "@/i18n";
import { areaVibe } from "@/i18n/area-vibe";

/**
 * Cosmos House, before allotment. The Lotus House page's layout with an enquiry block where
 * the booking panel would be. Every fact below is a field in COSMOS_HOUSE, which
 * mirrors the property profile. Left out until they exist: reviews, the guest FAQ (its
 * answers are Lotus House's), a price and the booking panel.
 *
 * Listed for enquiry only: in PROPERTIES, ROUTES and the sitemap like Lotus House, with
 * the enquiry block in place of booking until it has a Beds24 room.
 */

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.metaCosmosTitle,
    description: t.metaCosmosDesc,
    path: "/cosmoshouse",
    locale,
    image: routeOgImage(locale, "/cosmoshouse", ogAlt),
  });
}

export default async function CosmosHousePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);
  const property = COSMOS_HOUSE;
  const area = AREAS.find((item) => item.slug === property.areaSlug);
  const photos = PHOTOS[property.photoSet] ?? [];

  // For the price fact. Grouping only: the currency code is written in front of the number,
  // as on the tiles.
  const money = new Intl.NumberFormat(
    locale === "th" ? "th-TH-u-ca-gregory" : locale === "zh" ? "zh-Hans" : "en-GB",
    { maximumFractionDigits: 0 },
  );
  const facts = propertyFacts(t, property, { money });
  const houseRules = property.houseRuleKeys.map((key) => t[key]);
  const typeLabel = String(t[`type_${property.type}` as keyof Dictionary] ?? property.type);

  // As on the Lotus House page: a feature with no dictionary label is dropped.
  const amenities = property.features
    .map((feature) => ({
      key: feature,
      icon: FEATURE_ICONS[feature],
      label: t[`feature_${feature.replace(/-/g, "_")}` as keyof Dictionary] as
        | string
        | undefined,
    }))
    .filter((item): item is { key: string; icon: string; label: string } =>
      Boolean(item.label),
    );

  // Routed from the profile's pin by scripts/build-guide.mjs, as for Lotus House.
  const distances = GUIDE_DISTANCES[unitKey(property)] ?? {};
  // Measured from the guide's start point, never the house (src/lib/guide-start.ts), so the
  // start point itself is not listed as a destination.
  const start = guideStart(unitKey(property));
  const anchors = ORIENTATION_ANCHORS.filter((anchor) => anchor.place !== start?.name).map((anchor) => ({
    ...anchor,
    text: t[anchor.label as keyof Dictionary] as string,
    distance: distances[anchor.place],
  })).filter((anchor) => anchor.distance);

  return (
    <div>

      {/* shape: hero -- The title, then the gallery when there is photography. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-9">
        <nav aria-label={t.breadcrumbLabel} className="eyebrow">
          <Link href={href("/")} className="hit hover:text-primary">
            {SITE_NAME}
          </Link>
          {area ? (
            <>
              {" · "}
              <Link
                href={href(`/destinations/${area.slug}`)}
                className="hit hover:text-primary"
              >
                {area.name}
              </Link>
            </>
          ) : null}
          {" · "}
          {property.title}
        </nav>
        <p className="eyebrow mt-2.5">{typeLabel}</p>
        <h1 className="mt-1.5 font-headline text-[clamp(28px,5vw,40px)] font-extrabold leading-[1.1] tracking-[-0.03em]">
          {property.title}
        </h1>
        <p className="mt-2.5 max-w-[560px] text-base leading-relaxed text-body">
          {t.cosmosTagline}
        </p>
        {photos.length > 0 ? (
          <div className="mt-4.5">
            <PhotoGallery
              photos={photos}
              labels={{
                showAll: t.showAllPhotos,
                close: t.close,
                photosOf: t.photosOf,
                propertyName: property.title,
                openPhoto: t.openPhoto,
                photoPrevious: t.photoPrevious,
                photoNext: t.photoNext,
                photoZoom: t.photoZoom,
                photoLoadError: t.photoLoadError,
                photoSingle: t.photoSingle,
              }}
            />
          </div>
        ) : null}
      </section>

      <div className="mx-auto grid max-w-(--container-chrome) items-start gap-11 px-5 pb-18 pt-11 min-[900px]:grid-cols-[1fr_372px]">
        <div className="max-w-[760px]">
          {/* shape: fact-grid -- The facts, then what the place is. */}
          <dl className="flex flex-wrap gap-x-8 gap-y-3 border-b border-hairline pb-6">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="eyebrow">{fact.label}</dt>
                <dd className="mt-1 font-display text-lg font-bold tracking-[-0.015em]">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 space-y-4 text-[15px] leading-relaxed text-body">
            {property.descriptionKeys.map((key) => (
              <p key={key}>{t[key]}</p>
            ))}
          </div>

          {/* shape: honest-section -- What this place is not. */}
          <section className="mt-8 rounded-panel bg-wash-red px-6 py-5.5">
            <h2 className="eyebrow text-deep-red">{t.whatThisPlaceIsNot}</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {[...houseRules, t.childSupervision].map((rule) => (
                <li key={rule} className="flex gap-2.5 text-sm leading-normal text-body">
                  <span aria-hidden="true" className="font-bold text-deep-red">
                    ·
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* shape: fact-grid -- What this place has. */}
          {amenities.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.whatThisHas}
              </h2>
              <ul className="mt-4 grid gap-3.5 sm:grid-cols-2">
                {amenities.map((item) => (
                  <li key={item.key} className="flex items-center gap-3">
                    <IconChip name={item.icon} />
                    <span className="text-[15px] text-body">{item.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* shape: fact-grid -- Good to know, and where you will be. */}
          <section className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h2 className="eyebrow">{t.goodToKnow}</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">
                {t.checkIn} {property.checkIn} · {t.checkOut} {property.checkOut}
              </p>
            </div>
            <div>
              <h2 className="eyebrow">{t.whereYoullBe}</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">
                {[area?.name, t.homeCity].filter(Boolean).join(", ")}
              </p>
              <p className="mt-1.5 text-[13px] text-muted">{areaVibe(t, area)}</p>
              <p className="mt-1.5 text-[13px] text-muted">{t.addressAfterBooking}</p>
            </div>
          </section>

          {/* shape: area-map -- The neighbourhood on a map: a circle on the public point, never a pin. See
              AreaMap for why. */}
          <figure className="mt-5">
            <AreaMap
              lat={property.lat}
              lng={property.lng}
              label={t.areaMapLabel.replace("{name}", property.title)}
              radius={property.mapRadius}
            />
            <figcaption className="mt-2 text-[13px] text-muted">{t.areaMapNote}</figcaption>
          </figure>

          {/* shape: fact-grid -- Getting around, by routed drive time. */}
          {anchors.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.gettingAround}
              </h2>
              <p className="mt-1.5 text-[13px] text-muted">{t.gettingAroundBody.replace("{place}", start ? guideStartLabel(start.name) : "")}</p>
              <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
                {anchors.map((anchor) => (
                  <li key={anchor.place} className="flex items-center gap-3.5 py-3">
                    <IconChip name={anchor.icon} />
                    <span className="flex-1 text-[15px] text-body">{anchor.text}</span>
                    <span className="shrink-0 text-right text-[13px] text-muted">
                      {[
                        anchor.distance.walk !== null
                          ? t.minWalk.replace("{n}", String(anchor.distance.walk))
                          : null,
                        anchor.distance.drive !== null
                          ? t.minDrive.replace("{n}", String(anchor.distance.drive))
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
        {/* shape: closing-cta -- Not open for bookings yet: ask instead. */}
        <section className="rounded-panel bg-surface p-6">
          <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
            {t.cosmosNotOpenTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-body">{t.cosmosNotOpenBody}</p>
          <a href="#request" className="pill-primary mt-4">
            {t.cosmosEnquire}
          </a>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            <a className="underline hover:text-primary" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>

        {/* shape: cross-link -- The local guide, as on Lotus House, with times routed from this house. */}
        <section className="rounded-panel bg-surface p-6">
          <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
            {t.guideCardTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-body">
            {t.guideCardBody.replace("{n}", String(GUIDE_PLACES.length))}
          </p>
          <Link href={href(`/${property.slug}/local-guide`)} className="pill-primary mt-4">
            {t.guideCardLink}
          </Link>
        </section>
        </div>
      </div>

      {/* shape: contact-form -- The request form, carrying this property's slug, so the inquiry is recorded as a
          question about this house rather than as an open requirement. It replaced a mailto
          link, which persisted nothing at all. */}
      <section
        id="request"
        /* The page gutter, which this section did not have. It sits after the grid that
           wraps the rest of the page, so it inherited no `px-5` and no measure: the
           heading and the form panel ran edge to edge on a phone, with the panel's own
           border flush against both sides of the screen, and the form stretched the full
           width of a desktop. The prose container is what /house-for-rent-chiang-mai
           already uses for the same form. */
        className="mx-auto mt-12 max-w-(--container-prose) scroll-anchor px-5 pb-18"
      >
        <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
          {t.hfrFormTitle}
        </h2>
        <StayRequestForm
          labels={stayRequestLabels(t)}
          areas={AREAS.map((item) => item.name)}
          defaultArea={area?.name ?? ""}
          defaultBedrooms={property.bedrooms}
          page="/cosmoshouse"
          locale={locale as Locale}
          property={unitKey(property)}
          propertyName={property.title}
          privacyHref={href("/privacy-policy")}
        />
      </section>
    </div>
  );
}
