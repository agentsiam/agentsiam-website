import type { Metadata } from "next";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { Faq } from "@/components/faq";
import { IconChip } from "@/components/icon";
import { TrackedLink } from "@/components/tracked-link";
import { JsonLd } from "@/components/json-ld";
import { faqSchema } from "@/lib/structured-data";
import { GUIDE_DISTANCES, GUIDE_PLACES } from "@/lib/guide.generated";
import { guideStart, guideStartLabel } from "@/lib/guide-start";
import { categoryIcon, categoryLabel } from "@/lib/guide-vocabulary";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { FEATURED_PROPERTY, LOTUS_HOUSE, PROPERTIES, ratingLabel, unitKey } from "@/lib/property";
import { PropertyTile } from "@/components/property-tile";
import { areaVibe } from "@/i18n/area-vibe";
import { AREAS } from "@/lib/areas";
import { areaName } from "@/lib/area-content";
import heroLandscape from "@/photos/_hero/house_garden_hero_wide.jpg";
import heroPortrait from "@/photos/_hero/house_garden_hero_portrait.jpg";
import longStayBackdrop from "@/photos/_panels/long-stay-house-at-dusk.webp";
import longStayBackdropPortrait from "@/photos/_panels/long-stay-house-at-dusk-portrait.webp";
import {
  routeOgImage,
  OG_LOCALE,
  SITE_NAME,
  absoluteUrl,
  languageAlternates,
  WHATSAPP_NUMBER,
} from "@/lib/site";
import { alt as ogAlt } from "./properties/opengraph-image";

// The homepage keeps an absolute title rather than the layout's "%s | AgentSiam" template,
// so the brand name is not repeated twice in the tab and in search results.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const title = t.metaHomeTitle;
  // The renter card, which lives under /properties: see properties/opengraph-image.tsx.
  const image = routeOgImage(locale, "/properties", ogAlt);

  return {
    title: { absolute: title },
    description: t.metaHomeDesc,
    alternates: {
      canonical: absoluteUrl(locale, "/"),
      languages: languageAlternates("/"),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      // A page-level openGraph replaces the layout's outright, so this object has to
      // carry everything the layout would have: the homepage published no og:locale at
      // all, in any language, because this one was hand-built for the absolute title.
      locale: OG_LOCALE[locale],
      url: absoluteUrl(locale, "/"),
      title,
      description: t.metaHomeDesc,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: t.metaHomeDesc,
      images: [image],
    },
  };
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);
  const property = FEATURED_PROPERTY;
  // The homepage is for renters in every language (Paul, 03/11/2026). Owners are sent to
  // /how-it-works, which carries the services, so this page signposts it once and no more.
  // The audience fork and the three service cards that used to sit here are gone with that.

  // Three ways in, by length of stay, replacing the destination and date search, which
  // offered three cities and one bookable house. The monthly facts in the second choice are
  // the same ones /house-for-rent-chiang-mai states (hfrAns2A), not new claims.
  const choices = [
    {
      key: "nights",
      event: "home_nights_click" as const,
      title: t.homeChoiceNightsTitle,
      body: t.homeChoiceNightsBody,
      cta: t.homeChoiceNightsCta,
      href: href("/properties"),
    },
    {
      key: "month",
      event: "home_month_click" as const,
      title: t.homeChoiceMonthTitle,
      body: t.homeChoiceMonthBody,
      cta: t.homeChoiceMonthCta,
      href: href("/properties"),
    },
    {
      key: "find",
      event: "home_find_click" as const,
      title: t.homeChoiceFindTitle,
      body: t.homeChoiceFindBody,
      cta: t.areaFaqMonthLink,
      href: href("/house-for-rent-chiang-mai#request"),
    },
  ];

  // The hero ground. Paul, 24/08/2026: the hero should carry a photograph rather than the
  // flat ink panel. The migration plan's original shot list asked for "one Chiang Mai
  // context frame for the homepage hero" and this is it -- sunset over the mountains, shot
  // from the Lotus House terrace, so it is real, ours, and actually of Chiang Mai.
  //
  // Deliberately not IMG_4991, the terrace-at-sunset frame: the 18/08 QA pass ruled it out
  // of lead roles because it shows a man in the tub and a beer on the table, and it is the
  // uncovered tub the rooftop-bathtub disclosure exists for. Fine as gallery photo nine,
  // wrong as the front door.
  //
  // Paul, 03/11/2026: the sunset was replaced by the roof terrace itself, tub and loungers,
  // because a sky reads as anywhere and the terrace is this house. Centred rather than
  // bottom-cropped: the subject sits in the middle of the frame, not on a ridge line.
  //
  // Paul, later the same day: the living room instead, because the headline promises a home
  // for a week or a year and a bathing terrace promises an amenity. Two of the three cards
  // below now sell stays of a month or more, and the living room is the room those guests
  // are buying. It also carries its subject across the whole frame, where the terrace corner
  // had one white object against a blank wall, so both crops below keep a readable scene
  // rather than throwing the subject away.
  //
  // Paul, 15/11/2026: the Yi Peng sky lanterns instead of the living room. A generated frame
  // of the festival at night, approved after several rounds, so this hero is the one image on
  // the site that is not a photograph of ours. That is the deliberate exception and not a
  // drift: the argument at the top of this comment, real and ours and actually of Chiang Mai,
  // still governs every property photo.
  //
  // Both frames are static imports rather than a runtime lookup in the generated manifest.
  // The underscore on src/photos/_hero/ is what keeps them out of the gallery and away from
  // the re-encoder, and it only half worked: downscale-photos.mjs skips an underscored
  // directory at any depth, but build-photo-manifest.mjs applied that rule to subfolders
  // inside a set and not to the set folders themselves, so _hero arrived as a fourteenth
  // photo set with two captionless entries. The manifest builder now applies it at both
  // levels, which is what its own comment always claimed. The frames themselves arrive
  // capped at the 2560 long edge the re-encoder uses and at the same quality, so it has
  // nothing to do with them either way.
  //
  // There is no flat ink panel fallback any more, and losing it is the point of the static
  // import. A missing file now fails the build and names itself, which is louder and safer
  // than a hero that quietly serves a blue and gold panel nobody notices for a month.

  // Art direction. The panel's height is set by the text stack, so at 375 it is a 0.34 ratio
  // box, and object-fit cover on a landscape frame keeps only a narrow column of its width at
  // that shape, whatever the frame is of. Phones get the 9:16 band and the wide frame is held
  // back for 900px and up, where the panel is wide enough to carry it. Both were cut and encoded
  // before they reached the repo, so nothing in the build crops them:
  // scripts/crop-hero-portrait.mjs cut the living-room portrait these replace and no longer
  // feeds this page.
  //
  // The wide frame is 2048x1152, a two-storey house across its own lawn and pool, and it is
  // composed for this panel rather than cropped into it. The panel shows the photograph in
  // exactly one place: the text column takes x 48 to 688 and the three cards take y 341 to
  // 513, so the only clear window at 1440 is the right half between y 52 and 341, which lands
  // on the frame's right half between 18% and 55% down. The house's roof and upper storey sit
  // there. An interior cannot: it puts its subject on the floor, which is the part the cards
  // cover, which is why the frame before this one read as a wall and the top of a window.
  //
  // At 1152 and up the panel is wider than 16:9, so cover scales the frame to the panel's
  // width and crops a quarter of its height, and `object-[50%_42%]` is what decides which
  // quarter: it keeps the roofline clear of the top edge and lets the pool go. Below 1152 the
  // panel is taller than the frame and the crop turns horizontal instead, holding the full
  // height and taking the middle two thirds of the width.
  //
  // The phone frame is the same photograph, cut to 9:16 at 507x902 from x 1376 and y 250 of
  // the wide one, so both devices now show the same house. The sky is cut out of the file on
  // purpose and this is the reason: a 9:16 frame is wider than the phone panel's 0.329, so
  // cover scales it to the panel's height and crops its width, and the vertical anchor does
  // nothing at all. Moving the house up the panel is something only the crop can do. Left
  // full height, the top 40% of the frame is sky, it lands behind the headline under 0.74 to
  // 0.66 of ink, and it flattens to grey.
  //
  // What it cannot do is make the photograph legible on a phone, and nothing at this layer
  // can. The panel there is 335x1019: the copy covers y 48 to 397 over that ink, the three
  // cards cover y 433 to 971 and are opaque, and what is left is three bands under 50px and
  // two 24px gutters. The frame is atmosphere at that width, which is what the lantern band
  // it replaces was good at and what a daylight house is worse at. Showing the house on a
  // phone means giving the photograph a band of its own, which is a layout decision.
  //
  // One <picture> built from getImageProps rather than two <Image> elements, because a
  // hidden <img> is still fetched and two components would mean two hero downloads. The cost
  // is the blur placeholder, which this API cannot carry (next/image docs, getImageProps);
  // the panel's own bg-ink stands in as the ground, so the photo still resolves over brand
  // ink rather than over white.
  const heroImage = { alt: "", sizes: "(min-width: 1440px) 1400px, 100vw", priority: true };
  const heroWide = getImageProps({ ...heroImage, src: heroLandscape }).props;
  const heroTall = getImageProps({ ...heroImage, src: heroPortrait }).props;
  // The three checkable facts in the long-stay block. The internet line is the plan speed,
  // 500 Mbps fibre at all three houses, recorded in each property profile (Paul, 07/11/2026);
  // it is worded as the plan, not as a measured result.
  const longStay = [
    { title: t.longStay1Title, body: t.longStay1Body },
    { title: t.longStay2Title, body: t.longStay2Body },
    { title: t.longStay3Title, body: t.longStay3Body },
  ];
  // The street around Lotus House: the host's own picks, nearest first, one per category, with
  // the routed walking time from the guide's start point, never the house (src/lib/guide-start.ts).
  // Every value comes from the generated guide, so the block cannot say anything the guide does not.
  const guideDist = GUIDE_DISTANCES[unitKey(LOTUS_HOUSE)] ?? {};
  const lotusStart = guideStart(unitKey(LOTUS_HOUSE));
  const seenCats = new Set<string>();
  const guidePicks = GUIDE_PLACES.filter((p) => p.highlight && p.name !== lotusStart?.name && guideDist[p.name]?.walk != null)
    .sort((a, b) => (guideDist[a.name].walk ?? 0) - (guideDist[b.name].walk ?? 0))
    .filter((p) => (seenCats.has(p.category) ? false : (seenCats.add(p.category), true)))
    .slice(0, 4);

  // Objections a guest has before paying, answered with the site's existing wording where it
  // exists, so the homepage and the booking flow cannot say two different things.
  const homeFaq = [
    { q: t.homeFaq1Q, a: t.heldNote },
    { q: t.homeFaq2Q, a: t.ga7 },
    { q: t.homeFaq3Q, a: t.ga6 },
    { q: t.homeFaq4Q, a: t.homeFaq4A },
  ];

  // The video viewing for a long stay: WhatsApp with the request already written where the
  // number is configured, otherwise the monthly request form, so the button never leads nowhere.
  const videoCallHref = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.homeVideoCallPrefill)}`
    : href("/house-for-rent-chiang-mai#request");

  // G2's three steps, in the order a renter experiences them.
  const findSteps = [
    { title: t.homeFind1Title, body: t.homeFind1Body },
    { title: t.homeFind2Title, body: t.homeFind2Body },
    { title: t.homeFind3Title, body: t.homeFind3Body },
  ];
  const why = [
    { title: t.whyA, body: t.whyABody },
    { title: t.whyB, body: t.whyBBody },
    { title: t.whyC, body: t.whyCBody },
  ];

  return (
    <div>
      {/* shape: hero
          -- Hero. Ink panel inset from the viewport, carrying a photograph of Chiang Mai
             behind the copy. Until 24/08/2026 this was flat ink with a blue and gold stripe
             on the right quarter; the stripes came out with the photo, because a photograph
             plus two colour blocks is three treatments competing in one panel.

             One scrim, and it runs left to right rather than top to bottom. The design
             system's .on-photo scrim (design-system.html line 219) is vertical, because it
             is built for cards whose text sits at the bottom. This hero's text sits
             top-left, so a vertical scrim darkens the wrong half: it dims the sunset and
             still leaves the headline on bright sky. Stacking both was tried first and the
             two compounded into near-black, which is the flat panel again with extra steps.

             So: a single horizontal scrim at 900px and up, using the system's own
             rgba(10,8,20,...) ink, opaque enough to hold the text column and released well
             before the right edge so the photograph actually reads. Its stops are in px
             rather than percentages, and that is the whole trick. The text column is a fixed
             width, 48px of padding plus at most 470 for the standfirst and 640 for the
             headline, while the panel grows with the viewport. A percentage gradient slides
             out from under the text as the panel narrows; a px one does not.

             Below 900px that scrim turns vertical after all, because the layout does. The
             copy stacks across the full panel width with the three cards beneath it, so
             there is no text column for a horizontal scrim to hold and its clear right end
             lands under the headline instead.

             The vertical scrim held 0.90 and 0.88 across the text block, tuned to carry
             white type over the white living-room wall that used to sit behind the copy in
             the portrait crop. Those values crush a night frame: the lanterns go to near
             black and nothing of the photograph reads on a phone at all, which is the flat
             panel again by another route. So 0.74 and 0.66 across the text block, releasing
             to 0.34 and a floor of 0.14, which lets the lanterns read in the gutters beside
             the three cards. The cards are opaque and cover the lower two thirds of the
             panel, so those gutters are the only place on a phone the photograph is visible.

             Neither scrim is a trade against legibility, and both were measured per glyph
             on the running site, sampling only the pixels a glyph actually covers rather
             than the whole of a text box. WCAG AA asks 3.0 for text the size of the headline
             and 4.5 for the standfirst. On a phone: 16.3 to 1 and 6.6 to 1.

             The horizontal scrim had to be rebuilt rather than retuned, and this is why.
             Its percentage stops were set over the white living-room wall, and against a
             night frame the standfirst failed: 3.4 to 1 at 900, 3.3 at 1024, 4.4 at 1152 and
             4.4 at 1440, about 3 percent of its own pixels under the line at the two narrow
             widths. Worst at 1024 rather than at 1440, which is the clue: that is where the
             fixed text column fills most of the panel, so its right end sits furthest along
             the gradient's falloff. Raising the percentage stops fixes the numbers and
             destroys the picture. 0.50 at the 58 percent stop measures 5.0 at 1024 and
             leaves a near-black panel, because at 1440 that stop lands on the temple. Anchor
             the stops in px and the two stop fighting: the ink sits over the text column at
             every width and is spent by 800px, where nothing of the copy reaches.

             Per glyph against the night frame, standfirst: 8.5 at 900, 7.6 at 1024, 7.7 at
             1152, 6.3 at 1440, 8.2 at 1920. Headline: 5.1 at worst. The right of the frame
             also carries less ink than the percentage scrim ever gave it.

             The wide frame is now a daylight one, and the horizontal scrim survived it
             untouched, which was not the expected answer. The stops were set over a night
             photograph and a bright frame would normally have to be met with more ink, but
             the copy sits over the dark canopy of the tree and the hill behind it rather than
             over anything lit, and the ink there is still 0.88 falling to 0.72. Composited
             off the file itself at the measured geometry: headline 5.8 at 1152, 5.6 at 1280,
             5.7 at 1440 and 5.8 at 1920; standfirst 6.8, 7.0, 7.1 and 7.1. Below 1152 the
             copy wraps and the frame crops differently, and both lines sit higher: 11.2 and
             8.0 at 900, 9.7 and 7.2 at 1024. AA asks 3.0 and 4.5.

             Measure the headline by its bounding box rather than by its lines and it reads
             3.4 at 1440, which is a measurement artefact and not a finding. The box runs to
             x 688 and the longest line ends at 604; the empty right half of the second line
             sits exactly where the scrim has spent itself and the sky is brightest, so the
             box samples pixels no glyph ever covers. Anything retuned to fix that number
             would be buying contrast for an empty rectangle and paying for it in ink across
             the hill. The alpha the frame genuinely needs under the text peaks at 0.60.

             The photo stays decorative: alt="" and aria-hidden, because the h1 immediately
             below already says what this section is, and a screen reader announcing a room
             before the headline is noise rather than information. */}
      <section className="px-5">
        <div className="relative mx-auto mt-4 max-w-(--container-chrome) overflow-hidden rounded-panel bg-ink px-6 py-12 sm:px-12 sm:py-13">
          <picture className="absolute inset-0">
            <source media="(min-width: 900px)" srcSet={heroWide.srcSet} />
            <img
              {...heroTall}
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover object-[50%_50%] min-[900px]:object-[50%_42%]"
            />
          </picture>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,8,20,0.74)_0%,rgba(10,8,20,0.66)_40%,rgba(10,8,20,0.34)_62%,rgba(10,8,20,0.14)_100%)] min-[900px]:bg-[linear-gradient(90deg,rgba(10,8,20,0.88)_0px,rgba(10,8,20,0.84)_300px,rgba(10,8,20,0.72)_520px,rgba(10,8,20,0.10)_800px,rgba(10,8,20,0.06)_100%)]"
          />

          <div className="relative min-[900px]:max-w-[min(640px,calc(58%-24px))]">
            <span className="eyebrow inline-block rounded-full bg-linear-to-b from-white/95 to-white/70 px-4.5 py-2 text-ink">
              {t.heroEyebrow}
            </span>
            <h1 className="mt-4.5 font-headline text-[clamp(28px,5.4vw,42px)] font-extrabold leading-[1.09] tracking-[-0.03em] text-white">
              {t.heroTitleA}
              <br />
              {t.heroTitleB}
            </h1>
            <p className="mt-4 max-w-[470px] text-[15.5px] leading-relaxed text-white/80">
              {t.heroSub}
            </p>

          </div>

          {/* Three choices rather than one search bar. White cards on the scrim so the
              photograph still reads between them; each is one link, so the whole card is
              the target on a phone. */}
          <ul className="relative mt-8 grid gap-3 min-[900px]:grid-cols-3">
            {choices.map((choice) => (
              <li key={choice.key}>
                <TrackedLink
                  href={choice.href}
                  event={choice.event}
                  className="group flex h-full flex-col gap-1.5 rounded-box bg-white/95 px-5.5 py-5 text-ink transition-colors hover:bg-white"
                >
                  <span className="font-display text-[17px] font-bold tracking-[-0.015em]">
                    {choice.title}
                  </span>
                  <span className="text-[13.5px] leading-relaxed text-body">
                    {choice.body}
                  </span>
                  <span className="mt-auto pt-2 text-[13.5px] font-semibold text-primary underline-offset-4 group-hover:underline">
                    {choice.cta} →
                  </span>
                </TrackedLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* shape: property-tile -- Every listed property, as the same tiles /properties
          shows, so the homepage and the results grid cannot describe a house two ways.
          Two then three columns, not auto-fill: three tiles in an auto-fill grid at 1440px
          left a fourth, empty column. Both breakpoints are written in px: `sm:` is in rem and
          sorted after `min-[900px]:` in the built CSS, so the two-column rule won. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.015em]">
              {t.featuredTitle}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {t.featuredSub.replace("{n}", String(PROPERTIES.length))}
            </p>
          </div>
          <Link
            href={href("/properties")}
            className="text-sm font-semibold text-primary hover:text-ink"
          >
            {t.allProperties} →
          </Link>
        </div>
        <div className="mt-5.5 grid gap-6 min-[640px]:grid-cols-2 min-[900px]:grid-cols-3">
          {PROPERTIES.map((item) => (
            <PropertyTile
              key={unitKey(item)}
              property={item}
              t={t}
              href={href(`/${item.slug}`)}
              locale={locale as Locale}
            />
          ))}
        </div>
      </section>

      {/* shape: proof-block
          -- Social proof. The handoff's rail carries eight review cards; we have the
             reviews we actually have, and its own comment already said "a rail of one is a
             quote". It was still drawn as a rail: one 300px card in a 1,400px row, with
             three quarters of the band empty, which reads as seven cards that failed to
             load rather than as one quote we stand behind.

             Restyled 04/11/2026, Paul's direction, after Lodgify's own reviews page: a soft
             panel with a generous radius and 44px of padding, the heading centred and set
             40px/700 uppercase as on the owner page. Two of its parts are deliberately left
             out. Its card carries a 5/5 chip, and no rating is on file here. And it splits
             each quote into a bold lead and a lighter body, which this one cannot do
             honestly: the stored quote is already cut off with an ellipsis, so there is no
             second half to set differently. Its radius is 51px and this is 28px, the figure
             used across the owner page, rather than a third rounding on the site.

             So one review is drawn as a quote at full measure and more than one goes back
             to the rail. Nothing here states a count or an average, because neither is on
             file: the figure a reader could check has to come off the platform, and a
             number nobody verified is worse than no number. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-14">
        <h2 className="mx-auto max-w-[816px] text-center font-display text-[clamp(26px,4.4vw,40px)] leading-[1.2] font-bold uppercase">
          {t.guestReviews}
        </h2>
        {property.rating ? (
          <p
            className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full bg-surface px-4 py-2 text-[14px]"
            aria-label={t.ratingAria
              .replace("{r}", ratingLabel(property.rating))
              .replace("{source}", property.rating.source)}
          >
            <span aria-hidden="true" className="text-[16px] text-sand">★</span>
            <span aria-hidden="true" className="font-semibold">
              {t.ratingOn
                .replace("{r}", ratingLabel(property.rating))
                .replace("{source}", property.rating.source)}
            </span>
            <span aria-hidden="true" className="text-muted">· {property.title}</span>
          </p>
        ) : null}

        {property.reviews.length === 1 ? (
          <figure className="mx-auto mt-10 max-w-[720px] rounded-[28px] bg-pink px-7 py-8 sm:px-11 sm:py-11">
            <blockquote
              lang={property.reviews[0].lang}
              className="font-display text-[clamp(18px,2.4vw,23px)] font-semibold leading-[1.45] tracking-[-0.01em] text-ink"
            >
              {property.reviews[0].quote}
            </blockquote>
            <figcaption className="mt-5 border-t border-ink/12 pt-4 text-[12.5px] text-ink/75">
              {t.guestReviewSource} · {property.title}
            </figcaption>
          </figure>
        ) : (
          <div className="mt-5 flex gap-4 overflow-x-auto overscroll-x-contain pb-1">
            {property.reviews.map((review) => (
              <figure
                key={review.quote}
                className="flex min-h-[200px] w-[300px] shrink-0 flex-col gap-3 rounded-panel bg-pink p-5.5"
              >
                <blockquote
                  lang={review.lang}
                  className="text-[14.5px] leading-relaxed text-ink"
                >
                  {review.quote}
                </blockquote>
                <figcaption className="mt-auto flex items-center gap-3 border-t border-ink/12 pt-3.5 text-[12px] text-ink/75">
                  {t.guestReviewSource} · {property.title}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* shape: long-stay-block
          -- For the guest here a month or more, added 04/11/2026 on Paul's direction after the
             Chiang Mai nomad research in the consulting repo at
             as-work/2026-11-04-chiang-mai-nomad-seo/.

             Why it exists rather than a "digital nomad friendly" strip. The transactional half of
             that market is closed: page one of "monthly house rental chiang mai long term",
             checked 04/11/2026, was airbnb.com on every result across eight districts. The
             editorial half is open, and its consensus answer names Chang Khlan among the good
             central areas, which is where both bookable houses are. So this block does not
             compete for the booking query; it answers what the segment actually decides on.

             Three facts and a limit. Every one is checkable by a reader with a browser, which is
             the guardrails' own test. The internet line that belongs here is deliberately absent:
             Lotus House's profile still carries `Internet account / plan | TODO`, and "fast wifi"
             is exactly the unquantified claim the copy rules ban. It goes in when the figure does.

             There is no burning-season paragraph here, and re-adding one is a decision rather
             than an improvement. The fact is recorded, in the Lotus House property profile at
             as-operations/properties/275645_42ChangKhlan/275645-property-profile.md, as the
             disclosure burning-season-air. Three things about that record govern this block.
             Its severity is `comfort`, not `safety`, so GC1 in guest-copy-standard.md puts no
             before-payment duty on it and nothing obliges it on a page that takes no payment.
             Its approved guest wording carries its own compensation in the same breath, which
             is what GC6 asks for: the air-conditioning has a PM2.5 purifying function, so keep
             the windows shut and let it run. And its internal_action still says do not send it
             until the season window and the city entry are verified.

             What sat here did none of that. It stated the season, named a pollution ranking,
             and told the reader to come in different months, which is a negation with no
             compensation on the page with the widest audience, against a business that lets
             all year round. The honest version of this fact is the profile's own sentence, and
             it belongs on a property page beside the equipment that answers it, not here.

             Breakpoints in px, not `sm:`, for the reason the property grid below already
             documents: `sm:` is in rem and sorts after the px variants in the built CSS. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <div className="relative overflow-hidden rounded-[28px] bg-ink px-5 py-14 sm:px-10 sm:py-20">
          {/* The frame behind the panel. Three white cards cover the middle of this block, so
              the only ink a reader ever sees is a band above them and a band below, and the
              picture has to carry from those two strips alone. That is why it is a night
              frame: under this scrim the only things that survive are large silhouettes and
              light that emits its own, which here is the windows. A lit daytime room would
              reduce to grey.

              Held back from the photo manifest in `_panels/`, the way the hero frames sit in
              `_hero/`, because it is one fixed frame a page imports rather than a gallery
              photo. `alt=""` for the same reason it is decorative: it states nothing the
              heading and the three cards do not already say.

              Two frames and three states, because the panel changes shape rather than size:
              it is as wide as the viewport and as tall as its own content, so it runs 2.3 on
              a wide screen, 1.07 at 820 where the cards have gone three across but the panel
              is still squat, and 0.31 on a phone. Below 640 the cards stack and the panel is
              a tall column: the portrait crop. At 1024 and up: the wide frame. Between them,
              neither, which is the flat ink the block shipped with, and that is measured
              rather than cautious. At 820 the wide frame puts the booking line over the
              window glow at 4.2 to 1 where it needs 4.5, and the portrait crop lands the same
              glow in the same place, because the panel is too short there for the house to
              clear the line.

              The phone frame is a 9:16 crop of the same file, 464x825 from x 743 and y 300.
              The sky comes off the top for the reason it does on the hero: the vertical
              anchor does nothing once the frame is wider than the panel, so the crop is the
              only thing that can move the house up. Trimmed there, the lit windows land
              across the gap between the second and third cards and run down both 20px
              gutters, which is most of what a phone ever sees of this panel: the cards are
              opaque and take y 222 to 874 of 1074, and the only other clear ground is a 40px
              band above the first one.

              It survives being that small because of what the frame is. The windows emit
              their own light, so they read at 45% of the photo through a 20px gap, where a
              daylight frame would be a grey smear. The same scrim and the same gradient carry
              both frames: the stops are percentages, and on the taller panel they still land
              on solid ink over the heading. Measured per line off the files, worst of the
              three text rows at each end of each band, against AA's 3.0 for the heading and
              4.5 for the other two. Phone at 375: 11.6, 10.2, 11.1. The same band at its
              widest, 639: 11.4, 10.1, 7.3. Wide frame at 1440: 10.8, 9.6, 11.9.

              Two layers over the photo, not one. The ink at 55% holds the frame back far
              enough to be a ground rather than a picture, while the palms, the graded sky and
              the lit windows all still read; the gradient then returns the top third and the
              last seventh to solid, so the gold heading sits on brand ink rather than on a
              sky, and the pool reflections dissolve instead of being cut by the panel edge.

              The crop is positioned, not centred, and the numbers are measured at 1440 rather
              than guessed: the cards end at 72.6% of the panel and the booking line runs 78%
              to 86.5%, which leaves two visible strips and a 33px gap between them. At 50%
              the windows land across the booking line and are cut off at the foot, which
              reads as a row of orange smudges rather than as a house. At 50% 90% they finish
              at 78%, so the gap under the cards takes the whole band of them, the booking
              line keeps dark ground behind it, and the house itself is read through what it
              lights rather than by being shown. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 hidden max-[640px]:block">
              <Image
                src={longStayBackdropPortrait}
                alt=""
                fill
                placeholder="blur"
                sizes="100vw"
                className="object-cover"
              />
            </div>
            <div className="absolute inset-0 hidden min-[1024px]:block">
              <Image
                src={longStayBackdrop}
                alt=""
                fill
                placeholder="blur"
                sizes="(min-width: 1440px) 1400px, 100vw"
                className="object-cover object-[50%_90%]"
              />
            </div>
            <div className="absolute inset-0 bg-ink/55" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-ink)_0%,transparent_32%,transparent_86%,var(--color-ink)_100%)]" />
            {/* Only the phone needs this, and only because of what sits at the foot of the
                portrait crop. The booking line lands at 82% to 88% of the panel there, and the
                crop keeps the pool and its reflections, which are the second brightest thing
                in the frame. Without this the line measures 4.4 to 1 at 639 where it needs
                4.5. The wide frame has the same foot and does not need it, because on a wide
                panel the gradient's own 86% stop already covers the line. */}
            <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,transparent_74%,var(--color-ink)_92%)] max-[640px]:block" />
          </div>

          <div className="relative mx-auto max-w-[1040px]">
            <h2 className="mx-auto max-w-[816px] text-center font-display text-[clamp(26px,4.4vw,40px)] leading-[1.2] font-bold uppercase text-gold-on-ink">
              {t.longStayTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-[675px] text-center text-[16px] leading-[1.5] tracking-[-0.013em] text-white/75">
              {t.longStaySub}
            </p>

            <ul className="mt-10 grid gap-5 min-[640px]:grid-cols-3">
              {longStay.map((item) => (
                <li key={item.title} className="rounded-[24px] bg-bg p-6 sm:p-7.5">
                  <h3 className="font-display text-[20px] leading-[1.2] font-semibold">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-[1.5] tracking-[-0.014em] text-muted">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>

            {/* The video viewing: a month's commitment is made from abroad, unseen, and most
                renters want to see a place first (Apartments.com renter survey, 2024). */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-center">
              <p className="text-[15px] text-white/80">{t.homeVideoCallNote}</p>
              <TrackedLink
                href={videoCallHref}
                event="home_video_call_click"
                className="pill-light whitespace-nowrap"
                {...(WHATSAPP_NUMBER ? { target: "_blank", rel: "noreferrer" } : {})}
              >
                {t.homeVideoCall}
              </TrackedLink>
            </div>
          </div>
        </div>
      </section>

      {/* shape: highlight-panel
          -- Smoke season, its own band, Paul 07/11/2026, positive in tone. The fact and what the
             house does about it share one sentence (guest-copy-standard GC6), and the PM2.5
             function is stated for Lotus House only, the one house whose profile records it
             (disclosure burning-season-air, 23/10/2026). This reverses the 04/11/2026 decision to
             keep the season off the homepage, at Paul's direction. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <div className="grid items-center gap-6 rounded-[28px] bg-wash-green px-7 py-10 sm:px-12 min-[900px]:grid-cols-[auto_1fr]">
          <span aria-hidden="true" className="scale-150 justify-self-start min-[900px]:mx-3">
            <IconChip name="shield" tone="surface" />
          </span>
          <div>
            <p className="eyebrow text-deep-green">{t.homeSmokeEyebrow}</p>
            <h2 className="mt-2 font-display text-[clamp(22px,3.2vw,28px)] font-bold tracking-[-0.02em] text-ink">
              {t.homeSmokeTitle}
            </h2>
            <p className="mt-2.5 max-w-[760px] text-[15.5px] leading-relaxed text-ink/85">{t.homeSmokeBody}</p>
          </div>
        </div>
      </section>

      {/* shape: value-glyph-grid -- Why book direct. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <div className="grid gap-6.5 rounded-panel bg-surface px-8 py-7.5 sm:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
          {why.map((item) => (
            <div key={item.title}>
              <h3 className="text-[15px] font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-normal text-muted">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>


      {/* shape: fact-grid
          -- The street around the house, from the local guide: host picks with the routed
             walk from the door. G1's evidence slot, shown rather than described. */}
      {guidePicks.length > 0 ? (
        <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
          <h2 className="font-display text-2xl font-bold tracking-[-0.015em]">{t.homeGuideTitle}</h2>
          <p className="mt-1.5 max-w-[640px] text-sm leading-relaxed text-muted">{t.homeGuideSub.replace("{place}", lotusStart ? guideStartLabel(lotusStart.name) : "")}</p>
          <ul className="mt-5.5 grid gap-4 min-[640px]:grid-cols-2 min-[900px]:grid-cols-4">
            {guidePicks.map((place) => (
              <li key={place.name} className="rounded-panel border border-hairline p-5">
                <span aria-hidden="true" className="text-[22px]">{categoryIcon(place.category)}</span>
                <p className="mt-2 font-display text-[16px] font-semibold leading-snug">{place.name}</p>
                <p className="mt-1 text-[13px] text-muted">{categoryLabel(place.category, locale)}</p>
                <p className="mt-3 text-[13.5px] font-semibold text-primary">
                  {t.homeGuideWalk.replace("{n}", String(guideDist[place.name].walk))}
                </p>
              </li>
            ))}
          </ul>
          <Link
            href={href(`/${property.slug}/local-guide`)}
            className="hit mt-5 inline-block text-[14.5px] font-semibold underline underline-offset-4 hover:text-primary"
          >
            {t.guideCardLink} →
          </Link>
        </section>
      ) : null}

      {/* shape: numbered-sequence
          -- G2, the introduction to a privately owned home AgentSiam does not run, for any length of
             stay: a lawyer confirmed the nine questions in the consulting repo's
             as-work/2026-11-06-homepage-g1-g2/research.md, and Paul opened G2 to every stay
             length on 07/11/2026. The third step says
             plainly that the owner runs the stay, which is the narrative record's limit for G2,
             and nothing here promises anything about a house we do not run. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <div className="rounded-[28px] bg-surface px-6 py-12 sm:px-10 sm:py-14">
          <h2 className="font-display text-[clamp(22px,3.4vw,30px)] font-bold tracking-[-0.02em]">
            {t.homeFindTitle}
          </h2>
          <p className="mt-2 max-w-[620px] text-[15px] leading-relaxed text-muted">
            {t.homeFindSub}
          </p>
          <ol className="mt-8 grid gap-5 min-[760px]:grid-cols-3">
            {findSteps.map((step, i) => (
              <li key={step.title} className="rounded-[20px] bg-bg p-6">
                <span className="font-mono text-[13px] font-semibold text-primary">{i + 1}</span>
                <h3 className="mt-2 font-display text-[18px] font-semibold leading-tight">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.5] text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <TrackedLink
            href={href("/house-for-rent-chiang-mai#request")}
            event="home_find_click"
            className="pill-primary mt-8"
          >
            {t.areaFaqMonthLink}
          </TrackedLink>
        </div>
      </section>

      {/* shape: value-glyph-grid
          -- Where in Chiang Mai. The eight neighbourhood pages carry real content as of
             06/09/2026 and the homepage pointed at none of them: they were reachable from
             the nav and the footer and from nothing in the body of any page. The spec names
             three routes into them and this is the missing one.

             Drawn as an index rather than eight cards: a colour fade per card carried no
             information, and the names and one line each are the content. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <h2 className="font-display text-2xl font-bold tracking-[-0.015em]">
          {t.homeAreasTitle}
        </h2>
        <p className="mt-1.5 max-w-[620px] text-sm leading-relaxed text-muted">
          {t.homeAreasSub}
        </p>

        <ul className="mt-5.5 grid border-t border-hairline sm:grid-cols-2 sm:gap-x-10">
          {AREAS.map((area) => (
            <li key={area.slug} className="border-b border-hairline">
              <Link
                href={href(`/destinations/${area.slug}`)}
                className="group flex items-baseline justify-between gap-4 py-4"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="font-display text-[16px] font-bold tracking-[-0.015em] group-hover:text-primary">
                    {areaName(t, area.slug)}
                  </span>
                  <span className="text-[13.5px] leading-normal text-muted">
                    {areaVibe(t, area)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-muted group-hover:text-primary">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <Link
          href={href("/destinations")}
          className="hit mt-5 inline-block text-[14.5px] font-semibold underline underline-offset-4 hover:text-primary"
        >
          {t.homeAreasLink}
        </Link>
      </section>

      {/* shape: faq-rows
          -- The objections a guest has before paying, near the end and before the owner band,
             with FAQPage structured data for search and answer engines. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
        <h2 className="font-display text-2xl font-bold tracking-[-0.015em]">{t.homeFaqTitle}</h2>
        <Faq items={homeFaq} />
        <JsonLd data={faqSchema(homeFaq)} />
      </section>

      {/* shape: audience-fork
          -- Owner signpost. One line and one link to /how-it-works in the visitor's
             language, which is where owners are sent from every page. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pt-16">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-panel bg-ink px-8 py-8 sm:px-12">
          <div className="max-w-[620px]">
            <span className="eyebrow text-gold-on-ink">{t.forOwners}</span>
            <h2 className="mt-3 font-display text-[clamp(22px,3vw,26px)] font-bold tracking-[-0.015em] text-white">
              {t.ownerBandTitle}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-white/80">
              {t.ownerPanelBody}
            </p>
          </div>
          <Link
            href={href("/how-it-works")}
            className="pill-light whitespace-nowrap"
          >
            {t.ownerPanelLink}
          </Link>
        </div>
      </section>

      {/* shape: closing-cta
          -- Closing, renters only. The two ways to stay, at equal weight. */}
      <section className="mx-auto max-w-(--container-chrome) px-5 pb-17 pt-14">
        <div className="border-t border-hairline pt-7.5">
          <h2 className="font-display text-[19px] font-bold tracking-[-0.015em]">
            {t.closingGuest}
          </h2>
          <div className="mt-3.5 flex flex-wrap gap-3">
            <Link href={href("/properties")} className="pill-primary">
              {t.viewProperty}
            </Link>
            <Link
              href={href("/house-for-rent-chiang-mai#request")}
              className="pill-outline"
            >
              {t.areaFaqMonthLink}
            </Link>
          </div>
        </div>
      </section>

      {/* shape: closing-cta
          -- Below 900px, a fixed band with the two ways to stay, so a guest never has to
             scroll back to the hero to act. Same pattern as the property page's bar, with
             the buttons held left and pr-20 keeping the right corner clear for the floating
             WhatsApp button. Links only: the booking itself happens on the property page. */}
      <div className="h-20 min-[900px]:hidden" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-bg/97 py-3 pl-5 pr-20 backdrop-blur min-[900px]:hidden">
        <div className="flex items-center gap-2.5">
          <TrackedLink
            href={href("/properties")}
            event="home_bar_dates_click"
            className="pill-primary shrink-0 py-3 text-[14px]"
          >
            {t.homeChoiceNightsCta}
          </TrackedLink>
          <TrackedLink
            href={href("/house-for-rent-chiang-mai#request")}
            event="home_bar_find_click"
            className="pill-outline shrink-0 py-3 text-[14px]"
          >
            {t.homeChoiceFindTitle}
          </TrackedLink>
        </div>
      </div>
    </div>
  );
}
