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
import { SILVER_OAK_VILLA } from "@/lib/property";

/**
 * The villa's own share card, through the shared photo-card renderer rather than a copy of
 * the Mae Rim House card. Language-neutral on purpose: every word on it is a proper noun in
 * Latin script, so one card serves all three locales and Satori never has to render a Thai
 * or Chinese glyph.
 *
 * With no photographs in src/photos/silveroakvilla/ yet, the renderer falls back to the brand
 * panel. Dropping the files in and rerunning `npm run photos` fills it.
 */

export const alt = `${SILVER_OAK_VILLA.title}, a three-bedroom private pool villa in Chang Khian, Chiang Mai`;
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });

  const photo = await heroDataUri(SILVER_OAK_VILLA.photoSet, []);
  const area = AREAS.find((item) => item.slug === SILVER_OAK_VILLA.areaSlug);

  return photoCard({
    photo,
    eyebrow: [area?.name, "Chiang Mai"].filter(Boolean).join(" · "),
    title: SILVER_OAK_VILLA.title,
    facts: propertyFacts(SILVER_OAK_VILLA),
    cta: propertyCta(),
  });
}
