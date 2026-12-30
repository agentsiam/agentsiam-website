import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleLink } from "@/components/article-link";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { StayRequestForm } from "@/components/stay-request-form";
import { getDictionary, type Dictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { AREAS } from "@/lib/areas";
import { pickPhoto } from "@/lib/photos";
import { PROPERTIES } from "@/lib/property";
import { pageMeta, routeOgImage } from "@/lib/site";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { alt as ogAlt } from "./opengraph-image";
import { breadcrumbSchema, faqSchema, type Crumb } from "@/lib/structured-data";
import { Hl } from "@/components/hl";
import artMonthlyRate from "@/illustrations/house-for-rent/monthly-rate.png";
import artWhatsIncluded from "@/illustrations/house-for-rent/whats-included.png";
import artDeposit from "@/illustrations/house-for-rent/deposit.png";
import artWifi from "@/illustrations/house-for-rent/wifi.png";

/**
 * Monthly house rental in Chiang Mai: the template for the guest-demand pages.
 *
 * Target query: "house for rent chiang mai" (Search Console, www property, 31/07 to
 * 30/10/2026: 31 variants, 101 impressions, average position 7.6, 0 clicks).
 *
 * Block order: hero (the search's own question, one button to the form) -> the four
 * answers every long-stay guest asks, as cards -> the numbered steps after a request ->
 * the request form -> the FAQ that carries the FAQPage markup -> the neighbourhoods ->
 * the houses we run ourselves. Lotus House is a link, not a tile: the page answers the
 * search, it is not a listing.
 *
 * Built from the same named shapes as the rest of the site rather than as a prose
 * document, which is what it was. The hero carries a generated frame serving `reframe`:
 * the misread is that there is nothing to find, when what a renter can see is the
 * agent-listed slice, so the frame is the owner herself opening her own door. Two earlier
 * frames were pulled, one shot from the pavement at a closed gate, which served `fit` and
 * belongs to the area grid, and one shot from inside the boundary at an open gate, which
 * argued the right thing without a person in it.
 *
 * This frame departs from the imagery method on two points, both on Paul's direction,
 * 15/11/2026, against references he supplied: a performed expression, and a visitor in
 * frame. The method's acceptance checks forbid the first and the four standing limits
 * forbid depicting a guest. Her gaze stays off the lens, on the person arriving, so the
 * no-eye-contact half of the rule still holds, and the visitor is a shoulder and the back
 * of a head far out of focus rather than anyone identifiable. See decision 96.
 *
 * The ground stays underneath the image as what shows if the file fails to load.
 *
 * English, Thai and Chinese. The copy lives in the dictionaries under the `hfr` keys; Thai
 * addresses the guest as คุณ. The area names in the form stay English on every locale,
 * because that value is what reaches the mailbox.
 *
 * The approach for homes we do not list (finding service, owners only) is Ariya's,
 * 01/11/2026. Nothing here says such a home is checked: AgentSiam promises nothing about a
 * home it does not run (narrative-system.md, G2). The owner's fee stays off the page.
 */

const PATH = "/house-for-rent-chiang-mai";

function pageCopy(t: Dictionary) {
  return {
    metaTitle: t.hfrMetaTitle,
    metaDesc: t.hfrMetaDesc,
    crumb: t.hfrCrumb,
    eyebrow: t.hfrEyebrow,
    h1: t.hfrH1,
    intro: t.hfrIntro.replace("{count}", String(PROPERTIES.length)),
    answers: [
      { q: t.hfrAns1Q, a: t.hfrAns1A, art: artMonthlyRate },
      { q: t.hfrAns2Q, a: t.hfrAns2A, art: artWhatsIncluded },
      { q: t.hfrAns3Q, a: t.hfrAns3A, art: artDeposit },
      { q: t.hfrAns4Q, a: t.hfrAns4A, art: artWifi },
    ],
    howTitle: t.hfrHowTitle,
    how: [t.hfrHow1, t.hfrHow2, t.hfrHow3, t.hfrHow4],
    haveBody: t.hfrHaveBody,
    haveLink: t.hfrHaveLink,
    formTitle: t.hfrFormTitle,
    formBody: t.srFormIntro,
    faqTitle: t.hfrFaqTitle,
    faq: [
      { q: t.hfrFaq1Q, a: t.hfrFaq1A },
      { q: t.hfrFaq2Q, a: t.hfrFaq2A },
      { q: t.hfrFaq3Q, a: t.hfrFaq3A },
      { q: t.hfrFaq4Q, a: t.hfrFaq4A },
      { q: t.hfrFaq5Q, a: t.hfrFaq5A },
      { q: t.hfrFaq7Q, a: t.hfrFaq7A },
      { q: t.hfrFaq6Q, a: t.hfrFaq6A },
    ],
  };
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.hfrMetaTitle,
    description: t.hfrMetaDesc,
    path: PATH,
    locale,
    image: routeOgImage(locale, PATH, ogAlt),
  });
}

export default async function HouseForRentPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const COPY = pageCopy(t);
  const href = (path: string) => localePath(locale as Locale, path);
  const crumbs: Crumb[] = [{ name: COPY.crumb }];
  const heroPhoto = pickPhoto("heroes", "host-at-the-door");

  return (
    <div className="guest-ground">
      <JsonLd data={breadcrumbSchema(locale, crumbs)} />
      <JsonLd data={faqSchema(COPY.faq.map((item) => ({ q: item.q, a: item.a })))} />

      {/* shape: hero -- the question the page answers, and the one button that answers it. */}
      <section className="px-5">
        <div className="relative mx-auto mt-4 max-w-(--container-chrome) overflow-hidden rounded-panel bg-black px-6 py-13 sm:px-12 sm:py-14">
          {/* The frame serves this hero's own spine slots, not `fit`: a hero carries
              `symptom`, `reframe` and `ask`, and the first pair of frames was briefed
              against `fit` and pulled for it. The ground stays underneath as what shows
              if the file fails to load. */}
          {heroPhoto ? (
            <div className="absolute inset-y-0 left-[40%] right-[32%] hidden min-[900px]:block">
              {/* The host photograph sits between the copy and the A, fading into the black
                  on the copy side so her face never sits behind the headline. */}
              <Image
                src={heroPhoto.src}
                alt={heroPhoto.alt}
                lang="en"
                placeholder="blur"
                fill
                priority
                sizes="(min-width: 900px) 600px, 0px"
                className="object-cover object-[center_30%]"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-black via-black/10 to-transparent" />
            </div>
          ) : null}
          <div aria-hidden="true" className="absolute inset-y-0 right-0 hidden w-[32%] min-[900px]:block">
            {/* The A as a solid brown shape on yellow: the brown and yellow pairing. */}
            <div className="a-window h-full !min-h-0 !rounded-none">
              <div className="img bg-ink" />
            </div>
          </div>
          <div className="relative min-[900px]:max-w-[min(680px,calc(66%-24px))]">
            <span className="glass-pill">
              {COPY.eyebrow}
            </span>
            <h1 className="mt-4.5 font-headline text-[clamp(28px,5vw,42px)] font-extrabold leading-[1.08] tracking-[-0.03em] uppercase text-gold-on-ink">
              <Hl text={COPY.h1} />
            </h1>
            <p className="mt-4 max-w-[560px] text-base leading-relaxed text-white/85">
              {COPY.intro}
            </p>
            <div className="mt-7">
              <a href="#request" className="pill-arrow yellow"><span className="pill-body">{COPY.formTitle}</span><span className="pill-tip" aria-hidden="true" /></a>
            </div>
          </div>
          {/* The phone copy. The frames are portrait, made for the tall column this hero
              carries at 900px and up, so the ratio stays close to the source: a 16:10 band
              out of the middle of a 2:3 frame is a slice, not a photograph. Its own
              `sizes` keeps the two copies from both being fetched, and it is above the
              fold on a phone, so it carries `priority`. */}
          {heroPhoto ? (
            <div className="relative mt-8 aspect-4/5 overflow-hidden rounded-box min-[900px]:hidden">
              <Image
                src={heroPhoto.src}
                alt={heroPhoto.alt}
                lang="en"
                placeholder="blur"
                fill
                priority
                sizes="(min-width: 900px) 0px, calc(100vw - 88px)"
                className="object-cover"
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* shape: answer-grid -- the four questions both leads asked, each a card rather than
          a row of a definition list, so the first screen reads as four answers. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-14">
        <dl className="grid gap-4 sm:grid-cols-2">
          {COPY.answers.map((item, i) => (
            <div key={item.q} className={`tile-grad ${["sand", "sky", "pink", "green"][i % 4]} relative rounded-[28px] px-6.5 pt-6 pb-7 sm:min-h-[200px] sm:pr-[184px]`}>
              <dt className="flex flex-wrap items-center gap-3">
                <Image
                  src={item.art}
                  alt=""
                  aria-hidden="true"
                  sizes="(min-width: 640px) 152px, 120px"
                  className="mb-2 h-[120px] w-[120px] basis-full object-contain object-left sm:absolute sm:top-1/2 sm:right-6 sm:mb-0 sm:h-[152px] sm:w-[152px] sm:-translate-y-1/2 sm:basis-auto"
                />
                <span aria-hidden="true" className="glass-pill">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="eyebrow">{item.q}</span>
              </dt>
              <dd className="mt-3 text-[15px] leading-relaxed text-body">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* shape: numbered-sequence -- what happens after the request. The competitor baseline carries
          a visible numbered funnel on the page; this is ours, and it was an ordered list. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">{COPY.howTitle}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 min-[900px]:grid-cols-4">
          {COPY.how.map((step, i) => (
            <li key={step} className="rounded-panel bg-surface px-5.5 py-5.5">
              <span aria-hidden="true" className="font-mono text-[13px] font-semibold text-primary">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="mt-2.5 text-[14.5px] leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* shape: contact-form -- the conversion, in a panel rather than loose on the page. */}
      <section id="request" className="mx-auto max-w-(--container-prose) scroll-anchor px-5 pt-16">
        <div className="rounded-panel border border-hairline px-6 py-9 sm:px-10">
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
            {COPY.formTitle}
          </h2>
          <p className="mt-2 mb-7 max-w-[600px] text-[15px] leading-relaxed text-muted">
            {COPY.formBody}
          </p>
          <StayRequestForm
            labels={stayRequestLabels(t)}
            areas={AREAS.map((area) => area.name)}
            page={PATH}
            locale={locale as Locale}
            privacyHref={href("/privacy-policy")}
          />
        </div>
      </section>

      {/* shape: faq-rows -- FAQ, carrying the FAQPage markup. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-15">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">{COPY.faqTitle}</h2>
        <Faq items={COPY.faq.map((item) => ({ q: item.q, a: item.a }))} />
      </section>

      {/* shape: cross-link -- the neighbourhoods, as the way out to the area pages. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">
          {t.navDestinations}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {AREAS.map((area) => (
            <li key={area.slug}>
              <Link
                href={href(`/destinations/${area.slug}`)}
                className="inline-block rounded-full border-[1.5px] border-hairline px-3.5 py-2 text-[12.5px] hover:border-ink"
              >
                {area.name}
              </Link>
            </li>
          ))}
        </ul>
        <ArticleLink
          outlet="journal"
          slug="chiang-mai-international-schools-by-area"
          locale={locale as Locale}
        />
      </section>

      {/* shape: highlight-panel -- the houses we run ourselves, as the page's closing beat
          rather than a paragraph stranded under the form. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pb-18 pt-15">
        <div className="pair pair-blue">
          <p>{COPY.haveBody}</p>
          <div className="pair-actions">
            <Link href={href("/properties")} className="pill-arrow pink">
              <span className="pill-body">{COPY.haveLink}</span>
              <span className="pill-tip" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
