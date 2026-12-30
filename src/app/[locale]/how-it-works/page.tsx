import type { Metadata } from "next";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleLink } from "@/components/article-link";
import { Faq } from "@/components/faq";
import heroWideSrc from "@/illustrations/brand-character/hero-wide.jpg";
import heroMobileSrc from "@/illustrations/brand-character/hero-mobile.jpg";
import vpChannels from "@/illustrations/value-props/vp-channels.png";
import vpLegal from "@/illustrations/value-props/vp-legal.png";
import vpTeam from "@/illustrations/value-props/vp-team.png";
import { JsonLd } from "@/components/json-ld";
import { ChannelMarquee } from "@/components/channel-marquee";
import { TeamRow } from "@/components/team-row";
import { type Dictionary, getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { pickPhoto } from "@/lib/photos";
import {
  FEATURED_PROPERTY,
  listedHouse,
  propertyCoverPhoto,
  unitKey,
} from "@/lib/property";
import { pageMeta } from "@/lib/site";
import { faqSchema } from "@/lib/structured-data";
import { ContactForm } from "../contact/contact-form";
import { RouteTabs } from "./route-tabs";
import { Hl } from "@/components/hl";

/**
 * The owner page: a management sales page, and the owner form at the foot of it.
 *
 * Restructured 06/11/2026, Paul's direction, from Concept 2 (hiw-concept2-1105) and the
 * narrative system's order: who it is for, the misread, what we do, the proof, the limits,
 * how it is charged, the ask. Management (S3) is the pitch; the other services sit below it.
 *
 * Block order: hero (management, then the core claim) -> two numbers (who sees it, who
 * books, what keeps it listed) -> what management runs -> the house we run and the team ->
 * where are you starting from -> the fit -> when you need them -> FAQ -> the owner form ->
 * guest link.
 *
 * The conversion is the owner form, the first ICP filter (decision 73 in the consulting
 * repo). It sits on this page as the last block, and every button here scrolls to it rather
 * than leaving for /contact. /contact renders the same component, so there is still one form
 * and one conversion to count.
 *
 * No price anywhere (decision 55). Airbnb-only management, the set-up fee waiver and the
 * founding-client offer are proposal-only (decision 79 and Nils's ruling) and never appear.
 */

const FORM = "#owner-form";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.metaHowTitle,
    description: t.metaHowDesc,
    path: "/how-it-works",
    locale,
  });
}

function faqList(t: Dictionary): { q: string; a: string }[] {
  return [
    { q: t.c2FaqChargeQ, a: t.c2FaqChargeA },
    { q: t.c2FaqCleanQ, a: t.c2FaqCleanA },
    { q: t.c2FaqSwitchQ, a: t.c2FaqSwitchA },
    { q: t.c2FaqNotListedQ, a: t.c2FaqNotListedA },
    { q: t.hwFaq4Q, a: t.hwFaq4A },
    { q: t.hwFaq6Q, a: t.hwFaq6A },
    { q: t.hwFaq8Q, a: t.hwFaq8A },
    { q: t.hwFaq5Q, a: t.hwFaq5A },
    { q: t.hwFaq7Q, a: t.hwFaq7A },
  ];
}

export default async function HowItWorksPage({
  params,
}: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);
  const faq = faqList(t);

  // The hero photograph, in the homepage's treatment: one image behind the whole panel
  // with a scrim over it, rather than a photo boxed into a column beside the copy.
  const heroImage = { alt: "", sizes: "(min-width: 1440px) 1400px, 100vw", priority: true };
  const heroWide = getImageProps({ ...heroImage, src: heroWideSrc }).props;
  const heroTall = getImageProps({ ...heroImage, src: heroMobileSrc }).props;
  // One cover frame per house, the one we run ourselves first, then two more so the three
  // are three addresses rather than three rooms of one.
  //
  // This block used to be three frames of Lotus House, which was right while its claim was
  // "a house we run ourselves". The claim is now what is listed with us, and three rooms of
  // one house under that heading is the old claim wearing a new one. The frames each
  // property already shows on /properties are reused through `propertyCoverPhoto`, so a
  // reader who scrolls on does not meet a different picture of the same house.
  //
  // WHICH THREE IS NOT AN AESTHETIC CHOICE. Six of the nine properties carry photography
  // taken from the owner's marketing flyer, whose ownership their profiles in the
  // consulting repo record as not established and whose publication is an open item on each
  // of them. Those six do not belong in a block that argues the company is worth trusting
  // with a house, whatever they look like. Lotus House is AgentSiam's own shoot; Cosmos
  // House and Mae Rim House came from the owner and carry no such flag. If a flagged
  // property is ever cleared, or a real shoot replaces a flyer frame, this list is where
  // that shows up.
  const proofHouses = [FEATURED_PROPERTY, listedHouse("cosmoshouse"), listedHouse("maerimhouse")].flatMap((property) => {
    const photo = property && propertyCoverPhoto(property);
    return photo ? [{ property, photo }] : [];
  });

  const heroProof = [t.c2Proof1, t.c2Proof2, t.c2Proof3, t.c2Proof4];

  // The core claim, spelled out: the two numbers, and the permission under them.
  const why = [
    { title: t.c2Why1Title, body: t.c2Why1Body, art: vpChannels },
    { title: t.c2Why2Title, body: t.c2Why2Body, art: vpTeam },
    { title: t.c2Why3Title, body: t.c2Why3Body, art: vpLegal },
  ];

  // Generated frames, numbered in tab order: a couple deciding whether to list, an owner still
  // answering messages at night, and two women talking a change over at the kitchen table.
  const routes = [
    { icon: "search", when: t.c2Route1When, take: t.c2Route1Take, why: t.c2Route1Why, photo: pickPhoto("routes", "route-1") },
    { icon: "house", when: t.c2Route2When, take: t.c2Route2Take, why: t.c2Route2Why, photo: pickPhoto("routes", "route-2") },
    { icon: "transfer", when: t.c2Route3When, take: t.c2Route3Take, why: t.c2Route3Why, photo: pickPhoto("routes", "route-3") },
  ];

  const included = [t.c2Inc1, t.c2Inc2, t.c2Inc3, t.c2Inc4, t.c2Inc5, t.c2Inc6, t.c2Inc7, t.c2Inc8];
  const excluded = [t.c2Exc1, t.c2Exc2, t.c2Exc3, t.c2Exc4, t.c2Exc6, t.c2Exc7, t.c2Exc5, t.c2Exc8];
  const housekeeping = [t.c2Hk1, t.c2Hk2, t.c2Hk3, t.c2Hk4];
  const needs = [
    { title: t.c2Need1Title, body: t.c2Need1Body },
    { title: t.c2Need2Title, body: t.c2Need2Body },
    { title: t.c2Need3Title, body: t.c2Need3Body },
    { title: t.c2Need4Title, body: t.c2Need4Body },
  ];
  const steps = [t.nextStep1, t.nextStep2, t.nextStep3];

  return (
    <div>
      {/* shape: hero -- management first, then the core claim, one button to the form. */}
      <section className="px-5">
        <div className="relative mx-auto mt-4 flex max-w-(--container-chrome) flex-col justify-center overflow-hidden rounded-panel bg-black px-6 pt-13 pb-24 sm:px-12 sm:py-14 min-[900px]:min-h-[560px]">
          {/* One <picture>, two frames, both breakpoints: the wide frame from 900px up and
              the 9:16 hand-on-the-curtain below it, swapped by <source> so only one of them
              is ever downloaded. Built from getImageProps rather than two <Image> elements
              for that reason; the cost is the blur placeholder, which this API cannot carry,
              and the panel's own bg-ink stands in as the ground.

              The phone scrim runs vertically because the copy sits on the picture there,
              and the desktop one runs horizontally because the copy sits beside the
              subject. Measured against the phone frame at the 95th percentile of its own
              pixels, white body text clears 4.5 to 1 at 0.52 ink and the headline clears
              3 to 1 at 0.39, and those numbers are flat down the whole frame: it is bright
              everywhere, so no band needs more than another. The stops hold 0.64 or more to
              86 percent, which is below the last chip row, and the chips' own white/12 fill
              is counted in that: 5.0 to 1 at their worst. Only the foot drops to 0.32, and
              the foot is the phone's pb-24, where no copy reaches and the curtain reads as
              a curtain rather than as a texture.

              The desktop stops hold 0.70 to 0.64 across the copy and then fall to nothing
              by 63 percent, so the right third of the panel is the photograph with no ink
              over it at all and the subject's face carries 0.03. The fall is steep on
              purpose: she stands at 57 percent and the copy block ends near 50, so there
              is about seven percent of the panel to spend and no more. These are measured
              on the worst single pixel under each line box rather than the 95th
              percentile, with the chips' white/12 fill counted, and taken as the worst
              reading across 940px, 1024, 1180 and the cap, in English and in Thai: the
              headline clears 3 to 1 at 6.7, body at 7.1, the link at 8.1, and the worst
              chip sits at 5.3.

              1024px is the hard case rather than the wide one, which is why it is in that
              set. The copy block is capped at 660px, so the narrower the panel the further
              across it the copy reaches: at the cap it ends at 51 percent, at 1024 it runs
              to 62, straight into the band being cleared for her. Anything that widens
              that block, or a language that fills more of it, is measured again here
              before these stops move.

              object-[58%_100%] anchors the wide frame to its bottom edge, which is what
              carries the subject's face into the upper third of the panel. Below a 16:9
              panel there is no vertical overflow left to spend and the Y stops mattering,
              so the one value is right at every width. */}
          <picture className="absolute inset-0">
            <source media="(min-width: 900px)" srcSet={heroWide.srcSet} />
            <img
              {...heroTall}
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover object-[50%_50%] min-[900px]:object-[58%_100%]"
            />
          </picture>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0.74)_0%,rgba(10,10,10,0.70)_50%,rgba(10,10,10,0.64)_86%,rgba(10,10,10,0.32)_100%)] min-[900px]:bg-[linear-gradient(90deg,rgba(10,10,10,0.70)_0%,rgba(10,10,10,0.64)_50%,rgba(10,10,10,0.03)_57%,rgba(10,10,10,0)_63%)]"
          />
          <div className="relative min-[900px]:max-w-[min(660px,calc(60%-24px))]">
            <span className="glass-pill">
              {t.ownerHeroEyebrow}
            </span>
            <h1 className="mt-4.5 font-headline text-[clamp(28px,5vw,42px)] font-extrabold leading-[1.08] tracking-[-0.03em] uppercase text-gold-on-ink">
              {t.c2HeroTitle}
            </h1>
            <p className="mt-4 max-w-[560px] text-base leading-relaxed text-white/85">
              {t.c2HeroSub}
            </p>
            {/* pill-light, not pill-primary: the panel ground changed from blue to ink when
                the hero took a photograph, and an ink fill on ink is an invisible button. */}
            <div className="mt-7 flex flex-wrap items-center gap-5.5">
              <a href={FORM} className="pill-arrow yellow"><span className="pill-body">{t.c2CtaManage}</span><span className="pill-tip" aria-hidden="true" /></a>
              <a
                href="#start"
                className="hit inline-block text-[14.5px] text-white underline underline-offset-4"
              >
                {t.c2CtaStart}
              </a>
            </div>
            <ul className="mt-7 flex flex-wrap gap-2">
              {heroProof.map((item) => (
                <li
                  key={item}
                  className="rounded-full bg-white/12 px-3.5 py-1.5 text-[13px] font-semibold text-white"
                >
                  ✓ {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* shape: logo-strip -- the channels, running under the hero. */}
      <ChannelMarquee label={t.c2ChannelsLabel} />

      {/* shape: value-glyph-grid -- the core claim spelled out: who sees it, who books, what keeps it listed. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="mx-auto max-w-[816px] text-center font-display text-[clamp(26px,4.4vw,40px)] leading-[1.2] font-bold uppercase">
          {t.c2WhyTitle}
        </h2>
        <p className="mx-auto mt-4 max-w-[675px] text-center text-[16px] leading-[1.5] text-muted">
          {t.c2WhyBody}
        </p>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {/* The objects carry pink themselves, so their ground is never pink. */}
          {why.map((card) => (
            <div key={card.title}>
              <div className={`bg-skeleton relative flex aspect-square items-center justify-center overflow-hidden rounded-[28px]`}>
                <Image
                  src={card.art}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="(min-width: 640px) 320px, 90vw"
                  className="object-contain"
                />
              </div>
              <h3 className="mt-5 font-display text-[20px] leading-[1.2] font-semibold">
                {card.title}
              </h3>
              <p className="mt-2.5 text-[14.5px] leading-[1.55] tracking-[-0.014em] text-muted">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* shape: included-split -- what management runs, what housekeeping adds, what neither includes. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
          {t.c2ScopeTitle}
        </h2>
        <p className="mt-2 max-w-[700px] text-[15px] leading-relaxed text-muted">
          {t.c2ScopeIntro}
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
          <div className="rounded-panel bg-surface px-6.5 py-6">
            <h3 className="eyebrow v-eyebrow v-yes">{t.c2IncTitle}</h3>
            <ul className="mt-3.5 flex flex-col gap-2.5">
              {included.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm leading-normal">
                  <span aria-hidden="true" className="li-mark li-yes" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-panel bg-surface px-6.5 py-6">
            <h3 className="eyebrow v-eyebrow v-plus">{t.c2HkTitle}</h3>
            <ul className="mt-3.5 flex flex-col gap-2.5">
              {housekeeping.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm leading-normal">
                  <span aria-hidden="true" className="li-mark li-plus" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-panel bg-surface px-6.5 py-6">
            <h3 className="eyebrow v-eyebrow v-no">{t.c2ExcTitle}</h3>
            <ul className="mt-3.5 flex flex-col gap-2.5">
              {excluded.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm leading-normal">
                  <span aria-hidden="true" className="li-mark li-no" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-5 max-w-[760px] text-[15px] font-semibold leading-relaxed">
          {t.c2SupplierLine}
        </p>
      </section>

      {/* shape: proof-block -- the houses listed with us, then the people who run them. */}
      {proofHouses.length > 0 ? (
        <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
            {t.proofTitle}
          </h2>
          <p className="mt-2 max-w-[640px] text-[15px] leading-relaxed text-muted">
            {t.proofBody}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {proofHouses.map(({ property, photo }) => (
              <div key={unitKey(property)} className="relative aspect-4/3 overflow-hidden rounded-box">
                <Image
                  src={photo.src}
                  alt={photo.alt || property.title}
                  lang="en"
                  placeholder="blur"
                  fill
                  sizes="(min-width: 640px) 340px, 100vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          {/* /properties rather than the one house, because the block now stands for what is
              listed with us. The guest route out at the foot of the page still points at the
              featured house, which is the only one this site can take a booking for. */}
          <Link
            href={href("/properties")}
            className="hit mt-4 inline-block text-sm font-semibold text-primary hover:text-text"
          >
            {t.allProperties} →
          </Link>
        </section>
      ) : null}

      {/* shape: team-row -- The people. Rendered from a component, so the page declares it here. */}
      <TeamRow t={t} heading={t.meetTheTeam} />

      {/* shape: route-grid -- where are you starting from: three routes, each ending at the form. */}
      <section id="start" className="mx-auto max-w-(--container-prose) scroll-anchor px-5 pt-16">
        <div className="overflow-hidden rounded-[28px] bg-ink px-5 py-14 sm:px-10 sm:py-20">
          <div className="mx-auto max-w-[1040px]">
            <h2 className="mx-auto max-w-[762px] text-center font-display text-[clamp(26px,4.4vw,40px)] leading-[1.2] font-bold uppercase text-gold-on-ink">
              {t.c2RouteTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-[675px] text-center text-[16px] leading-[1.5] tracking-[-0.013em] text-white/75">
              {t.c2RouteBody}
            </p>
            <RouteTabs routes={routes} panelLabel={t.c2RouteTitle} />
            <div className="mt-10 text-center">
              <a href={FORM} className="pill-arrow yellow"><span className="pill-body">{t.c2CtaManage}</span><span className="pill-tip" aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </section>

      {/* shape: highlight-panel -- the fit, and the honest No. No figure. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-15">
        <div className="pair pair-sand">
          <h3><Hl text={t.c2FitTitle} /></h3>
          <p>{t.c2FitBody}</p>
        </div>
      </section>

      {/* shape: service-list -- the services owners take when they need them. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-16">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
          {t.c2NeedTitle}
        </h2>
        <p className="mt-2 max-w-[640px] text-[15px] leading-relaxed text-muted">
          {t.c2NeedBody}
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {needs.map((need) => (
            <a
              key={need.title}
              href={FORM}
              className="rounded-panel bg-surface px-6.5 py-5.5 transition-colors hover:bg-sand"
            >
              <h3 className="font-display text-[18px] font-bold tracking-[-0.015em]">
                {need.title} →
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{need.body}</p>
            </a>
          ))}
        </div>
      </section>

      {/* shape: faq-rows -- FAQ. */}
      <section className="mx-auto max-w-(--container-prose) px-5 pt-15">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
          {t.faqTitle}
        </h2>
        <Faq items={faq} />
        <ArticleLink
          outlet="host-newsletter"
          slug="monthly-or-nightly-letting-chiang-mai"
          locale={locale as Locale}
        />
        <JsonLd data={faqSchema(faq)} />
        {/* The six services this page describes, named from the same dictionary keys the
            cards above render. Here rather than in the layout's organisation node, which
            stays byte-identical across the three locales on purpose. */}
      </section>

      {/* shape: contact-form -- the conversion: the owner form, on the page, with what happens next. */}
      <section id="owner-form" className="mx-auto max-w-(--container-prose) scroll-anchor px-5 pt-16">
        <div className="rounded-panel bg-surface px-6 py-9 sm:px-10">
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">
            {t.c2CloseTitle}
          </h2>
          <p className="mt-2 max-w-[600px] text-[15px] leading-relaxed text-muted">
            {t.c2CloseBody}
          </p>
          <div className="mt-7 grid items-start gap-10 min-[900px]:grid-cols-[1fr_300px]">
            <ContactForm
              t={t}
              locale={locale}
              homeHref={href("/")}
              privacyHref={href("/privacy-policy")}
            />
            <aside className="rounded-panel bg-white p-6">
              <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
                {t.whatHappensNext}
              </h3>
              <ol className="mt-3.5 flex flex-col gap-3.5">
                {steps.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="font-mono font-semibold text-primary">{i + 1}</span>
                    <span className="text-sm leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </aside>
          </div>
        </div>
      </section>

      {/* shape: cross-audience-link -- the guest route out, one tier below. */}
      <section className="mx-auto flex max-w-(--container-prose) flex-wrap items-center gap-2.5 px-5 pb-17 pt-8.5">
        <span className="text-sm text-muted">{t.lookingToStay}</span>
        <Link
          href={href("/properties")}
          className="hit text-sm font-semibold text-primary hover:text-text"
        >
          {t.viewProperty} →
        </Link>
      </section>
    </div>
  );
}
