import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewForm } from "@/components/review-form";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readReviewToken } from "@/lib/guest-reviews/link";
import { REVIEW_COUNTRY_MAX, REVIEW_NAME_MAX, REVIEW_TEXT_MAX, REVIEW_TEXT_MIN } from "@/lib/guest-reviews/types";
import { PROPERTIES } from "@/lib/property";
import { CONTACT_EMAIL } from "@/lib/site";

/**
 * Where a guest writes a review, reached only by the signed link we send after a stay.
 *
 * Never indexed and never in the sitemap: a page per booking is not a page for search, and
 * the token in the URL is the guest's, not the public's. Rendered on request, because every
 * token is different and none can be known at build time.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/review/[token]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return {
    title: t.reviewMetaTitle,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function ReviewPage({ params }: PageProps<"/[locale]/review/[token]">) {
  const { locale, token } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const issued = readReviewToken(decodeURIComponent(token));
  const property = issued ? PROPERTIES.find((item) => item.slug === issued.property) : undefined;

  if (!issued || !property) {
    return (
      <section className="mx-auto max-w-[640px] px-5 pb-20 pt-14">
        <h1 className="font-headline text-[clamp(26px,4.4vw,36px)] font-extrabold leading-[1.15] tracking-[-0.02em]">
          {t.reviewBadLinkTitle}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-body">{t.reviewErrorLink}</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="hit mt-3 inline-block font-semibold underline underline-offset-4 hover:text-primary"
        >
          {CONTACT_EMAIL}
        </a>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[640px] px-5 pb-20 pt-14">
      <h1 className="font-headline text-[clamp(26px,4.4vw,36px)] font-extrabold leading-[1.15] tracking-[-0.02em]">
        {t.reviewTitle.replace("{name}", property.title)}
      </h1>
      <p className="mt-4 text-[15px] leading-relaxed text-body">{t.reviewIntro}</p>
      <ReviewForm
        token={decodeURIComponent(token)}
        locale={locale}
        limits={{ textMin: REVIEW_TEXT_MIN, textMax: REVIEW_TEXT_MAX, nameMax: REVIEW_NAME_MAX, countryMax: REVIEW_COUNTRY_MAX }}
        labels={{
          rating: t.reviewRatingLabel,
          star: t.reviewStarAria,
          text: t.reviewTextLabel,
          textHint: t.reviewTextHint.replace("{min}", String(REVIEW_TEXT_MIN)),
          name: t.reviewNameLabel,
          nameHint: t.reviewNameHint,
          country: t.reviewCountryLabel,
          consent: t.reviewConsent,
          submit: t.reviewSubmit,
          sending: t.reviewSending,
          thanks: t.reviewThanks,
          errorInvalid: t.reviewErrorInvalid.replace("{min}", String(REVIEW_TEXT_MIN)),
          errorLink: t.reviewErrorLink,
          errorDecided: t.reviewErrorDecided,
          errorDeclined: t.reviewErrorDeclined,
          errorGeneric: t.reviewErrorGeneric,
          textRemaining: t.reviewTextRemaining,
          pickRating: t.reviewPickRating,
          needName: t.reviewNeedName,
          needConsent: t.reviewNeedConsent,
        }}
      />
    </section>
  );
}
