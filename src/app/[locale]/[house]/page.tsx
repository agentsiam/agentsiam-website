import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EnquiryPropertyPage } from "@/components/enquiry-property-page";
import { isLocale } from "@/i18n/config";
import { HOUSE_PAGES } from "@/lib/house-pages.generated";
import { listedHouse } from "@/lib/property";
import { pageMeta, routeOgImage } from "@/lib/site";
import { cardAlt, houseParams } from "./houses";

/**
 * The page of every house AgentSiam lists and does not manage, at /<address>. A house is here when
 * the CRM shows it (src/lib/admin/house-page.ts), so none has a file of its own. Any other address
 * that no page answers to is a 404, as [...rest] gives.
 */

type Params = { params: Promise<{ locale: string; house: string }> };

export function generateStaticParams() {
  return houseParams();
}

async function read(params: Params["params"]) {
  const { locale, house } = await params;
  const property = listedHouse(house);
  if (!isLocale(locale) || !property) notFound();
  return { locale, property, page: HOUSE_PAGES[property.slug] };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, property, page } = await read(params);
  const path = `/${property.slug}`;
  return pageMeta({
    title: page.words[locale].title,
    description: page.words[locale].summary,
    path,
    locale,
    image: routeOgImage(locale, path, cardAlt(property)),
  });
}

export default async function HousePage({ params }: Params) {
  const { locale, property, page } = await read(params);
  return <EnquiryPropertyPage locale={locale} property={property} page={page} />;
}
