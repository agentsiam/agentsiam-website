import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Faq } from "@/components/faq";
import { Hl } from "@/components/hl";
import { JsonLd } from "@/components/json-ld";
import { StayRequestForm } from "@/components/stay-request-form";
import { getDictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { AREAS } from "@/lib/areas";
import type { pickPhoto } from "@/lib/photos";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { breadcrumbSchema, faqSchema, type Crumb } from "@/lib/structured-data";

/**
 * The guest-demand page: a hero with the search's own question and one button to the form,
 * four answer cards, the steps after a request, the form, the FAQ with its markup, the
 * neighbourhoods and the houses on the site. One page is written to one guest segment
 * (narrative-system.md section 4), so each route brings its own words and nothing else.
 */
export type GuestDemandCopy = {
  crumb: string;
  eyebrow: string;
  h1: string;
  intro: string;
  answers: { q: string; a: string; art: StaticImageData }[];
  howTitle: string;
  how: string[];
  haveBody: string;
  haveLink: string;
  /** Where the closing button goes, when that is not the whole of /properties. */
  havePath?: string;
  formTitle: string;
  formBody: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
};

export function GuestDemandPage({
  locale,
  path,
  copy,
  heroPhoto,
  wide = false,
  linkAreas,
  children,
}: {
  locale: Locale;
  path: string;
  copy: GuestDemandCopy;
  heroPhoto: ReturnType<typeof pickPhoto>;
  /** A landscape photograph that fills the whole hero card, in place of the portrait strip. */
  wide?: boolean;
  /** The neighbourhoods to link to, by slug. All of them when left out. */
  linkAreas?: string[];
  /** The way out to an article or a sister page, under the neighbourhoods. */
  children?: ReactNode;
}) {
  const t = getDictionary(locale);
  const href = (to: string) => localePath(locale, to);
  const crumbs: Crumb[] = [{ name: copy.crumb }];

  return (
    <div className="guest-ground">
      <JsonLd data={breadcrumbSchema(locale, crumbs)} />
      <JsonLd data={faqSchema(copy.faq)} />

      {/* shape: hero -- the question the page answers, and the one button that answers it. */}
      <section className="px-5">
        <div className="relative mx-auto mt-4 max-w-(--container-chrome) overflow-hidden rounded-panel bg-black px-6 py-13 sm:px-12 sm:py-14">
          {/* The frame serves this hero's own spine slots, not `fit`: a hero carries
              `symptom`, `reframe` and `ask`, and the first pair of frames was briefed
              against `fit` and pulled for it. The ground stays underneath as what shows
              if the file fails to load. */}
          {wide && heroPhoto ? (
            <>
              {/* The photograph fills the whole card, as on the homepage. One scrim runs left to
                  right, with stops in px because the text column has a fixed width, and stays
                  light enough that the room still reads behind the words. On a phone the
                  photograph is a band above the copy, so nothing needs a scrim. */}
              <div className="relative -mx-6 -mt-13 mb-8 h-[240px] overflow-hidden sm:-mx-12 sm:-mt-14 min-[900px]:absolute min-[900px]:inset-0 min-[900px]:m-0 min-[900px]:h-auto">
                <Image
                  src={heroPhoto.src}
                  alt={heroPhoto.alt}
                  lang="en"
                  placeholder="blur"
                  fill
                  priority
                  sizes="(min-width: 900px) min(1240px, 100vw), 150vw"
                  className="object-cover object-[85%_60%] min-[900px]:object-center"
                />
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-0 hidden min-[900px]:block min-[900px]:bg-[linear-gradient(90deg,rgba(10,10,10,0.56)_0px,rgba(10,10,10,0.62)_600px,rgba(10,10,10,0.42)_720px,rgba(10,10,10,0)_900px)]"
              />
            </>
          ) : null}
          {!wide && heroPhoto ? (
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
          {wide ? null : (
            <div aria-hidden="true" className="absolute inset-y-0 right-0 hidden w-[32%] min-[900px]:block">
              {/* The A as a solid brown shape on yellow: the brown and yellow pairing. */}
              <div className="a-window h-full !min-h-0 !rounded-none">
                <div className="img bg-ink" />
              </div>
            </div>
          )}
          <div className="relative min-[900px]:max-w-[min(680px,calc(66%-24px))]">
            <span className="glass-pill">
              {copy.eyebrow}
            </span>
            <h1 className="mt-4.5 font-headline text-[clamp(28px,5vw,42px)] font-extrabold leading-[1.08] tracking-[-0.03em] uppercase text-gold-on-ink">
              <Hl text={copy.h1} />
            </h1>
            <p className="mt-4 max-w-[560px] text-base leading-relaxed text-white/85">
              {copy.intro}
            </p>
            <div className="mt-7">
              <a href="#request" className="pill-arrow yellow"><span className="pill-body">{copy.formTitle}</span><span className="pill-tip" aria-hidden="true" /></a>
            </div>
          </div>
          {/* The phone copy. The frames are portrait, made for the tall column this hero
              carries at 900px and up, so the ratio stays close to the source: a 16:10 band
              out of the middle of a 2:3 frame is a slice, not a photograph. Its own
              `sizes` keeps the two copies from both being fetched, and it is above the
              fold on a phone, so it carries `priority`. */}
          {!wide && heroPhoto ? (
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
          a row of a definition list, so the first screen reads as the answers. An odd last tile takes the whole row. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-14">
        <dl className="grid gap-4 sm:grid-cols-2">
          {copy.answers.map((item, i) => (
            <div key={item.q} className={`tile-grad ${["sand", "sky", "pink", "green"][i % 4]} relative rounded-[28px] sm:last:odd:col-span-2 px-6.5 pt-6 pb-7 sm:min-h-[200px] sm:pr-[184px]`}>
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
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">{copy.howTitle}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 min-[900px]:grid-cols-4">
          {copy.how.map((step, i) => (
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
            {copy.formTitle}
          </h2>
          <p className="mt-2 mb-7 max-w-[600px] text-[15px] leading-relaxed text-muted">
            {copy.formBody}
          </p>
          <StayRequestForm
            labels={stayRequestLabels(t)}
            areas={AREAS.map((area) => area.name)}
            page={path}
            locale={locale}
            privacyHref={href("/privacy-policy")}
          />
        </div>
      </section>

      {/* shape: faq-rows -- FAQ, carrying the FAQPage markup. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-15">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">{copy.faqTitle}</h2>
        <Faq items={copy.faq} />
      </section>

      {/* shape: cross-link -- the neighbourhoods, as the way out to the area pages. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">
          {t.navDestinations}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {AREAS.filter((area) => !linkAreas || linkAreas.includes(area.slug)).map((area) => (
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
        {children}
      </section>

      {/* shape: highlight-panel -- the houses we run ourselves, as the page's closing beat
          rather than a paragraph stranded under the form. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pb-18 pt-15">
        <div className="pair pair-blue">
          <p>{copy.haveBody}</p>
          <div className="pair-actions">
            <Link href={href(copy.havePath ?? "/properties")} className="pill-arrow pink">
              <span className="pill-body">{copy.haveLink}</span>
              <span className="pill-tip" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
