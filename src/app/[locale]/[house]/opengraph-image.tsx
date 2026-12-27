import { AREAS } from "@/lib/areas";
import { heroDataUri } from "@/lib/og-hero";
import { CARD_SIZE, CARD_TYPE, photoCard, propertyCta, propertyFacts } from "@/lib/og-photo-card";
import { listedHouse } from "@/lib/property";
import { houseParams } from "./houses";

/**
 * A listed house's own share card, through the shared renderer. Language-neutral on purpose: every
 * word on it is in Latin script, so one card serves all three locales and Satori never has to
 * render a Thai or Chinese glyph. A house with no photo gets the brand panel.
 */

export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return houseParams();
}

export default async function Image({ params }: { params: Promise<{ locale: string; house: string }> }) {
  const property = listedHouse((await params).house);
  if (!property) return new Response("Not found", { status: 404 });
  const area = AREAS.find((item) => item.slug === property.areaSlug);
  return photoCard({
    photo: await heroDataUri(property.photoSet, []),
    eyebrow: [area?.name, "Chiang Mai"].filter(Boolean).join(" · "),
    title: property.title,
    // Only a pool of the house's own is named: the card's word for it is "Private pool".
    facts: propertyFacts(property, { privatePool: property.privatePool }),
    cta: propertyCta(),
  });
}
