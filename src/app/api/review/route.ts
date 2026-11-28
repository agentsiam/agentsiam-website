import { NextResponse } from "next/server";
import { isLocale } from "@/i18n/config";
import { readGuestReviews, updateGuestReviews } from "@/lib/admin/store";
import { readReviewToken } from "@/lib/guest-reviews/link";
import {
  REVIEW_COUNTRY_MAX,
  REVIEW_NAME_MAX,
  REVIEW_TEXT_MAX,
  REVIEW_TEXT_MIN,
  type GuestReview,
} from "@/lib/guest-reviews/types";
import { MAIL_CONFIGURED, escapeHtml, sendMail } from "@/lib/mailer";
import { PROPERTIES } from "@/lib/property";
import { callerIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * A guest's review, from the form a signed link opened.
 *
 * The token is checked again here, not only on the page, because the page is just a form and
 * this is what writes. A review lands as pending; nothing reaches the site until someone
 * publishes it in /admin/reviews. One review per booking: sending again replaces a pending
 * one, and is refused once it has been decided, so a guest cannot rewrite a published
 * review into something else.
 */
export async function POST(request: Request) {
  if (rateLimit("review", callerIp(request), { max: 5, windowMs: 10 * 60 * 1000 })) {
    return NextResponse.json({ error: "rate" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token : "";
  const issued = readReviewToken(token);
  if (!issued || !PROPERTIES.some((property) => property.slug === issued.property)) {
    return NextResponse.json({ error: "link" }, { status: 403 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const country = typeof body.country === "string" ? body.country.trim() : "";
  const rating = Number(body.rating);
  const lang = typeof body.lang === "string" && isLocale(body.lang) ? body.lang : "en";
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    text.length < REVIEW_TEXT_MIN ||
    text.length > REVIEW_TEXT_MAX ||
    name.length < 1 ||
    name.length > REVIEW_NAME_MAX ||
    country.length > REVIEW_COUNTRY_MAX ||
    body.consent !== true
  ) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const id = `${issued.property}-${issued.bookingId}`;
  const existing = (await readGuestReviews()).reviews.find((review) => review.id === id);
  if (existing && existing.status !== "pending") {
    return NextResponse.json({ error: "decided" }, { status: 409 });
  }

  const review: GuestReview = {
    id,
    property: issued.property,
    bookingId: issued.bookingId,
    rating: rating as GuestReview["rating"],
    text,
    name,
    country,
    lang,
    submittedOn: new Date().toISOString().slice(0, 10),
    status: "pending",
  };

  await updateGuestReviews(
    (current) => ({
      reviews: [...current.reviews.filter((item) => item.id !== id), review],
    }),
    `Guest review received for ${issued.property}, booking ${issued.bookingId}, pending`,
  );

  // A note to the inbox so a review does not sit unread. Best effort: the review is saved
  // whether or not the mail goes.
  if (MAIL_CONFIGURED) {
    const subject = `New guest review to decide: ${issued.property}, ${rating}/5`;
    const lines = [
      `${name}${country ? `, ${country}` : ""}, booking ${issued.bookingId}`,
      `${rating} out of 5`,
      "",
      text,
      "",
      "Publish or decline it at /admin/reviews.",
    ];
    await sendMail({
      subject,
      text: lines.join("\n"),
      html: lines.map((line) => `<p>${escapeHtml(line)}</p>`).join(""),
    }).catch(() => false);
  }

  return NextResponse.json({ ok: true });
}
