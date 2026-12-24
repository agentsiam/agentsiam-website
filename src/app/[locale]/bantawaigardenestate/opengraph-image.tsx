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
import { BAN_TAWAI_GARDEN_ESTATE } from "@/lib/property";

/**
 * The estate's own share card, through the shared photo-card renderer rather than a copy of
 * another house's card. Language-neutral on purpose: every word on it is a proper noun in
 * Latin script, so one card serves all three locales and Satori never has to render a Thai
 * or Chinese glyph.
 *
 * The photographs are the owner's, from src/photos/bantawaigardenestate/.
 */

export const alt = `${BAN_TAWAI_GARDEN_ESTATE.title}, a seven-bedroom estate of four villas in Hang Dong, Chiang Mai`;
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });

  const photo = await heroDataUri(BAN_TAWAI_GARDEN_ESTATE.photoSet, []);
  const area = AREAS.find((item) => item.slug === BAN_TAWAI_GARDEN_ESTATE.areaSlug);

  return photoCard({
    photo,
    eyebrow: [area?.name, "Chiang Mai"].filter(Boolean).join(" · "),
    title: BAN_TAWAI_GARDEN_ESTATE.title,
    facts: propertyFacts(BAN_TAWAI_GARDEN_ESTATE),
    cta: propertyCta(),
  });
}
