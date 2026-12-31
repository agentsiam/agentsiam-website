import Link from "next/link";
import { PriceBox } from "@/components/price-box";
import { AreaMap } from "@/components/area-map";
import { Faq } from "@/components/faq";
import { IconChip } from "@/components/icon";
import { JsonLd } from "@/components/json-ld";
import { PhotoGallery } from "@/components/photo-gallery";
import { SecurityFold } from "@/components/security-fold";
import { StayRequestForm } from "@/components/stay-request-form";
import { faqSchema } from "@/lib/structured-data";
import { getDictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { areaVibe } from "@/i18n/area-vibe";
import { AREAS } from "@/lib/areas";
import { GUIDE_DISTANCES, GUIDE_PLACES } from "@/lib/guide.generated";
import { guideStart, guideStartLabel } from "@/lib/guide-start";
import type { HousePage, HouseQuestion, HouseRule } from "@/lib/listed-house";
import { FEATURE_ICONS, ORIENTATION_ANCHORS } from "@/lib/orientation";
import { PHOTOS } from "@/lib/photos.generated";
import { lookedAfterBy, propertyFacts, unitKey, type Property } from "@/lib/property";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import type { Dictionary } from "@/i18n";
import { Hl } from "@/components/hl";

/**
 * The page of a house that is listed but not bookable, with an enquiry block where the booking
 * panel would be. One layout for every such house: the facts are its row's, the words are its
 * page.json's, and what is the same for all of them is the dictionary's. Nothing is composed here.
 *
 * A section with nothing to say is left out, so a house shows what is recorded and no empty
 * headings. With photos on its page list it leads with the gallery; without, the title stands alone.
 */

/** The dictionary's words for the answers and rules a house picks from. */
const STANDARD: Record<HouseQuestion, Record<string, keyof Dictionary>> = {
  pets: { ask: "donKaeoFaqPetsA", yes: "sthFaqPetsA", "not-set": "donKaeoFaqPetsA" },
  parking: { gated: "villaFaqParkingA" },
  min_stay: { month: "donKaeoFaqMinStayA", "owner-sets": "ckpvFaqMinStayA" },
  address: { agreed: "donKaeoFaqAddressA", confirmed: "ga6" },
  exact: { published: "villaFaqExactA" },
  pool: { private: "ckpvPoolNote", "private-overlooked": "villaPoolSupervision" },
};
const RULE_WORDS: Record<HouseRule, keyof Dictionary> = {
  "no-pets": "ruleNoPets",
  "no-smoking-indoors": "ruleNoSmokingIndoors",
  "no-events": "ruleNoEvents",
  "children-on-stairs": "childSupervision",
};

export function EnquiryPropertyPage({
  locale,
  property,
  page,
}: {
  locale: Locale;
  property: Property;
  page: HousePage;
}) {
  const t = getDictionary(locale);
  const words = page.words[locale];
  const href = (path: string) => localePath(locale, path);
  const area = AREAS.find((item) => item.slug === property.areaSlug);
  const photos = PHOTOS[property.photoSet] ?? [];
  const facts = propertyFacts(t, property, words.facts);
  const typeLabel = String(t[`type_${property.type}` as keyof Dictionary] ?? property.type);

  // As on the Lotus House page: a feature with no dictionary label is dropped rather than
  // printed as its own key.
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

  // Travel times. A house with a local guide has more of them, routed by the guide from its start
  // point; the rest have the landmarks measured for their row. Absent where nothing is measured.
  const start = guideStart(unitKey(property));
  const routed = start ? (GUIDE_DISTANCES[unitKey(property)] ?? {}) : {};
  const minutes = (walk: number | null, drive: number | null) =>
    [walk === null ? null : t.minWalk.replace("{n}", String(walk)), drive === null ? null : t.minDrive.replace("{n}", String(drive))]
      .filter(Boolean)
      .join(" · ");
  const fromGuide = ORIENTATION_ANCHORS.filter((anchor) => anchor.place !== start?.name && routed[anchor.place]).map((anchor) => ({
    key: anchor.place,
    icon: anchor.icon,
    text: t[anchor.label as keyof Dictionary] as string,
    time: minutes(routed[anchor.place].walk, routed[anchor.place].drive),
  }));
  const around =
    fromGuide.length > 0
      ? fromGuide
      : (property.nearby ?? []).map((place) => ({
          key: place.labelKey as string,
          icon: place.mode === "walk" ? ("walk" as const) : ("transfer" as const),
          text: t[place.labelKey] as string,
          time: `${place.mode === "walk" ? minutes(place.minutes, null) : minutes(null, place.minutes)} · ${t.kmShort.replace("{n}", String(place.km))}`,
        }));

  // Its own answer first, then the standard one it picked, then what its row says. A question none
  // of them answers is left off, never filled.
  const answer = (question: HouseQuestion): string | null => {
    const standard = page.answers[question];
    return words.answers[question] ?? (standard ? t[STANDARD[question][standard]] : null);
  };
  const guestFaq = [
    {
      q: t.gq1,
      a:
        property.checkIn && property.checkOut
          ? t.ga1.replace("{in}", property.checkIn).replace("{out}", property.checkOut)
          : null,
    },
    { q: t.gq2, a: answer("parking") },
    { q: t.gq3, a: answer("pets") },
    { q: t.gq4, a: property.maxGuests === null ? null : t.ga4.replace("{n}", String(property.maxGuests)) },
    { q: t.gq5, a: answer("min_stay") ?? (property.minStay === null ? null : t.ga5.replace("{n}", String(property.minStay))) },
    { q: t.gq6, a: answer("address") },
    { q: t.villaFaqExactQ, a: answer("exact") },
  ].filter((item): item is { q: string; a: string } => item.a !== null);

  // The pool line is a safety disclosure, so it leads: it belongs in the listing itself, before
  // payment, never only in a message after it.
  const limits = [answer("pool"), ...page.rules.map((rule) => t[RULE_WORDS[rule]]), ...words.limits].filter(
    (line): line is string => Boolean(line),
  );

  return (
    <div className="guest-ground">
      {guestFaq.length > 0 ? <JsonLd data={faqSchema(guestFaq)} /> : null}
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
        <p className="eyebrow mt-2.5">
          {typeLabel} · {lookedAfterBy(t, property)}
        </p>
        <h1 className="mt-1.5 font-headline text-[clamp(28px,5vw,40px)] font-extrabold leading-[1.1] tracking-[-0.03em]">
          {property.title}
        </h1>
        <p className="mt-2.5 max-w-[560px] text-base leading-relaxed text-body">
          {words.tagline}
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
            {words.description.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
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

          {/* shape: honest-section -- The honest section: after what the place has and before
              where it is. */}
          {limits.length > 0 || property.securityKeys?.length ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.goodToKnow}
              </h2>
              <ul className="mt-4 space-y-2.5 text-[15px] leading-relaxed text-body">
                {limits.map((line) => (
                  <li key={line} className="flex gap-3">
                    <span aria-hidden="true" className="text-muted">
                      &middot;
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <SecurityFold t={t} property={property} />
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
          {around.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.gettingAround}
              </h2>
              <p className="mt-1.5 text-[13px] text-muted">
                {fromGuide.length > 0 && start
                  ? t.gettingAroundBody.replace("{place}", guideStartLabel(start.name))
                  : t.villaGettingAroundBody}
              </p>
              <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
                {around.map((place) => (
                  <li key={place.key} className="flex items-center gap-3.5 py-3">
                    <IconChip name={place.icon} />
                    <span className="flex-1 text-[15px] text-body">{place.text}</span>
                    <span className="shrink-0 text-right text-[13px] text-muted">{place.time}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* shape: faq-rows */}
          {guestFaq.length > 0 ? (
            <section className="mt-9">
              <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
                {t.guestFaqTitle}
              </h2>
              <Faq items={guestFaq} />
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
        {/* shape: enquiry-panel -- The price, and the ask. Design system v1: the yellow and brown pairing. */}
        <section className="pair-sand rounded-[28px] bg-sand p-6">
          <PriceBox t={t} property={property} locale={locale} priceNote={words.price_note} />
          <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
            <Hl text={t.villaEnquireTitle} />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-body">{t.villaEnquireBody}</p>
          <a href="#request" className="pill-primary mt-4">
            {t.villaEnquire}
          </a>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            <a className="underline hover:text-primary" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>

        {/* shape: cross-link -- The local guide, where this house has one. */}
        {start ? (
          <section className="pair-pink rounded-[28px] bg-pink p-6">
            <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
              <Hl text={t.guideCardTitle} />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-body">
              {t.guideCardBody.replace("{n}", String(GUIDE_PLACES.length))}
            </p>
            <Link href={href(`/${property.slug}/local-guide`)} className="pill-primary mt-4">
              {t.guideCardLink}
            </Link>
          </section>
        ) : null}
        </div>
      </div>

      {/* shape: contact-form -- The request form, carrying this property's slug. That is what makes the inquiry a
          question about this house rather than an open requirement, and it is recorded as a
          lead before anything is emailed. It replaced a mailto link, which persisted
          nothing at all. */}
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
          page={`/${property.slug}`}
          locale={locale}
          property={unitKey(property)}
          propertyName={property.title}
          privacyHref={href("/privacy-policy")}
        />
      </section>
    </div>
  );
}
