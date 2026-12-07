import Image from "next/image";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import {
  nightlyPriceLabel,
  propertyDetails,
  stayNote,
  propertyArea,
  propertyCoverPhoto,
  ratingLabel,
  unitKey,
  type Property,
} from "@/lib/property";
import { distanceToCentre } from "@/lib/search";
import { oldCityDistanceLabel } from "@/lib/areas";

/**
 * One property, as a card. The single tile design in the system.
 *
 * The handoff insists the featured row and the results list use the same component, so
 * there is one card to design and one card to change. This is it -- the homepage, the
 * results page and the area pages all render this.
 *
 * The badge shows **distance to the centre in kilometres**, not a photo count. That is the
 * handoff's call and a good one: a guest scanning a list wants to know roughly where a
 * place is, and "12 photos" answers a question nobody asked.
 *
 * Prices are "from THB x per night" on every tile, a house let by the month included, or
 * "Price on request" where there is no figure (Nils, 07/12/2026). The real number for real
 * dates comes from Beds24 on the property page, and a tile is not a quote. The minimum stay
 * sits under it where the profile gives one.
 */

/**
 * Intl locale for each of our three. Copied from the booking panel rather than imported:
 * that module is a client component with a Stripe dependency, and a server-rendered tile
 * has no business pulling it in for a number format.
 *
 * Thai is pinned to the Gregorian calendar there for date reasons; it is kept identical
 * here so the two never disagree about what "th" means.
 */
const INTL_LOCALE: Record<Locale, string> = {
  en: "en-GB",
  th: "th-TH-u-ca-gregory",
  zh: "zh-Hans",
};

export function PropertyTile({
  property,
  t,
  href,
  /** Horizontal on the homepage's single featured tile, stacked in a results grid. */
  layout = "stacked",
  /**
   * The tile's heading element.
   *
   * h3 is right where the tile sits under an h2 section heading, which is every call site
   * except the results page -- there the page's h1 is the result count and the tiles follow
   * it directly, so an h3 skips a level. The default stays h3 so no existing call site
   * changes behaviour by having this added.
   */
  headingLevel = 3,
  /** Decides the thousands separator on the price. Defaults to English. */
  locale = DEFAULT_LOCALE,
  priority = false,
}: {
  property: Property;
  t: Dictionary;
  href: string;
  layout?: "stacked" | "wide";
  headingLevel?: 2 | 3 | 4;
  locale?: Locale;
  /**
   * The first tile in a results grid only. On /properties the tile photo is the page's
   * largest paint candidate and was loading lazily, so the LCP Chrome recorded was the
   * blur placeholder rather than the photograph. Never pass it to more than one tile: a
   * grid of eager images is worse than a grid of lazy ones.
   */
  priority?: boolean;
}) {
  const area = propertyArea(property);
  const photo = propertyCoverPhoto(property);
  const km = distanceToCentre(property);

  const wide = layout === "wide";
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const price = nightlyPriceLabel(
    t,
    property,
    new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 }),
  );

  return (
    <Link
      href={href}
      // The hook the results map binds hover and click behaviour to. The list stays
      // server-rendered HTML; see src/components/results-map.tsx for why.
      data-map-key={unitKey(property)}
      // Stacked, the text block fills the rest of the card so the price area sits on the same
      // line in every card of a row, however many lines come above it.
      className={`group grid gap-5 rounded-panel border border-hairline p-4 transition-shadow hover:border-ink ${
        wide ? "content-start sm:grid-cols-[minmax(0,320px)_1fr] sm:items-center" : "grid-rows-[auto_1fr]"
      }`}
    >
      <div className="relative">
        {photo ? (
          <div className="a-corner aspect-4/3 !min-h-0 !rounded-box">
            {/* Design system v1: the A from the wordmark bitten from the corner, on yellow. */}
            <div className="img">
              <Image
                src={photo.src}
                alt={photo.alt || property.title}
                lang="en"
                placeholder="blur"
                priority={priority}
                fill
                sizes={wide ? "(min-width: 640px) 320px, 100vw" : "(min-width: 900px) 380px, 100vw"}
                className="object-cover"
              />
            </div>
          </div>
        ) : (
          /* aria-hidden: the fill is doing graphic work and the real heading sits below
             it. Without this a screen reader reads the property name twice. */
          <div
            aria-hidden="true"
            className={`flex aspect-4/3 flex-col justify-end rounded-box ${property.fill} p-5`}
          >
            <span
              className={`font-headline text-xl font-extrabold tracking-[-0.03em] ${property.onFill}`}
            >
              {property.title}
            </span>
            <span className={`text-[13px] ${property.onFill} opacity-80`}>{area?.name}</span>
          </div>
        )}

        <span className="absolute left-2.5 top-2.5 rounded-full bg-bg/95 px-2.5 py-1 text-[11px] font-semibold">
          {oldCityDistanceLabel(km, t)}
        </span>
      </div>

      <div className={`flex flex-col ${wide ? "px-1 pb-3 sm:pb-0 sm:pr-5" : "px-1 pb-1"}`}>
        <Heading className="font-display text-lg font-bold tracking-[-0.015em]">
          {property.title}
        </Heading>
        <span className="eyebrow mt-1 block">{area?.name}</span>

        {/* One quiet line, as Lodgify's cards carry it: what the house is and what it holds.
            A count the profile does not give is left out rather than guessed. */}
        <p className="mt-3 text-[13.5px] text-muted">{propertyDetails(t, property).join(" · ")}</p>

        {property.rating ? (
          <p
            className="mt-2 text-[13.5px]"
            aria-label={t.ratingAria
              .replace("{r}", ratingLabel(property.rating))
              .replace("{source}", property.rating.source)}
          >
            <span aria-hidden="true" className="text-deep-gold">★</span>{" "}
            <span aria-hidden="true">
              <span className="font-semibold">{ratingLabel(property.rating)}</span>{" "}
              <span className="text-muted">
                {t.ratingOn.replace("{r}", "").replace("{source}", property.rating.source).trim()}
              </span>
            </span>
          </p>
        ) : null}

        {/* The price area: the card's anchor, at its foot. The figure is the one large thing
            in it; the night and the minimum stay qualify it in one small line underneath.
            "Price on request" takes the same place, so a card without a figure still reads
            as complete. */}
        {/* Takes up the slack, so the price area sits at the foot, and keeps a gap above it. */}
        <div aria-hidden="true" className="min-h-3.5 flex-1" />
        <div className="flex items-end justify-between gap-3 border-t border-hairline pt-3">
          <div className="min-w-0">
            {price !== null ? (
              <p className="text-[13px] text-muted">
                {price.from}{" "}
                {/* Plex Mono at 500, the design system's face for prices and other data. */}
                <span className="font-mono text-[19px] font-medium text-text">
                  {price.amount}
                </span>
              </p>
            ) : (
              <p className="font-display text-[16px] font-bold tracking-[-0.015em]">
                {t.priceOnRequest}
              </p>
            )}
            {stayNote(t, property) ? (
              <p className="mt-0.5 text-[13px] text-muted">{stayNote(t, property)}</p>
            ) : null}
          </div>
          {/* K. Mike's villas carry a from-price and have no Beds24 room behind them, and a
              rate with nothing qualifying it reads as bookable. */}
          {property.beds24 === null ? (
            <span className="shrink-0 rounded-full border border-hairline px-2.5 py-1 text-[11.5px] font-semibold text-muted">
              {t.enquiryTag}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
