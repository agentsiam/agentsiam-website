import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocalGuide } from "@/components/local-guide";
import { getDictionary } from "@/i18n";
import { isLocale, LOCALES } from "@/i18n/config";
import { GUIDE_PLACES } from "@/lib/guide.generated";
import { listedHouse } from "@/lib/property";
import { pageMeta, routeOgImage } from "@/lib/site";
import { alt as ogAlt } from "./opengraph-image";

/**
 * The Cosmos House local guide: the same places as Lotus House's, with walking and driving
 * times routed from this house. Not bookable yet, so the "book direct" prompts are off.
 */

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cosmoshouse/local-guide">): Promise<Metadata> {
  const { locale } = await params;
  const house = listedHouse("cosmoshouse");
  if (!isLocale(locale) || !house) notFound();
  const t = getDictionary(locale);

  return pageMeta({
    title: t.metaGuideTitle.replace("{property}", house.title),
    description: t.metaGuideDesc
      .replace("{n}", String(GUIDE_PLACES.length))
      .replace("{property}", house.title),
    path: "/cosmoshouse/local-guide",
    locale,
    image: routeOgImage(locale, "/cosmoshouse/local-guide", ogAlt),
  });
}

export default async function CosmosLocalGuidePage({
  params,
  searchParams,
}: PageProps<"/[locale]/cosmoshouse/local-guide">) {
  const { locale } = await params;
  const house = listedHouse("cosmoshouse");
  if (!isLocale(locale) || !house) notFound();
  return (
    <LocalGuide
      locale={locale}
      query={await searchParams}
      property={house}
      bookable={false}
    />
  );
}
