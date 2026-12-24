import type { Metadata } from "next";
import { PriceBox } from "@/components/price-box";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaMap } from "@/components/area-map";
import { PhotoGallery } from "@/components/photo-gallery";
import { StayRequestForm } from "@/components/stay-request-form";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { IconChip } from "@/components/icon";
import { FEATURE_ICONS } from "@/lib/orientation";
import { PHOTOS } from "@/lib/photos.generated";
import { AREAS } from "@/lib/areas";
import { MAE_RIM_HOUSE, propertyFacts, unitKey } from "@/lib/property";
import { CONTACT_EMAIL, pageMeta, routeOgImage, SITE_NAME } from "@/lib/site";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { alt as ogAlt } from "./opengraph-image";
import type { Dictionary } from "@/i18n";
import { areaVibe } from "@/i18n/area-vibe";
import { Hl } from "@/components/hl";

/**
 * Mae Rim House, before allotment. The Cosmos House layout with an enquiry block where the
 * booking panel would be.
 *
 * Every fact is a field in MAE_RIM_HOUSE, which mirrors the property profile. Left out until
 * the profile has them: house rules, guest count, check-in times and a price. No local
 * guide: the guide was built outwards from Chang Khlan and does not reach Mae Rim, so the
 * driving times below are the profile's own measured routes instead.
 */

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.metaMaeRimTitle,
    description: t.metaMaeRimDesc,
    path: "/maerimhouse",
    locale,
    image: routeOgImage(locale, "/maerimhouse", ogAlt),
  });
}

export default async function MaeRimHousePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);
  const property = MAE_RIM_HOUSE;
  const area = AREAS.find((item) => item.slug === property.areaSlug);
  const photos = PHOTOS[property.photoSet] ?? [];
  const facts = propertyFacts(t, property);
  const typeLabel = String(t[`type_${property.type}` as keyof Dictionary] ?? property.type);

  const nearby = (property.nearby ?? []).map((place) => ({
    ...place,
    text: t[place.labelKey] as string,
  }));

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

  return (
    <div className="guest-ground">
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
          {t.maeRimTagline}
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

          {/* shape: area-map -- Where you'll be, in words and then on the map. */}
          <section className="mt-8">
            <h2 className="eyebrow">{t.whereYoullBe}</h2>
            <p className="mt-2 text-sm leading-relaxed text-body">
              {[area?.name, t.homeCity].filter(Boolean).join(", ")}
            </p>
            <p className="mt-1.5 text-[13px] text-muted">{areaVibe(t, area)}</p>
            <p className="mt-1.5 text-[13px] text-muted">{t.addressAfterBooking}</p>
          </section>

          {/* The neighbourhood on a map: a circle on the public point, never a pin. See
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

          {/* shape: fact-grid -- Getting around, by routed travel time. */}
          {nearby.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.gettingAround}
              </h2>
              <p className="mt-1.5 text-[13px] text-muted">{t.maeRimGettingAroundBody}</p>
              <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
                {nearby.map((place) => (
                  <li key={place.labelKey} className="flex items-center gap-3.5 py-3">
                    <IconChip name={place.mode === "walk" ? "walk" : "transfer"} />
                    <span className="flex-1 text-[15px] text-body">{place.text}</span>
                    <span className="shrink-0 text-right text-[13px] text-muted">
                      {(place.mode === "walk" ? t.minWalk : t.minDrive).replace("{n}", String(place.minutes))} ·{" "}
                      {t.kmShort.replace("{n}", String(place.km))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* shape: enquiry-panel -- The price, and the ask. Design system v1: the yellow and brown pairing. */}
        <section className="pair-sand rounded-[28px] bg-sand p-6">
          <PriceBox t={t} property={property} locale={locale} />
          <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
            <Hl text={t.maeRimEnquireTitle} />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-body">{t.maeRimEnquireBody}</p>
          <a href="#request" className="pill-primary mt-4">
            {t.maeRimEnquire}
          </a>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            <a className="underline hover:text-primary" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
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
          page="/maerimhouse"
          locale={locale as Locale}
          property={unitKey(property)}
          propertyName={property.title}
          privacyHref={href("/privacy-policy")}
        />
      </section>
    </div>
  );
}
