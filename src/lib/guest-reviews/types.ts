/**
 * Reviews written by guests who booked with us directly, on our own form, after their stay.
 *
 * Why our own and not the channels'. Airbnb's terms license a guest's review to Airbnb and
 * limit reuse of platform content to using the platform, so the text of an Airbnb review
 * does not belong on this site. A review a guest writes here is theirs to give us, and the
 * form asks for that permission in so many words. Research in the consulting repo,
 * as-work/2026-11-28-listing-optimisation/.
 *
 * Every review is published unless it falls under one of the fixed reasons below. There is
 * no "decline because it is critical": choosing which reviews to show by their rating, and
 * then presenting the rest as what guests think, is the selective display the US FTC's 2024
 * rule names, and it would make the whole section worth nothing to a reader.
 */

export type GuestReviewStatus = "pending" | "published" | "declined";

export const DECLINE_REASONS = {
  "private-information": "It names a person or shares private details",
  abusive: "Abusive, hateful or obscene",
  "not-about-the-stay": "Not about the stay",
  duplicate: "A duplicate of another review",
  "guest-withdrew": "The guest asked for it to be withdrawn",
} as const;

export type DeclineReason = keyof typeof DECLINE_REASONS;

export type GuestReview = {
  /** `<slug>-<bookingId>`. One review per booking: a second submission replaces the first
   *  while it is pending, and is refused once it has been decided. */
  id: string;
  /** The property page's slug, which is also how the review finds its page. */
  property: string;
  /** The booking the signed link was issued for. Kept so a review can be traced to a real
   *  stay; never shown. */
  bookingId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  /** What the guest chose to be called. First name, initials, anything; never required to
   *  be a full name. */
  name: string;
  country: string;
  /** The language the form was in, which is the language the review is most likely in. */
  lang: string;
  /** ISO dates. */
  submittedOn: string;
  status: GuestReviewStatus;
  decidedOn?: string;
  decidedBy?: string;
  declineReason?: DeclineReason;
};

export type GuestReviewFile = { reviews: GuestReview[] };

export const REVIEW_TEXT_MIN = 20;
export const REVIEW_TEXT_MAX = 2000;
export const REVIEW_NAME_MAX = 40;
export const REVIEW_COUNTRY_MAX = 40;

/** Cache tag for the published reviews a property page reads. Publishing or declining in
 *  the admin revalidates it, so a decision shows without waiting for the hour. */
export const GUEST_REVIEWS_TAG = "guest-reviews";
