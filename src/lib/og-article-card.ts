import { LOCALES } from "@/i18n/config";
import {
  articleBody,
  articleBySlug,
  articlesForOutlet,
  OUTLETS,
  outletCopy,
  type OutletSlug,
} from "@/lib/editorial";
import { heroDataUri } from "@/lib/og-hero";
import { photoCard } from "@/lib/og-photo-card";

/**
 * The share card for one article in the journal or the host newsletter.
 *
 * Before this existed, an article page fell back to src/app/opengraph-image.tsx, the
 * site-wide owner pitch, so a journal piece shared to Facebook showed "know if it's worth it
 * before you commit to it" under a guest headline. Same fault, same fix, as the property and
 * local-guide cards: the article's own photo, the outlet as eyebrow, the article title.
 *
 * English on every locale, for the reason og-photo-card.tsx gives: Satori needs raw font
 * bytes and the Chinese face exists only as unicode-range slices. Every article carries an
 * English body, so the English title is always there to use.
 *
 * An article with no `image` gets the flat brand panel rather than an unrelated photo.
 */

export function articleCardParams(outlet: OutletSlug) {
  return LOCALES.flatMap((locale) =>
    articlesForOutlet(outlet).map((article) => ({ locale, slug: article.slug })),
  );
}

export async function articleCard(outlet: OutletSlug, slug: string): Promise<Response> {
  const article = articleBySlug(outlet, slug);
  if (!article) return new Response("Not found", { status: 404 });
  const photo = article.image
    ? await heroDataUri(article.image.set, [article.image.file])
    : undefined;
  return photoCard({
    photo,
    eyebrow: outletCopy(OUTLETS[outlet], "en").name,
    title: articleBody(article, "en").title,
  });
}
