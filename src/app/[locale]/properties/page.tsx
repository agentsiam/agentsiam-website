import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Faq } from "@/components/faq";
import { PropertyFilters } from "@/components/property-filters";
import { PropertyTile } from "@/components/property-tile";
import { ResultsMap } from "@/components/results-map";
import { fillCity, getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { AREAS, cityBySlug, DEFAULT_CITY, oldCityDistanceLabel } from "@/lib/areas";
import { PROPERTIES, stayNote, propertyArea, propertyCoverPhoto, unitKey } from "@/lib/property";
import { facetsOf } from "@/lib/search-match";
import {
  activeFilters,
  distanceToCentre,
  loosestFilter,
  MAP_MIN_RESULTS,
  parseSearch,
  searchProperties,
  searchToQuery,
} from "@/lib/search";
import { REMOTE_WORK } from "@/lib/remote-work";
import { pageMeta, routeOgImage } from "@/lib/site";
import { alt as ogAlt } from "./opengraph-image";
import objFamily from "@/illustrations/renter-segments/renter-family-watering-can.png";
import objRemote from "@/illustrations/renter-segments/renter-remote-pour-over-kettle.png";
import objShort from "@/illustrations/renter-segments/renter-short-sun-hat.png";
import objWinter from "@/illustrations/renter-segments/renter-winter-deck-chair.png";
import whyKey from "@/illustrations/why-book/why-direct-brass-key.png";
import whyPhone from "@/illustrations/why-book/why-person-rotary-phone.png";
import whySignpost from "@/illustrations/why-book/why-two-ways-signpost.png";
import { BlackPhotoBand } from "@/components/black-photo-band";
import { Hl } from "@/components/hl";

// One generated object per guest segment, real colours on the guest ground. Source and
// method: src/illustrations/renter-segments/README.md.
const SEGMENT_OBJECT = { short: objShort, remote: objRemote, winter: objWinter, family: objFamily };

/**
 * Level 1 of the handoff: search results.
 *
 * Rendered on the server from the query string, which is the point -- the handoff wants
 * every search state to be a URL that is shareable, bookmarkable and *indexable*. A
 * client-side filter over a static list would look identical and be invisible to a
 * crawler, which would waste the one thing area-and-type pages are good for.
 *
 * The map is not here yet. The handoff's Level 1 is a split view with a sticky map beside
 * the list, and that is staged separately because it brings a mapping library and an
 * external tile host with it. The list works without it; the map is an addition, not a
 * prerequisite.
 */

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.metaPropertiesTitle,
    description: t.metaPropertiesDesc,
    path: "/properties",
    locale,
    image: routeOgImage(locale, "/properties", ogAlt),
  });
}

export default async function PropertiesPage({
  params,
  searchParams,
}: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;

  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);

  const state = parseSearch(query);
  const city = cityBySlug(state.city) ?? DEFAULT_CITY;

  // The dates and party size travel onto each property, where an enquiry-only home's request
  // form fills itself from them. The general request also takes the first area and the
  // bedroom minimum, the two filters it has a field for.
  const stayQuery = searchToQuery({ from: state.from, to: state.to, guests: state.guests });
  const requestHref =
    href("/house-for-rent-chiang-mai") +
    searchToQuery({
      from: state.from,
      to: state.to,
      guests: state.guests,
      areas: state.areas.slice(0, 1),
      bedrooms: state.bedrooms,
    }) +
    "#request";

  // A city we do not serve yet gets a page that says so, never an empty result list. The
  // handoff is explicit: naming a city you cannot fulfil is a deliberate signal of intent,
  // and it only works if the page then earns it.
  if (!city.live) {
    return (
      <div className="mx-auto max-w-(--container-chrome) px-5 py-20">
        <div className="mx-auto max-w-[560px] rounded-panel bg-white px-8 py-11 text-center">
          <p className="eyebrow">{t.launchingSoon}</p>
          <h1 className="mt-3 font-headline text-[clamp(26px,4vw,34px)] font-extrabold leading-tight tracking-[-0.03em]">
            {fillCity(t.cityComingTitle, t[city.nameKey])}
          </h1>
          <p className="mx-auto mt-3.5 max-w-[420px] text-[15px] leading-relaxed text-body">
            {fillCity(t.cityComingBody, t[city.nameKey])}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {/* Carries the search across. Someone who typed dates, a guest count and three
                filters and then picked Phuket has not changed their mind about any of the
                rest, and sending them to a bare /properties made them do it all again. */}
            <Link
              href={
                href("/properties") + searchToQuery({ ...state, city: DEFAULT_CITY.slug })
              }
              className="pill-primary"
            >
              {t.browseChiangMai}
            </Link>
            <Link
              href={requestHref}
              className="rounded-full border-[1.5px] border-ink px-6 py-3.5 text-[15px] font-semibold hover:bg-ink hover:text-white"
            >
              {t.tellUsWhatYouNeed}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const results = searchProperties(state);
  // Only what the map needs, and nothing that is not serialisable across the boundary.
  const pins = results.map((property) => {
    const photo = propertyCoverPhoto(property);
    const km = distanceToCentre(property);
    return {
      key: unitKey(property),
      title: property.title,
      // A public point, never the house. See `lat` on Property in src/lib/property.ts.
      lat: property.lat,
      lng: property.lng,
      // Nightly on every pin, a house let by the month included (Nils, 07/12/2026).
      price: property.fromPrice,
      note: stayNote(t, property),
      currency: property.currency,
      // What the card over the full-screen map shows when a pin is tapped. Composed here,
      // on the server, so the map is handed finished strings rather than the dictionary:
      // the subtitle is one string for the same reason the map's own label is, and a
      // phrase assembled from fragments in the browser is where word order goes wrong in
      // Chinese. The photograph crosses as a URL, not as the import, so the manifest stays
      // on this side of the boundary.
      card: {
        href: href(`/${property.slug}`),
        photo: photo ? photo.src.src : null,
        photoAlt: photo?.alt || property.title,
        subtitle: [
          propertyArea(property)?.name,
          oldCityDistanceLabel(km, t),
        ]
          .filter(Boolean)
          .join(" · "),
      },
    };
  });
  const chips = activeFilters(state);
  const relaxable = results.length === 0 ? loosestFilter(state) : null;
  // A map is worth drawing at three pins, not one. See MAP_MIN_RESULTS in src/lib/search.ts.
  const showMap = pins.length >= MAP_MIN_RESULTS;
  // The way out of an over-tight filter set, keeping the search itself. The city, the dates
  // and the sort are what the guest is searching for; the filters are how they narrowed it,
  // and only the narrowing should go.
  // Except where the dates are what empties the list, every house left being one whose
  // minimum stay is longer: then keeping them would lead straight back to an empty page.
  const keepDates = relaxable?.key !== "dates";
  const clearFiltersHref =
    href("/properties") +
    searchToQuery({
      city: state.city,
      from: keepDates ? state.from : "",
      to: keepDates ? state.to : "",
      sort: state.sort,
    });

  // One card per guest segment in narrative-system.md section 4, in that table's order
  // reversed to run shortest stay first. The title names the person, the line under it the
  // stay that segment takes, and the dates are one example of it starting soon.
  const SEGMENT_COPY = {
    short: { title: t.psSegShortTitle, stay: t.psSegShortStay },
    remote: { title: t.psSegRemoteTitle, stay: t.psSegRemoteStay },
    winter: { title: t.psSegWinterTitle, stay: t.psSegWinterStay },
    family: { title: t.psSegFamilyTitle, stay: t.psSegFamilyStay },
  };
  const stays = upcomingStays(new Date()).map((stay) => ({
    ...stay,
    ...SEGMENT_COPY[stay.key],
    range: stayRange(stay.from, stay.to, locale),
  }));
  const why = [
    { object: whySignpost, title: t.psWhy1Title, body: t.psWhy1Body },
    { object: whyPhone, title: t.psWhy2Title, body: t.psWhy2Body },
    { object: whyKey, title: t.psWhy3Title, body: t.psWhy3Body },
  ];
  // The homepage's own set, answered from the same keys it uses.
  const faq = [
    { q: t.homeFaq1Q, a: t.heldNote },
    { q: t.homeFaq2Q, a: t.ga7 },
    { q: t.homeFaq3Q, a: t.ga6 },
    { q: t.homeFaq4Q, a: t.homeFaq4A },
  ];

  return (
    <div className="guest-ground">
      {/* shape: page-header -- The filters are this page's header: chrome, carrying no argument. */}
      <PropertyFilters
        t={t}
        locale={locale}
        state={state}
        resultCount={results.length}
        facets={PROPERTIES.map(facetsOf)}
      />

      {/* shape: property-grid
          -- Split view: list left, map right and sticky. The handoff's one breakpoint at
          900px -- below it the split cannot hold, so the list takes the full width and the
          map is a full-screen view of its own, reached from a floating button and closed
          with the phone's back gesture. ResultsMap owns both shapes and the state behind
          them; nothing on this page changes between the two. */}
      <div
        className={`mx-auto grid max-w-(--container-chrome) gap-9 px-5 pb-18 pt-7 ${
          showMap ? "min-[900px]:grid-cols-[1fr_minmax(360px,42%)] min-[900px]:items-start" : ""
        }`}
      >
        <div>
        <p className="eyebrow">{t.psEyebrow}</p>
        <h1 className="mt-2 font-headline text-[clamp(26px,4vw,34px)] font-extrabold leading-tight tracking-[-0.03em]">
          {results.length === 1
            ? t.oneProperty
            : t.nProperties.replace("{n}", String(results.length))}
          <span className="text-muted"> · {t[city.nameKey]}</span>
        </h1>
        <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-body">{t.psSubhead}</p>


        {chips.length > 0 ? (
          <p className="mt-3 text-[13px] text-muted">
            {t.filteringBy} {chips.map((chip) => chipLabel(chip, t)).join(" · ")}
          </p>
        ) : null}

        {/* auto-fill, not auto-fit. The handoff specifies auto-fit, which is right at its
            assumed scale of hundreds of units -- but auto-fit collapses empty tracks, so a
            single result stretches to the full 1440px and reads as a page that failed to
            load the rest. auto-fill keeps the empty tracks and the tile keeps its column
            width; the two behave identically once the grid is full. */}
        {results.length > 0 ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
            {results.map((property, index) => (
              <PropertyTile
                key={unitKey(property)}
                property={property}
                t={t}
                locale={locale}
                // The first tile only. Its photo is the page's largest paint candidate.
                priority={index === 0}
                // The h1 here is the result count, and the tiles follow it directly. Every
                // other call site sits under an h2 and keeps the default h3.
                headingLevel={2}
                href={href(`/${property.slug}`) + stayQuery}
              />
            ))}
          </div>
        ) : (
          /* Never a bare "no results". Name what is too tight and offer the way out. */
          <div className="mt-6 rounded-panel border border-hairline px-7 py-9">
            <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
              {t.noMatchTitle}
            </h2>
            <p className="mt-2.5 max-w-[520px] text-[15px] leading-relaxed text-body">
              {relaxable
                ? (relaxable.count === 1 ? t.noMatchRelaxOne : t.noMatchRelax)
                    .replace("{filter}", t[`filter_${relaxable.key}` as keyof typeof t] ?? "")
                    .replace("{n}", String(relaxable.count))
                : t.noMatchNothing}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={clearFiltersHref} className="pill-primary">
                {t.clearFilters}
              </Link>
              <Link
                href={requestHref}
                className="rounded-full border-[1.5px] border-ink px-6 py-3.5 text-[15px] font-semibold hover:bg-ink hover:text-white"
              >
                {t.tellUsWhatYouNeed}
              </Link>
            </div>
          </div>
        )}

        </div>

        {/* Right column. Only past the threshold: at one or two pins the map repeats the
            neighbourhood and the distance the tile already carries, and charges a mapping
            library and an external tile host for the repetition. The "Show map" toggle in
            the bar is gated on the same constant, so it never survives the map. */}
        {showMap ? (
          <ResultsMap
            pins={pins}
            mapLabel={t.mapLabel}
            mapOpenLabel={t.psMapOpen}
            mapCloseLabel={t.psMapClose}
            priceFromLabel={t.fromPrice}
            priceOnRequestLabel={t.priceOnRequest}
            locale={locale}
          />
        ) : null}
      </div>

      <div className="mx-auto max-w-(--container-chrome) px-5 pb-18">
        {/* shape: route-grid
            -- Four ways to set the dates without opening a calendar, after the Plum Guide
            reference, one card per guest segment in narrative-system.md section 4. Each card
            is a link that keeps the filters and sets `from` and `to`, so the dates then travel
            onto every house the guest opens (stayQuery above). The length of the example stay
            is the card's picture: a number is literal, where an illustration here would be
            generated imagery with no approved slot. */}
        <section aria-labelledby="ps-stays" className="mt-6 text-center">
          <h2
            id="ps-stays"
            className="font-display text-[clamp(28px,4.4vw,44px)] font-bold leading-[1.1] tracking-[-0.025em]"
          >
            {accentCity(t.psStaysTitle, t[city.nameKey])}
          </h2>
          <p className="mx-auto mt-3 max-w-[52ch] text-[15px] leading-relaxed text-body">
            {t.psStaysSub}
          </p>
          <ul className="mx-auto mt-9 grid max-w-[1180px] grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {stays.map((stay) => (
              <li key={stay.key}>
                {/* The reference's tile: object on a lemon wash, text left beneath it, and the
                    link revealed on hover. Where there is no hover (phones) it always shows,
                    or a touch visitor would never learn the card is a link. */}
                {/* The remote-worker card opens the page made for that stay, which lists the
                    same homes that take a month or more; the others search these dates. */}
                <Link
                  href={
                    stay.key === "remote"
                      ? href(REMOTE_WORK.path)
                      : href("/properties") + searchToQuery({ ...state, from: stay.from, to: stay.to })
                  }
                  className="group flex h-full flex-col text-left"
                >
                  <span className="grad-sun flex aspect-square items-center justify-center rounded-[28px] sm:rounded-panel">
                    <Image
                      src={SEGMENT_OBJECT[stay.key]}
                      alt=""
                      aria-hidden="true"
                      sizes="(min-width: 1024px) 220px, 40vw"
                      className="w-[72%] transition-transform duration-300 group-hover:-translate-y-1.5"
                    />
                  </span>
                  <span className="mt-5 px-1 font-display text-[16px] font-bold tracking-[-0.015em] sm:text-[20px]">{stay.title}</span>
                  <span className="mt-1.5 px-1 text-[13.5px] leading-relaxed text-body sm:text-[15px]">{stay.stay}</span>
                  <span className="mt-1 px-1 text-[12.5px] text-muted sm:text-[13.5px]">{stay.range}</span>
                  <span className="mt-4 inline-flex items-center gap-2.5 px-1 text-[14px] font-semibold text-text transition-opacity duration-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100">
                    {t.psStayCta}
                    <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-ink text-bg">
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* shape: value-glyph-grid
            -- Three reasons, after the reference's "Book with" row, in the same tile shape as
            the stay cards. Each tile holds one generated object that names its claim
            (signpost: two ways; phone: a person answers; key: no platform between), sources in
            src/illustrations/why-book/. One wash for all three so colour cannot read as a
            ranking. */}
        <section aria-labelledby="ps-why" className="mt-24">
          <h2
            id="ps-why"
            className="text-center font-display text-[clamp(26px,3.6vw,38px)] font-bold tracking-[-0.025em]"
          >
            {t.psWhyTitle}
          </h2>
          <ul className="mt-9 grid gap-x-6 gap-y-10 md:grid-cols-3">
            {why.map((item) => (
              <li key={item.title}>
                <div aria-hidden="true" className="grad-sky flex aspect-[16/11] items-center justify-center rounded-[28px] sm:rounded-panel">
                  <Image src={item.object} alt="" sizes="(min-width: 768px) 240px, 60vw" className="h-[78%] w-auto" />
                </div>
                <h3 className="mt-5 px-1 font-display text-[19px] font-bold tracking-[-0.015em] sm:text-[20px]">{item.title}</h3>
                <p className="mt-2 px-1 text-[15px] leading-relaxed text-body">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* shape: faq-rows
            -- The homepage's "Before you book" questions, in a white panel. No FAQPage markup
            here: the homepage already carries it for the same questions, and two pages
            claiming one set of answers is a duplicate, not a second signal. */}
        <section
          aria-labelledby="ps-faq"
          className="mx-auto mt-24 max-w-[920px] rounded-panel bg-bg px-6 py-10 sm:px-12 sm:py-12"
        >
          <h2
            id="ps-faq"
            className="text-center font-display text-[clamp(24px,3.2vw,34px)] font-bold tracking-[-0.025em]"
          >
            {t.homeFaqTitle}
          </h2>
          <Faq items={faq} />
        </section>

        {/* shape: area-grid
            -- The areas, as a second way in. The handoff removed the homepage area row and
            said the landing pages are reached from the nav, the footer and organic search
            -- this keeps a route to them from the results page too, which is where
            someone who filtered too hard actually is. */}
        <section className="mt-20 text-center">
          <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
            {t.browseByArea}
          </h2>
          <ul className="mt-3.5 flex flex-wrap justify-center gap-2">
            {AREAS.map((area) => (
              <li key={area.slug}>
                <Link
                  href={href(`/destinations/${area.slug}`)}
                  className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-hairline bg-bg px-4 py-2 text-[12.5px] hover:border-ink"
                >
                  {area.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* shape: closing-cta
            -- The page's one CTA pair, and it belongs at the foot. The header's job is to
            get someone into the grid; asking them to write to us before they have looked at
            anything is asking at the wrong end. */}
        {/* Design system v1: the dark-photo band, the one black shape on this page. */}
        <BlackPhotoBand
          title={t.homeFindTitle}
          body={t.homeFindSub}
          cta={{ href: href("/house-for-rent-chiang-mai#request"), label: t.areaFaqMonthLink }}
        />
        <section className="pair pair-pink mx-auto mt-12 max-w-[920px]">
          <h2><Hl text={t.psCtaTitle} /></h2>
          <p>{t.psCtaBody}</p>
          <div className="pair-actions">
            {/* The guest request, not /contact: it asks for dates and what matters to the
                reader. The owner link is the third tier, plain text, never a button. */}
            <Link href={requestHref} className="pill-arrow blue">
              <span className="pill-body">{t.tellUsWhatYouNeed}</span>
              <span className="pill-tip" aria-hidden="true" />
            </Link>
            <Link href={href("/how-it-works")} className="pair-link">
              {t.psOwnerCta}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * A filter chip's human label.
 *
 * Area slugs resolve against AREAS, everything else against the dictionary. Without this
 * the summary line prints raw slugs -- "Filtering by nimman" -- which is the sort of thing
 * that reads as a bug even when the filtering itself is correct.
 */
function chipLabel(chip: { key: string; value: string }, t: ReturnType<typeof getDictionary>) {
  if (chip.key === "area") {
    return AREAS.find((area) => area.slug === chip.value)?.name ?? chip.value;
  }
  if (chip.key === "guests") return t.psGuestsN.replace("{n}", chip.value);
  if (chip.key === "beds") return `${chip.value}+ ${t.bedrooms}`;
  if (chip.key === "baths") return `${chip.value}+ ${t.bathrooms}`;
  const prefix = chip.key === "type" ? "type_" : chip.key === "features" ? "feature_" : "";
  if (!prefix) return chip.value;
  return t[`${prefix}${chip.value.replace(/-/g, "_")}` as keyof typeof t] ?? chip.value;
}

/**
 * One example stay per segment, counted from today in Chiang Mai.
 *
 * Short stay: the next Friday to Sunday. Remote worker: one month from the next Monday,
 * the shortest stay that segment takes and past the 28 nights where long-stay terms begin.
 * Family: three months from the next Monday, the low end of a term. Winter stayer: two months
 * from the next Monday while it is November to January, and otherwise from the first Monday
 * of the coming November, because a winter card offering July is the wrong card. "Next" is
 * strictly after today, so nobody is offered a stay that has already started. Worked in UTC
 * on dates fixed at midnight, so adding days and months is calendar arithmetic; Bangkok's
 * zone is applied once, to find today.
 */
function upcomingStays(now: Date) {
  const today = new Date(
    `${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now)}T00:00:00Z`,
  );
  const plusDays = (date: Date, days: number) => {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  };
  const plusMonths = (date: Date, months: number) => {
    const next = new Date(date);
    next.setUTCMonth(next.getUTCMonth() + months);
    return next;
  };
  /** The first `weekday` (0 Sunday) strictly after `date`, or on it when `onOrAfter`. */
  const nextWeekday = (date: Date, weekday: number, onOrAfter = false) => {
    const gap = (weekday - date.getUTCDay() + 7) % 7;
    return plusDays(date, gap === 0 && !onOrAfter ? 7 : gap);
  };
  const iso = (date: Date) => date.toISOString().slice(0, 10);

  const friday = nextWeekday(today, 5);
  const monday = nextWeekday(today, 1);
  const inWinter = [10, 11, 0].includes(today.getUTCMonth());
  const winterStart = inWinter
    ? monday
    : nextWeekday(
        new Date(Date.UTC(today.getUTCFullYear(), 10, 1)),
        1,
        true,
      );

  return [
    { key: "short", from: iso(friday), to: iso(plusDays(friday, 2)) },
    { key: "remote", from: iso(monday), to: iso(plusMonths(monday, 1)) },
    { key: "winter", from: iso(winterStart), to: iso(plusMonths(winterStart, 2)) },
    { key: "family", from: iso(monday), to: iso(plusMonths(monday, 3)) },
  ] as const;
}

/** "Fri 12 Dec – Sun 14 Dec", in the reader's language. UTC, as the dates were made in it. */
function stayRange(from: string, to: string, locale: Locale) {
  const tag = { en: "en-GB", th: "th-TH", zh: "zh-CN" }[locale];
  // Each end formatted alone rather than with formatRange, which adds the year to both ends
  // as soon as a stay crosses New Year and doubles the line's length.
  const format = new Intl.DateTimeFormat(tag, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return `${format.format(new Date(`${from}T00:00:00Z`))} – ${format.format(new Date(`${to}T00:00:00Z`))}`;
}

/**
 * The stays heading with the city as its accent word, the reference's italic turned into
 * primary blue, since the type system has no italic face to borrow and the palette has no
 * gold dark enough to carry text on a light ground. Filled through
 * fillCity first so the Thai spacing rule holds, then split around the name.
 */
function accentCity(template: string, name: string) {
  const filled = fillCity(template, name);
  const at = filled.indexOf(name);
  if (at === -1) return filled;
  return (
    <>
      {filled.slice(0, at)}
      <span className="text-primary">{name}</span>
      {filled.slice(at + name.length)}
    </>
  );
}

