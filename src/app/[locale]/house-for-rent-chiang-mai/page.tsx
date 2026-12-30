import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GuestDemandPage, type GuestDemandCopy } from "@/components/guest-demand-page";
import { getDictionary, type Dictionary } from "@/i18n";
import { isLocale, localePath } from "@/i18n/config";
import { pickPhoto } from "@/lib/photos";
import { pageMeta, routeOgImage } from "@/lib/site";
import { alt as ogAlt } from "./opengraph-image";
import artMonthlyRate from "@/illustrations/house-for-rent/monthly-rate.png";
import artWhatsIncluded from "@/illustrations/house-for-rent/whats-included.png";
import artDeposit from "@/illustrations/house-for-rent/deposit.png";
import artWifi from "@/illustrations/house-for-rent/wifi.png";

/**
 * Monthly house rental in Chiang Mai, written to the remote worker (Paul, 30/12/2026). Families
 * have their own page, /family-houses-chiang-mai, on the same component.
 *
 * Target query: "house for rent chiang mai" (Search Console, www property, 31/07 to
 * 30/10/2026: 31 variants, 101 impressions, average position 7.6, 0 clicks).
 *
 * Block order: hero (the search's own question, one button to the form) -> the four
 * answers every long-stay guest asks, as cards -> the numbered steps after a request ->
 * the request form -> the FAQ that carries the FAQPage markup -> the neighbourhoods ->
 * the houses we run ourselves. Lotus House is a link, not a tile: the page answers the
 * search, it is not a listing.
 *
 * Built from the same named shapes as the rest of the site rather than as a prose
 * document, which is what it was. The hero carries a generated frame serving `reframe`:
 * the misread is that there is nothing to find, when what a renter can see is the
 * agent-listed slice, so the frame is the owner herself opening her own door. Two earlier
 * frames were pulled, one shot from the pavement at a closed gate, which served `fit` and
 * belongs to the area grid, and one shot from inside the boundary at an open gate, which
 * argued the right thing without a person in it.
 *
 * This frame departs from the imagery method on two points, both on Paul's direction,
 * 15/11/2026, against references he supplied: a performed expression, and a visitor in
 * frame. The method's acceptance checks forbid the first and the four standing limits
 * forbid depicting a guest. Her gaze stays off the lens, on the person arriving, so the
 * no-eye-contact half of the rule still holds, and the visitor is a shoulder and the back
 * of a head far out of focus rather than anyone identifiable. See decision 96.
 *
 * The ground stays underneath the image as what shows if the file fails to load.
 *
 * English, Thai and Chinese. The copy lives in the dictionaries under the `hfr` keys; Thai
 * addresses the guest as คุณ. The area names in the form stay English on every locale,
 * because that value is what reaches the mailbox.
 *
 * The approach for homes we do not list (finding service, owners only) is Ariya's,
 * 01/11/2026. Nothing here says such a home is checked: AgentSiam promises nothing about a
 * home it does not run (narrative-system.md, G2). The owner's fee stays off the page.
 */

const PATH = "/house-for-rent-chiang-mai";

function pageCopy(t: Dictionary): GuestDemandCopy {
  return {
    crumb: t.hfrCrumb,
    eyebrow: t.hfrEyebrow,
    h1: t.hfrH1,
    intro: t.hfrIntro,
    answers: [
      { q: t.hfrAns1Q, a: t.hfrAns1A, art: artMonthlyRate },
      { q: t.hfrAns2Q, a: t.hfrAns2A, art: artWhatsIncluded },
      { q: t.hfrAns3Q, a: t.hfrAns3A, art: artDeposit },
      { q: t.hfrAns4Q, a: t.hfrAns4A, art: artWifi },
    ],
    howTitle: t.hfrHowTitle,
    how: [t.hfrHow1, t.hfrHow2, t.hfrHow3, t.hfrHow4],
    haveBody: t.hfrHaveBody,
    haveLink: t.hfrHaveLink,
    formTitle: t.hfrFormTitle,
    formBody: t.srFormIntro,
    faqTitle: t.hfrFaqTitle,
    faq: [
      { q: t.hfrFaq1Q, a: t.hfrFaq1A },
      { q: t.hfrFaq2Q, a: t.hfrFaq2A },
      { q: t.hfrFaq3Q, a: t.hfrFaq3A },
      { q: t.hfrFaq4Q, a: t.hfrFaq4A },
      { q: t.hfrFaq5Q, a: t.hfrFaq5A },
      { q: t.hfrFaq6Q, a: t.hfrFaq6A },
    ],
  };
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.hfrMetaTitle,
    description: t.hfrMetaDesc,
    path: PATH,
    locale,
    image: routeOgImage(locale, PATH, ogAlt),
  });
}

export default async function HouseForRentPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <GuestDemandPage
      locale={locale}
      path={PATH}
      copy={pageCopy(t)}
      heroPhoto={pickPhoto("heroes", "laptop-garden-window")}
    >
      <Link
        href={localePath(locale, "/family-houses-chiang-mai")}
        className="hit mt-5 inline-block text-[15px] font-semibold text-text underline underline-offset-4 hover:text-primary"
      >
        {t.famH1}
      </Link>
    </GuestDemandPage>
  );
}
