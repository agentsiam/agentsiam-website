import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Faq } from "@/components/faq";
import { IconChip } from "@/components/icon";
import { JsonLd } from "@/components/json-ld";
import { PropertyTile } from "@/components/property-tile";
import { ResultsMap } from "@/components/results-map";
import { TranslationNote } from "@/components/translation-note";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, resolvePublishedLocale, type Locale } from "@/i18n/config";
import { oldCityDistanceLabel } from "@/lib/areas";
import { propertyArea, propertyCoverPhoto, stayNote, unitKey } from "@/lib/property";
import { distanceToCentre, MAP_MIN_RESULTS, parseSearch, searchProperties } from "@/lib/search";
import { EVISA_URL, REMOTE_WORK, type RemoteWorkBody, type RemoteWorkTable } from "@/lib/remote-work";
import { localeDate, pageMeta } from "@/lib/site";
import {
  articleSchema,
  breadcrumbSchema,
  faqSchema,
  type Crumb,
} from "@/lib/structured-data";

/**
 * Guest landing page for remote workers staying a month or more.
 *
 * Target cluster: "best areas to stay in chiang mai for digital nomads" and the questions
 * around it (months, internet, visa, tax). The search check of 04/11/2026 in
 * agentsiam-consulting `as-work/2026-11-04-chiang-mai-nomad-seo/content-plan.md` found that
 * page one is blogs and guides, while the transactional monthly-rental terms belong to a
 * marketplace and stay with `/house-for-rent-chiang-mai`. So this page answers the
 * decision and hands the booking to that page's request form, the one guest form (design
 * guardrails, section 4). It does not compete with it for "monthly rental".
 *
 * It is /properties adapted for remote workers (Paul, 07/12/2026): the same tiles and map,
 * from the same components, so a change to the results page reaches this one. The grid is
 * every home that takes a stay of a month (minimum stay of 30 nights or less, or none on
 * record), in the results page's default order. No search state is read from the URL, so
 * the page prerenders and a crawler sees the full list; the guest's own dates and filters
 * belong to /properties, which a link hands them to. Each home speaks on its own card and
 * the prose states only what holds for every home (tone of voice rule 10). Where no listed
 * home is in Nimman or Santitham, the two areas this segment looks at first (narrative
 * system, section 4), the page says so and offers the finding service (G2).
 *
 * Block order: hero with the four facts at a glance -> the homes, tiles and map -> four
 * answers short enough to be quoted whole -> the months, inconvenient part first -> the
 * areas -> the finding service, with its limit -> the visa and the tax rule -> who it suits
 * and who should think twice -> the FAQ carrying FAQPage markup -> limits and sources ->
 * links out -> the closing ask.
 *
 * Three markup blocks, each describing something on the page: the breadcrumb, an Article
 * with the organisation as author and real dates, and the FAQ exactly as the accordion
 * shows it.
 *
 * English only for now (`REMOTE_WORK.publishedIn`). A Thai or Chinese URL serves the
 * English prose under the editorial banner with an English canonical, as the journal does.
 */

const PATH = REMOTE_WORK.path;

/** A month, in nights: a home whose minimum stay is longer cannot take one. */
const MONTH_NIGHTS = 30;

/** The areas this segment looks at first (narrative-system.md, section 4). */
const FIRST_LOOK_AREAS = ["nimman", "santitham"];

function bodyFor(locale: Locale): { copy: RemoteWorkBody; written: Locale } {
  const written = resolvePublishedLocale(locale, REMOTE_WORK.publishedIn);
  const copy = REMOTE_WORK.body[written];
  if (!copy) throw new Error(`No remote-work copy for ${written}`);
  return { copy, written };
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { copy } = bodyFor(locale);
  return pageMeta({
    title: copy.metaTitle,
    description: copy.metaDesc,
    path: PATH,
    locale,
    publishedIn: REMOTE_WORK.publishedIn,
  });
}

function DataTable({ table }: { table: RemoteWorkTable }) {
  return (
    <figure className="mt-7">
      <figcaption className="text-[14px] font-semibold text-text">{table.title}</figcaption>
      {/* Overflow wrapper: three columns of prose do not fit a phone, and a table that
          silently clips is worse than one a reader can push sideways. */}
      <div className="mt-3 overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr className="border-y border-hairline">
              {table.head.map((cell) => (
                <th
                  key={cell}
                  scope="col"
                  className="py-2.5 pr-4 font-mono text-[12px] font-medium uppercase tracking-[0.06em] text-muted"
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th
                      key={cell}
                      scope="row"
                      className="py-3.5 pr-4 align-top text-[14px] font-semibold text-text"
                    >
                      {cell}
                    </th>
                  ) : (
                    <td
                      key={cell}
                      className="py-3.5 pr-4 align-top text-[14.5px] leading-relaxed text-body"
                    >
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* The caveat sits in the same unit as the figures (design guardrails, Data). */}
      <p className="mt-3 max-w-[640px] text-[13.5px] leading-relaxed text-muted">{table.note}</p>
    </figure>
  );
}

const H2 = "font-display text-[26px] font-bold tracking-[-0.02em]";
const P = "mt-3 max-w-[680px] text-[15px] leading-relaxed text-body";
const TEXT_LINK =
  "hit mt-4 inline-block text-[15px] font-semibold text-text underline underline-offset-4 hover:text-primary";

export default async function RemoteWorkPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { copy, written } = bodyFor(locale);
  const href = (path: string) => localePath(locale as Locale, path);
  const crumbs: Crumb[] = [{ name: copy.crumb }];
  const t = getDictionary(locale);

  // The results page's own search, defaults only, kept to homes that take a month.
  const homes = searchProperties(parseSearch({})).filter(
    (property) => property.minStay === null || property.minStay <= MONTH_NIGHTS,
  );
  const inFirstLookArea = homes.some((property) => FIRST_LOOK_AREAS.includes(property.areaSlug));
  // Built exactly as /properties builds them, so the map behaves the same on both pages.
  const pins = homes.map((property) => {
    const photo = propertyCoverPhoto(property);
    const km = distanceToCentre(property);
    return {
      key: unitKey(property),
      title: property.title,
      lat: property.lat,
      lng: property.lng,
      price: property.fromPrice,
      note: stayNote(t, property),
      currency: property.currency,
      card: {
        href: href(`/${property.slug}`),
        photo: photo ? photo.src.src : null,
        photoAlt: photo?.alt || property.title,
        subtitle: [propertyArea(property)?.name, oldCityDistanceLabel(km, t)]
          .filter(Boolean)
          .join(" · "),
      },
    };
  });
  const showMap = pins.length >= MAP_MIN_RESULTS;
  const requestHref = href("/house-for-rent-chiang-mai#request");

  return (
    <div>
      <JsonLd data={breadcrumbSchema(locale, crumbs)} />
      <JsonLd
        data={articleSchema({
          headline: copy.h1,
          description: copy.metaDesc,
          path: PATH,
          locale,
          inLanguage: written,
          datePublished: REMOTE_WORK.datePublished,
          dateModified: REMOTE_WORK.dateModified,
        })}
      />
      <JsonLd data={faqSchema(copy.faq)} />

      {written === locale ? null : <TranslationNote locale={locale} note="editorialEnglishNote" />}

      <div lang={written === locale ? undefined : written}>
        {/* shape: hero -- the page's claim, the way down to the homes, and the four facts a
            remote worker decides on, in data type. Warm brown band: no photograph, because
            no frame in the library shows working from a Chiang Mai home, and the ground is
            the honest fallback (guardrails, Imagery). */}
        <section className="px-5">
          <div className="mx-auto mt-4 grid max-w-(--container-chrome) gap-9 overflow-hidden rounded-panel bg-ink px-6 py-13 sm:px-12 sm:py-14 min-[900px]:grid-cols-[minmax(0,1fr)_340px] min-[900px]:items-center">
            <div>
              <span className="eyebrow inline-block rounded-full bg-linear-to-b from-white/95 to-white/70 px-4.5 py-2 text-text">
                {copy.eyebrow}
              </span>
              <h1 className="mt-4.5 max-w-[680px] font-headline text-[clamp(28px,5vw,42px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
                {copy.h1}
              </h1>
              <p className="mt-4 max-w-[580px] text-base leading-relaxed text-white/85">
                {copy.intro}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
                <a href="#homes" className="pill-arrow yellow"><span className="pill-body">{copy.ctaPrimary}</span><span className="pill-tip" aria-hidden="true" /></a>
                <Link
                  href={href("/journal/where-to-stay-in-chiang-mai")}
                  className="hit text-[15px] font-semibold text-white underline underline-offset-4 hover:text-sand"
                >
                  {copy.ctaSecondary}
                </Link>
              </div>
            </div>

            <dl className="rounded-box bg-white px-6 py-5.5">
              {copy.glance.map((item, i) => (
                <div
                  key={item.k}
                  className={i === 0 ? "pb-3.5" : "border-t border-hairline py-3.5 last:pb-0"}
                >
                  <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.07em] text-muted">
                    {item.k}
                  </dt>
                  <dd className="mt-1 font-mono text-[16px] font-medium text-text">{item.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <p className="mx-auto mt-5 max-w-(--container-prose) px-5 text-[13px] text-muted">
          {t.articlePublishedOn}{" "}
          <time dateTime={REMOTE_WORK.datePublished}>
            {localeDate(locale, REMOTE_WORK.datePublished)}
          </time>
          {locale === "zh" ? "。" : locale === "th" ? " " : ". "}
          {t.articleCheckedOn.replace("{date}", localeDate(locale, REMOTE_WORK.checkedOn))}
        </p>

        {/* shape: property-grid -- the homes, as /properties shows them: tiles left, the map
            right and sticky past 900px, the map full screen behind a button below it. */}
        <section
          id="homes"
          aria-labelledby="rw-homes"
          className={`mx-auto mt-6 grid max-w-(--container-chrome) scroll-anchor gap-9 px-5 ${
            showMap ? "min-[900px]:grid-cols-[1fr_minmax(360px,42%)] min-[900px]:items-start" : ""
          }`}
        >
          <div>
            <h2 id="rw-homes" className={H2}>
              {homes.length === 1
                ? copy.gridTitleOne
                : copy.gridTitle.replace("{n}", String(homes.length))}
            </h2>
            <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-body">{copy.gridSub}</p>
            {/* The honest gap, computed from the list rather than written as a fact, so it
                goes the day a home in either area is listed. */}
            {inFirstLookArea ? null : (
              <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed text-muted">
                {copy.gridGap}{" "}
                <a href="#find" className="underline underline-offset-4 hover:text-text">
                  {copy.before.heading}
                </a>
              </p>
            )}
            <div className="mt-6 grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
              {homes.map((property, index) => (
                <PropertyTile
                  key={unitKey(property)}
                  property={property}
                  t={t}
                  locale={locale}
                  priority={index === 0}
                  href={href(`/${property.slug}`)}
                />
              ))}
            </div>
            <Link href={href("/properties")} className={TEXT_LINK}>
              {copy.gridSearch} →
            </Link>
          </div>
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
        </section>

        {/* shape: answer-grid -- the four questions, each answer whole on its own, which is
            the unit an answer engine lifts. The question is the visible heading. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-18">
          {/* Not a <dl>: a heading may not sit inside a <dt>, and the heading is what ties
              each answer to its question for a crawler. */}
          <div className="grid gap-4 sm:grid-cols-2">
            {copy.answers.map((item, i) => (
              <div key={item.q} className="rounded-panel border border-hairline px-6.5 py-6">
                <div className="flex items-baseline gap-3">
                  <span aria-hidden="true" className="font-mono text-[13px] font-semibold text-primary">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h2 className="text-[16px] font-semibold leading-snug text-text">{item.q}</h2>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-body">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* shape: honest-section -- the months, with the smoke first. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <h2 className={H2}>{copy.air.heading}</h2>
          {copy.air.body.map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className={P}>
              {paragraph}
            </p>
          ))}
          <DataTable table={copy.air.table} />
          <Link href={href("/journal/when-to-visit-chiang-mai")} className={TEXT_LINK}>
            {copy.air.link} →
          </Link>
        </section>

        {/* shape: comparison-table -- the four areas, one line each, then the guide. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <h2 className={H2}>{copy.areas.heading}</h2>
          <p className={P}>{copy.areas.body}</p>
          <DataTable table={copy.areas.table} />
          <Link href={href("/journal/where-to-stay-in-chiang-mai")} className={TEXT_LINK}>
            {copy.areas.link} →
          </Link>
        </section>

        {/* shape: fact-grid -- the finding service for a home not in the grid: what is sent
            before booking, then the offer's one limit, said once and before the ask
            (narrative system, G2). */}
        <section id="find" className="mx-auto max-w-(--container-prose) scroll-anchor px-5 pt-16">
          <div className="rounded-panel bg-surface px-6 py-8 sm:px-9">
            <div className="flex items-center gap-3.5">
              <IconChip name="wifi" tone="sand" />
              <h2 className={H2}>{copy.before.heading}</h2>
            </div>
            <p className={P}>{copy.before.body}</p>
            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              {copy.before.rows.map((row) => (
                <div key={row.k} className="rounded-box bg-white px-5 py-4">
                  <dt className="font-mono text-[11.5px] font-medium uppercase tracking-[0.07em] text-muted">
                    {row.k}
                  </dt>
                  <dd className="mt-1 text-[15px] font-medium leading-snug text-text">{row.v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 max-w-[680px] text-[15px] leading-relaxed text-body">
              {copy.before.limit}
            </p>
          </div>
        </section>

        {/* shape: honest-section -- the visa and the tax rule, each fact as its source
            states it, and the official site as the last word. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <div className="flex items-center gap-3.5">
            <IconChip name="document" />
            <h2 className={H2}>{copy.visa.heading}</h2>
          </div>
          {copy.visa.body.map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className={P}>
              {paragraph}
            </p>
          ))}
          <a href={EVISA_URL} rel="noopener" target="_blank" className={TEXT_LINK}>
            {copy.visa.link} ↗
          </a>
        </section>

        {/* shape: verdict-pair -- teal ticks for who it suits, the functional red cross for
            who should think twice. Verdict tokens, used for verdicts only. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <h2 className={H2}>{copy.fit.heading}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-panel border border-hairline px-6.5 py-6">
              <h3 className="eyebrow v-eyebrow v-yes">{copy.fit.suitsTitle}</h3>
              <ul className="mt-3.5 flex flex-col gap-2.5">
                {copy.fit.suits.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[14.5px] leading-normal">
                    <span aria-hidden="true" className="li-mark li-yes" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-panel border border-hairline px-6.5 py-6">
              <h3 className="eyebrow v-eyebrow v-no">{copy.fit.twiceTitle}</h3>
              <ul className="mt-3.5 flex flex-col gap-2.5">
                {copy.fit.twice.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[14.5px] leading-normal">
                    <span aria-hidden="true" className="font-bold text-secondary">
                      ✕
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* shape: faq-rows -- the questions as they are typed, carrying the FAQPage markup. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <h2 className={H2}>{copy.faqTitle}</h2>
          <Faq items={copy.faq} />
        </section>

        {/* shape: sources-block -- what the page does not settle, and where every figure
            came from. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-14">
          <div className="border-t border-hairline pt-8">
            <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
              {copy.limitsTitle}
            </h2>
            <p className="mt-2.5 max-w-[680px] text-[14px] leading-relaxed text-muted">
              {copy.limits}
            </p>
            <h3 className="mt-6 text-[14px] font-semibold text-text">{copy.sourcesTitle}</h3>
            <ul className="mt-2 space-y-1.5 text-[14px] leading-relaxed text-muted">
              {REMOTE_WORK.sources.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    rel="noopener"
                    target="_blank"
                    className="underline hover:text-primary"
                    lang="en"
                  >
                    {source.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* shape: cross-link -- the way out, to the pages this one summarises. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pt-12">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">
            {copy.relatedTitle}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {copy.related.map((link) => (
              <li key={link.path}>
                <Link
                  href={href(link.path)}
                  className="inline-block rounded-full border-[1.5px] border-hairline px-3.5 py-2 text-[13px] hover:border-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* shape: closing-cta -- the page's one conversion, at the foot as on /properties:
            the guest request, after the reader has seen the homes. */}
        <section className="mx-auto max-w-(--container-prose) px-5 pb-18 pt-12">
          <div className="rounded-panel bg-ink px-7 py-10 text-center text-white sm:px-12">
            <h2 className="font-display text-xl font-bold tracking-[-0.015em] text-gold-on-ink">
              {copy.ask.heading}
            </h2>
            <p className="mx-auto mt-2.5 max-w-[560px] text-[15px] leading-relaxed text-white/80">
              {copy.ask.body}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-3">
              <Link href={requestHref} className="pill-arrow yellow"><span className="pill-body">{copy.ask.primary}</span><span className="pill-tip" aria-hidden="true" /></Link>
              <Link
                href={href("/journal/where-to-stay-in-chiang-mai")}
                className="self-center text-[14px] text-white/80 underline underline-offset-4 hover:text-white"
              >
                {copy.ask.secondary}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
