import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { averageRating } from "@/lib/guest-reviews/published";
import type { GuestReview } from "@/lib/guest-reviews/types";

const INTL: Record<Locale, string> = { en: "en-GB", th: "th-TH", zh: "zh-Hans" };

/**
 * Reviews from guests who booked with us, as they wrote them: the full text, the rating they
 * gave, the name and country they chose, and the month they wrote it. Nothing is cut short
 * and nothing is reworded; a review in another language than the page stays in its own,
 * marked with `lang` so it is read and spoken correctly.
 *
 * Renders nothing when there are none, rather than an empty heading.
 */
export function GuestReviewList({
  reviews,
  t,
  locale,
}: {
  reviews: GuestReview[];
  t: Dictionary;
  locale: Locale;
}) {
  const average = averageRating(reviews);
  if (!average) return null;
  const month = new Intl.DateTimeFormat(INTL[locale], { month: "long", year: "numeric" });
  const summary = (reviews.length === 1 ? t.reviewsDirectSummaryOne : t.reviewsDirectSummary)
    .replace("{r}", average)
    .replace("{n}", String(reviews.length));

  return (
    <div className="mt-6">
      <h3 className="text-[15px] font-semibold">{t.reviewsDirectTitle}</h3>
      <p className="mt-1 text-[14px] text-muted">
        <span aria-hidden="true" className="text-deep-gold">★</span> {summary}
      </p>
      <div className="mt-4 flex flex-col gap-4">
        {reviews.map((review) => (
          <figure
            key={review.id}
            className="rounded-[28px] bg-[linear-gradient(180deg,#fef76a_0%,#fbf7c9_42%,#f7f9fa_100%)] px-7 py-6"
          >
            <p className="text-[15px] leading-none" aria-label={t.reviewStarAria.replace("{n}", String(review.rating))}>
              <span aria-hidden="true" className="text-text">{"★".repeat(review.rating)}</span>
              <span aria-hidden="true" className="text-text/25">{"★".repeat(5 - review.rating)}</span>
            </p>
            <blockquote lang={review.lang} className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-text">
              {review.text}
            </blockquote>
            <figcaption className="mt-3 text-xs text-muted">
              {[review.name, review.country, month.format(new Date(`${review.submittedOn}T00:00:00Z`))]
                .filter(Boolean)
                .join(" · ")}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
