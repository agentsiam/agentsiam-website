/**
 * The signed link a guest follows to write a review.
 *
 * The link names a property and a booking and carries an HMAC over both, so only someone we
 * sent a link to can write a review, and only for the stay we sent it for. That is what lets
 * the page say these are reviews from guests who stayed, rather than from anyone with a
 * browser.
 *
 * Signed with ADMIN_COOKIE_SECRET under its own label, so the one secret production already
 * has serves both without a review link ever being usable as a session or the other way
 * round. Rotating that secret invalidates every review link not yet used; a guest with a dead
 * link is sent a new one.
 *
 * Node only.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.ADMIN_COOKIE_SECRET ?? "";
const LABEL = "guest-review-link-v1";

export const REVIEW_SIGNING_READY = SECRET.length >= 32;

const SLUG = /^[a-z0-9-]{1,40}$/;
const BOOKING = /^\d{4,12}$/;

function sign(property: string, bookingId: string): string {
  return createHmac("sha256", SECRET)
    .update(`${LABEL}|${property}|${bookingId}`)
    .digest("base64url")
    .slice(0, 22);
}

export function reviewToken(property: string, bookingId: string): string {
  if (!REVIEW_SIGNING_READY) throw new Error("ADMIN_COOKIE_SECRET is not set, so no review link can be signed.");
  if (!SLUG.test(property) || !BOOKING.test(bookingId)) {
    throw new Error("A review link needs a property slug and a numeric booking id.");
  }
  return `${property}_${bookingId}_${sign(property, bookingId)}`;
}

/** The property and booking a token was issued for, or null for anything that is not a
 *  token we signed. */
export function readReviewToken(token: string): { property: string; bookingId: string } | null {
  if (!REVIEW_SIGNING_READY) return null;
  // Underscores, not dots: src/proxy.ts skips any path with a dot in it as a static file,
  // so a dotted token never reached the locale rewrite and every link was a 404. The
  // signature is base64url and may itself hold an underscore, so it is everything after
  // the second one.
  const first = token.indexOf("_");
  const second = token.indexOf("_", first + 1);
  if (first < 1 || second < 0) return null;
  const property = token.slice(0, first);
  const bookingId = token.slice(first + 1, second);
  const given = token.slice(second + 1);
  if (!SLUG.test(property) || !BOOKING.test(bookingId)) return null;
  const expected = Buffer.from(sign(property, bookingId));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return { property, bookingId };
}
