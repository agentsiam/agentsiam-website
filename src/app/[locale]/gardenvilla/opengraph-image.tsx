import { isLocale } from "@/i18n";
import { AREAS } from "@/lib/areas";
import { heroDataUri } from "@/lib/og-hero";
import {
  CARD_SIZE,
  CARD_TYPE,
  cardStaticParams,
  photoCard,
  propertyCta,
  propertyFacts,
} from "@/lib/og-photo-card";
import { GARDEN_VILLA } from "@/lib/property";

/**
 * The villa's own share card, through the shared photo-card renderer rather than a copy of
 * the Mae Rim House card. Language-neutral on purpose: every word on it is a proper noun in
 * Latin script, so one card serves all three locales and Satori never has to render a Thai
 * or Chinese glyph.
 *
 * With no photographs in src/photos/gardenvilla/ yet, the renderer falls back to the brand
 * panel. Dropping the files in and rerunning `npm run photos` fills it.
 */

export const alt = `${GARDEN_VILLA.title}, a four-bedroom private pool villa with its own garden in Pa Daet, Chiang Mai`;
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });

  const photo = await heroDataUri(GARDEN_VILLA.photoSet, []);
  const area = AREAS.find((item) => item.slug === GARDEN_VILLA.areaSlug);

  return photoCard({
    photo,
    eyebrow: [area?.name, "Chiang Mai"].filter(Boolean).join(" · "),
    title: GARDEN_VILLA.title,
    facts: propertyFacts(GARDEN_VILLA),
    cta: propertyCta(),
  });
}
