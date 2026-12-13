import { isLocale } from "@/i18n";
import { articleCard, articleCardParams } from "@/lib/og-article-card";
import { CARD_SIZE, CARD_TYPE } from "@/lib/og-photo-card";

/** The article's own share card. Why it exists: src/lib/og-article-card.ts. */

const OUTLET = "host-newsletter" as const;

// Generic rather than per-article: alt is a static export with no access to params.
export const alt = "An article from the Chiang Mai Host Newsletter";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return articleCardParams(OUTLET);
}

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });
  return articleCard(OUTLET, slug);
}
