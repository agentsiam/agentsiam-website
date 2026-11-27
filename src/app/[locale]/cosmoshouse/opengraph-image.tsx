import { isLocale } from "@/i18n";
import { heroDataUri } from "@/lib/og-hero";
import {
  CARD_SIZE,
  CARD_TYPE,
  cardStaticParams,
  photoCard,
  propertyCta,
  propertyFacts,
} from "@/lib/og-photo-card";
import { AREAS } from "@/lib/areas";
import { COSMOS_HOUSE } from "@/lib/property";

/**
 * The share card for the property page, rather than the site-wide one.
 *
 * The site-wide card at src/app/opengraph-image.tsx is an owner pitch: "know if it's worth
 * it before you commit to it", feasibility and permission and management. Correct for the
 * homepage and for /how-it-works, and wrong on a listing -- pasting the property into a
 * guest group in LINE or Facebook showed a townhouse title above a feasibility-study
 * offer. Pasted links in groups are the lead-gen channel, so that mismatch is a conversion
 * problem rather than a cosmetic one.
 *
 * Airbnb and Booking both put the property photo on the card. We have 49 photos of this
 * house and the site-wide card used none of them, so this one leads with the hero.
 *
 * Deliberately language-neutral. Every word on it is a proper noun in Latin script -- the
 * house, the area, the city -- so the same card serves all three locales and no Thai or
 * Chinese glyph has to render. That matters because Satori needs the raw bytes of every
 * face it draws with. The Latin and Thai faces are files in src/fonts now, but the Chinese
 * face is there only as Google's 101 unicode-range slices, and no one of them is a face
 * Satori could be handed. The base card avoided that for the same reason.
 * Missing glyphs render as boxes, and a card full of boxes is worse than an English one.
 */


export const alt = `${COSMOS_HOUSE.title}, a private townhouse in Chiang Mai`;
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return cardStaticParams();
}

/**
 * The hero, as a data URI.
 *
 * Satori cannot resolve a Next static import or a relative path, so the bytes have to be
 * inlined. Read from src/photos rather than a hardcoded filename so that re-rating the
 * gallery moves this card with it -- heroPhoto() returns whatever the manifest currently
 * leads with.
 */
/**
 * Which frame the card leads with, in order of preference, falling back to whatever the
 * manifest currently rates first. Change the fragment, not the layout, to change the card.
 *
 * Today the list is empty, so the card uses the gallery hero. That is the terrace at
 * sunset, which is the strongest image in the set and also the one open question: it shows
 * a man in the tub and a beer on the table. Fine as the ninth photo in a gallery someone
 * chose to open; a different proposition as the auto-preview that appears unbidden in a
 * LINE group. Paul's call, and it is one line here.
 */
const CARD_PHOTO_PREFERENCE: string[] = [];

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });

  const photo = await heroDataUri(COSMOS_HOUSE.photoSet, CARD_PHOTO_PREFERENCE);
  const area = AREAS.find((item) => item.slug === COSMOS_HOUSE.areaSlug);
  const place = [area?.name, "Chiang Mai"].filter(Boolean).join(" · ");

  return photoCard({
    photo,
    eyebrow: place,
    title: COSMOS_HOUSE.title,
    facts: propertyFacts(COSMOS_HOUSE),
    cta: propertyCta(),
  });
}
