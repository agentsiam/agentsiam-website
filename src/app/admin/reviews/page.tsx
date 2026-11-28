import { ReviewDecision } from "@/components/admin/review-decision";
import { getDictionary } from "@/i18n";
import { LOCALES, localePath, type Locale } from "@/i18n/config";
import { requireSession } from "@/lib/admin/guard";
import { ADMIN_REVIEWS } from "@/lib/admin/routes";
import { GUEST_REVIEWS_FILE, readGuestReviews, storeProblem } from "@/lib/admin/store";
import { REVIEW_SIGNING_READY, reviewToken } from "@/lib/guest-reviews/link";
import { DECLINE_REASONS, type GuestReview } from "@/lib/guest-reviews/types";
import { PROPERTIES } from "@/lib/property";
import { SITE_URL } from "@/lib/site";

/**
 * Guest reviews: make a review link for a direct booking, and decide what has come in.
 *
 * The link is made here and sent by a person, by email or in the booking's messages, never
 * automatically. Direct bookings only: a guest who booked on Airbnb or Booking.com reviews
 * there, and asking them to review us somewhere else uses the channel's guest contact for a
 * purpose the channel does not allow.
 */

export const dynamic = "force-dynamic";

const LANGUAGE: Record<Locale, string> = { en: "English", th: "Thai", zh: "Chinese" };

export default async function ReviewsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; booking?: string }>;
}) {
  await requireSession(ADMIN_REVIEWS);
  const { property = "", booking = "" } = await searchParams;

  const problem = storeProblem();
  let reviews: GuestReview[] = [];
  let readError: string | null = null;
  if (!problem) {
    try {
      reviews = (await readGuestReviews()).reviews;
    } catch (error) {
      readError = error instanceof Error ? error.message : `Could not read ${GUEST_REVIEWS_FILE}.`;
    }
  }

  const bookable = PROPERTIES.filter((item) => item.beds24);
  const chosen = bookable.find((item) => item.slug === property);
  const bookingOk = /^\d{4,12}$/.test(booking);
  let links: { locale: Locale; url: string; message: string }[] = [];
  if (chosen && bookingOk && REVIEW_SIGNING_READY) {
    const token = reviewToken(chosen.slug, booking);
    links = LOCALES.map((locale) => {
      const url = `${SITE_URL}${localePath(locale, `/review/${token}`)}`;
      const t = getDictionary(locale);
      return {
        locale,
        url,
        message: t.reviewRequestMessage.replace("{name}", chosen.title).replace("{link}", url),
      };
    });
  }

  const order: Record<string, number> = { pending: 0, published: 1, declined: 2 };
  const sorted = [...reviews].sort(
    (a, b) => order[a.status] - order[b.status] || (a.submittedOn < b.submittedOn ? 1 : -1),
  );

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        Guest reviews
      </h1>
      <p className="mt-2 text-sm text-muted">
        {GUEST_REVIEWS_FILE} in the document store. Every review is published unless one of the
        listed reasons applies. A low rating is not a reason.
      </p>

      <section className="mt-6 rounded-panel border border-hairline bg-bg p-5">
        <h2 className="text-sm font-semibold text-text">Make a review link</h2>
        <p className="mt-1 text-xs text-muted">
          Direct bookings only. Send it after checkout, by email or in the booking&apos;s messages.
        </p>
        <form className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">House</span>
            <select name="property" defaultValue={property} className="rounded-[10px] border border-hairline bg-bg px-2 py-2">
              {bookable.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Booking number</span>
            <input name="booking" defaultValue={booking} inputMode="numeric" className="rounded-[10px] border border-hairline bg-bg px-2 py-2" />
          </label>
          <button type="submit" className="pill-primary py-2 text-[13px]">Make link</button>
        </form>
        {!REVIEW_SIGNING_READY ? (
          <p className="mt-3 text-sm text-deep-red">ADMIN_COOKIE_SECRET is not set, so no link can be signed.</p>
        ) : null}
        {booking && !bookingOk ? (
          <p className="mt-3 text-sm text-deep-red">A booking number is digits only.</p>
        ) : null}
        {links.map((link) => (
          <div key={link.locale} className="mt-4">
            <p className="text-xs font-semibold text-muted">{LANGUAGE[link.locale]}</p>
            <textarea
              readOnly
              rows={9}
              defaultValue={link.message}
              className="mt-1 w-full rounded-[10px] border border-hairline bg-surface p-3 text-[13px]"
            />
          </div>
        ))}
      </section>

      {problem || readError ? (
        <div className="mt-6 rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">
          {problem ?? readError}
        </div>
      ) : sorted.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No reviews yet.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {sorted.map((review) => (
            <article key={review.id} className="rounded-panel border border-hairline bg-bg p-5">
              <p className="text-xs text-muted">
                {review.status.toUpperCase()} · {review.property} · booking {review.bookingId} · {review.submittedOn}
                {review.decidedOn ? ` · decided ${review.decidedOn} by ${review.decidedBy}` : ""}
                {review.declineReason ? ` · ${DECLINE_REASONS[review.declineReason]}` : ""}
              </p>
              <p className="mt-2 text-sm font-semibold">
                {"★".repeat(review.rating)}
                <span className="text-hairline">{"★".repeat(5 - review.rating)}</span> · {review.name}
                {review.country ? `, ${review.country}` : ""}
              </p>
              <p lang={review.lang} className="mt-2 whitespace-pre-line text-sm text-body">
                {review.text}
              </p>
              <ReviewDecision id={review.id} status={review.status} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
