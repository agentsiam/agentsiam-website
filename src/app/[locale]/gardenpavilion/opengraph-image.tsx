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
import { GARDEN_PAVILION } from "@/lib/property";

/**
 * The house's own share card, through the shared photo-card renderer. Language-neutral on
 * purpose: every word on it is a proper noun in Latin script, so one card serves all three
 * locales and Satori never has to render a Thai or Chinese glyph.
 *
 * The photographs are the owner's, from src/photos/gardenpavilion/.
 */

export const alt = `${GARDEN_PAVILION.title}, a one-bedroom wooden house with a shared pool in Don Kaeo, Mae Rim, Chiang Mai`;
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });

  const photo = await heroDataUri(GARDEN_PAVILION.photoSet, []);
  const area = AREAS.find((item) => item.slug === GARDEN_PAVILION.areaSlug);

  return photoCard({
    photo,
    eyebrow: [area?.name, "Chiang Mai"].filter(Boolean).join(" · "),
    title: GARDEN_PAVILION.title,
    facts: propertyFacts(GARDEN_PAVILION, { privatePool: false }),
    cta: propertyCta(),
  });
}
