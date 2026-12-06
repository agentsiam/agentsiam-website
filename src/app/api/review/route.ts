import { NextResponse } from "next/server";
import { isLocale } from "@/i18n/config";
import { updateGuestReviews } from "@/lib/admin/store";
import { today } from "@/lib/admin/types";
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
 *
 * That check runs inside the write, against the file as it is committed, so a review
 * published or declined while this one was on its way is never put back to pending.
 */
class AlreadyDecided extends Error {
  constructor(readonly status: GuestReview["status"]) {
    super(`The review is already ${status}.`);
  }
}

export async function POST(request: Request) {
  if (rateLimit("review", callerIp(request), { max: 5, windowMs: 10 * 60 * 1000 })) {
    return NextResponse.json({ error: "rate" }, { status: 429 });
  }

  // JSON that parses to null, a number or a list is invalid too: reading a field off null threw.
  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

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
  const review: GuestReview = {
    id,
    property: issued.property,
    bookingId: issued.bookingId,
    rating: rating as GuestReview["rating"],
    text,
    name,
    country,
    lang,
    submittedOn: today(),
    status: "pending",
  };

  try {
    await updateGuestReviews(
      (current) => {
        const existing = current.reviews.find((item) => item.id === id);
        if (existing && existing.status !== "pending") throw new AlreadyDecided(existing.status);
        return { reviews: [...current.reviews.filter((item) => item.id !== id), review] };
      },
      `Guest review received for ${issued.property}, booking ${issued.bookingId}, pending`,
    );
  } catch (error) {
    if (!(error instanceof AlreadyDecided)) throw error;
    // Published and declined say different things to the guest: one is on the site, the
    // other is not, and telling a guest their declined review "has been published" is false.
    return NextResponse.json(
      { error: error.status === "declined" ? "declined" : "decided" },
      { status: 409 },
    );
  }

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
