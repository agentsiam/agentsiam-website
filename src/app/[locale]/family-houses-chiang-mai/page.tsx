import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleLink } from "@/components/article-link";
import { GuestDemandPage, type GuestDemandCopy } from "@/components/guest-demand-page";
import { getDictionary, type Dictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { pickPhoto } from "@/lib/photos";
import { searchToQuery } from "@/lib/search";
import { pageMeta, routeOgImage } from "@/lib/site";
import { alt as ogAlt } from "./opengraph-image";
import artSpace from "@/illustrations/renter-segments/renter-family-watering-can.png";
import artChildren from "@/illustrations/why-book/why-direct-brass-key.png";
import artSchool from "@/illustrations/why-book/why-two-ways-signpost.png";
import artPrice from "@/illustrations/house-for-rent/monthly-rate.png";

/**
 * Houses for families: relocating, trying the city, or here for a school term. The Family
 * segment of narrative-system.md section 4, on its own page because its needs are not the
 * remote worker's (Paul, 30/12/2026).
 *
 * The same limits as /house-for-rent-chiang-mai: nothing here says a home we do not run is
 * checked, and the owner's fee stays off the page. Stairs and pools are asked about, never
 * vouched for.
 */

const PATH = "/family-houses-chiang-mai";

function pageCopy(t: Dictionary): GuestDemandCopy {
  return {
    crumb: t.famCrumb,
    eyebrow: t.famEyebrow,
    h1: t.famH1,
    intro: t.famIntro,
    answers: [
      { q: t.famAns1Q, a: t.famAns1A, art: artSchool },
      { q: t.famAns2Q, a: t.famAns2A, art: artSpace },
      { q: t.famAns3Q, a: t.famAns3A, art: artChildren },
      { q: t.famAns4Q, a: t.famAns4A, art: artPrice },
    ],
    howTitle: t.hfrHowTitle,
    how: [t.famHow1, t.hfrHow2, t.hfrHow3, t.hfrHow4],
    haveBody: t.famHaveBody,
    haveLink: t.famHaveLink,
    havePath: "/properties" + searchToQuery({ bedrooms: 3 }),
    formTitle: t.hfrFormTitle,
    formBody: t.srFormIntro,
    faqTitle: t.famFaqTitle,
    faq: [
      { q: t.famFaq1Q, a: t.famFaq1A },
      { q: t.famFaq2Q, a: t.famFaq2A },
      { q: t.famFaq3Q, a: t.famFaq3A },
      { q: t.famFaq4Q, a: t.famFaq4A },
      { q: t.famFaq5Q, a: t.famFaq5A },
    ],
  };
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.famMetaTitle,
    description: t.famMetaDesc,
    path: PATH,
    locale,
    image: routeOgImage(locale, PATH, ogAlt),
  });
}

export default async function FamilyHousesPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <GuestDemandPage
      locale={locale}
      path={PATH}
      copy={pageCopy(t)}
      heroPhoto={pickPhoto("heroes", "family-school-bag")}
      wide
      linkAreas={["hang-dong", "mae-rim", "wat-ket", "san-sai", "pa-daet"]}
    >
      <ArticleLink
        outlet="journal"
        slug="chiang-mai-international-schools-by-area"
        locale={locale}
      />
    </GuestDemandPage>
  );
}
