import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { ALLOTMENT_TAG, cancelBooking, confirmPaidBooking } from "@/lib/beds24";
import { getDictionary, isLocale } from "@/i18n";
import { cancellationPolicyHtml, cancellationPolicyText } from "@/lib/cancellation-policy";
import { escapeHtml, MAIL_TO, notificationBody, sendMail } from "@/lib/mailer";
import { LOTUS_HOUSE } from "@/lib/property";
import { fromMinorUnits, STRIPE_READY, stripe } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe tells us what happened to the money.
 *
 * This is the only place a booking becomes confirmed. Not the browser -- a guest whose
 * phone dies between paying and the page redirecting must still get their booking, and a
 * browser that says "I paid" is not evidence. Stripe signs these calls and retries them
 * for days if we fail, which is exactly the durability a confirmation needs.
 *
 * Three outcomes are handled:
 *
 * - `payment_intent.succeeded` confirms the held booking and records the money against it. If
 *   the hold was released and the nights have gone since, nothing is confirmed and Paul is
 *   emailed instead.
 * - `payment_intent.payment_failed` keeps the hold. A declined card is not the end of the
 *   payment: the same PaymentIntent takes another card, and the page offers that, so nights
 *   let go here could sell elsewhere before the second card clears. release-holds gives them
 *   back once the hold runs out.
 * - `payment_intent.canceled` releases the hold, because that payment can never succeed.
 *
 * Anything else is acknowledged and ignored. Returning a non-2xx makes Stripe retry, so
 * the only things that may fail here are the ones worth retrying.
 */

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!STRIPE_READY || !secret) {
    console.error("[stripe/webhook] STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Unsigned." }, { status: 400 });
  }

  // The raw body, not the parsed one: the signature is over the exact bytes Stripe sent.
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(raw, signature, secret);
  } catch (error) {
    // A bad signature is either a misconfiguration or someone trying it on. Neither is
    // worth retrying, so answer 400 and let Stripe stop.
    console.error("[stripe/webhook] signature verification failed", error);
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }

  const intent = event.data.object as Stripe.PaymentIntent;
  const bookingId = Number(intent.metadata?.beds24BookingId);

  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    // Not one of ours, or metadata was lost. Acknowledge so Stripe stops retrying.
    console.warn("[stripe/webhook] no beds24BookingId on", event.type, intent.id);
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const amount = fromMinorUnits(intent.amount_received || intent.amount, intent.currency);
        const outcome = await confirmPaidBooking({
          bookingId,
          paymentIntentId: intent.id,
          amount,
          chargeDescription: `${LOTUS_HOUSE.title}, ${intent.metadata.arrival} to ${intent.metadata.departure}`,
          arrival: intent.metadata.arrival ?? "",
          departure: intent.metadata.departure ?? "",
        });

        if (outcome === "nights_gone") {
          console.error("[stripe/webhook] paid, but the nights have gone", bookingId, intent.id);
          // Unlike the emails below, this one is the only sign that a guest has paid for
          // nothing. If it cannot be sent, fail, so Stripe calls again and it is tried again.
          if (!(await notifyNightsGone(intent, bookingId, amount))) {
            throw new Error("The email about a paid stay with no nights was not sent.");
          }
          return NextResponse.json({ ok: true, unconfirmed: bookingId });
        }

        const alreadyDone = outcome === "already_done";
        if (!alreadyDone) {
          // The hold already removed these nights from the calendar, but the status change
          // is worth publishing anyway so nothing downstream is looking at a stale copy.
          revalidateTag(ALLOTMENT_TAG, { expire: 0 });
          await notifyHost(intent, bookingId, amount);
          await notifyGuest(intent, bookingId, amount);
        }
        return NextResponse.json({ ok: true, confirmed: bookingId, alreadyDone });
      }

      case "payment_intent.payment_failed":
        return NextResponse.json({ ok: true, held: bookingId });

      case "payment_intent.canceled": {
        await cancelBooking(bookingId, "Payment cancelled");
        revalidateTag(ALLOTMENT_TAG, { expire: 0 });
        return NextResponse.json({ ok: true, released: bookingId });
      }

      default:
        return NextResponse.json({ ok: true, ignored: true });
    }
  } catch (error) {
    // Beds24 was unreachable, or refused. The money is already taken, so this must not be
    // swallowed: answer 500 and let Stripe retry for us. If every retry fails, the booking
    // is still visible in Stripe with the Beds24 id in its metadata.
    console.error("[stripe/webhook] handling failed, asking Stripe to retry", event.type, bookingId, error);
    return NextResponse.json({ error: "Could not update the booking." }, { status: 500 });
  }
}

function hostRows(
  intent: Stripe.PaymentIntent,
  bookingId: number,
  amount: number,
): [string, string][] {
  const meta = intent.metadata ?? {};
  return [
    ["Property", LOTUS_HOUSE.title],
    ["Arrival", meta.arrival ?? "?"],
    ["Departure", meta.departure ?? "?"],
    ["Nights", meta.nights ?? "?"],
    ["Guests", meta.guests ?? "?"],
    ["Paid", `${LOTUS_HOUSE.currency} ${amount.toLocaleString("en-US")}`],
    ["Name", meta.guestName ?? "?"],
    ["Email", meta.guestEmail ?? "?"],
    ["Wrote in", meta.locale ?? "en"],
    ["Cancellation terms", meta.cancellationPolicy ?? "not recorded"],
    ["Beds24 booking", String(bookingId)],
    ["Stripe payment", intent.id],
  ];
}

/** A guest has paid and there is no stay. A person decides what happens to the money. */
async function notifyNightsGone(
  intent: Stripe.PaymentIntent,
  bookingId: number,
  amount: number,
): Promise<boolean> {
  const meta = intent.metadata ?? {};
  const { html, text } = notificationBody(
    "Paid, but NOT booked: the nights have gone",
    hostRows(intent, bookingId, amount),
    undefined,
    "This guest's hold had been released, and the nights were no longer free when the payment cleared. Nothing was confirmed and the guest has not been told. Write to them, then refund the payment in Stripe or agree other dates.",
  );
  return sendMail({
    subject: `ACTION NEEDED, paid but not booked: ${meta.arrival} \u2192 ${meta.departure} (${meta.guestName ?? "guest"})`,
    html,
    text,
    replyTo: typeof meta.guestEmail === "string" ? meta.guestEmail : undefined,
  });
}

/** Best effort. A failure here must not make Stripe retry a payment we already booked. */
async function notifyHost(
  intent: Stripe.PaymentIntent,
  bookingId: number,
  amount: number,
): Promise<void> {
  const meta = intent.metadata ?? {};
  const { html, text } = notificationBody(
    "Paid booking, confirmed in Beds24",
    hostRows(intent, bookingId, amount),
    undefined,
    "Payment has cleared and the booking is confirmed. Nothing further is needed to hold it.",
  );

  const sent = await sendMail({
    subject: `Booking PAID: ${meta.arrival} \u2192 ${meta.departure} (${meta.guestName ?? "guest"})`,
    html,
    text,
    replyTo: typeof meta.guestEmail === "string" ? meta.guestEmail : undefined,
  });

  if (!sent) {
    console.error("[stripe/webhook] booking", bookingId, "confirmed but not emailed");
  }
}

/**
 * The guest's own confirmation, in their language, carrying the cancellation terms they
 * accepted. Best effort for the same reason as the host's: the booking is already confirmed
 * in Beds24, and Stripe has sent its receipt. A failure is logged, never retried here.
 */
async function notifyGuest(
  intent: Stripe.PaymentIntent,
  bookingId: number,
  amount: number,
): Promise<void> {
  const meta = intent.metadata ?? {};
  const to = typeof meta.guestEmail === "string" ? meta.guestEmail : "";
  if (!to) return;
  const t = getDictionary(isLocale(meta.locale ?? "") ? (meta.locale as Parameters<typeof getDictionary>[0]) : "en");
  const version = meta.cancellationPolicy ?? "";

  const rows: [string, string][] = [
    [t.geArrival, meta.arrival ?? ""],
    [t.geDeparture, meta.departure ?? ""],
    [t.geNights, meta.nights ?? ""],
    [t.geGuests, meta.guests ?? ""],
    [t.gePaid, `${LOTUS_HOUSE.currency} ${amount.toLocaleString("en-US")}`],
    [t.geReference, String(bookingId)],
  ];
  const heading = t.geSubject.replace("{property}", LOTUS_HOUSE.title);
  const body = notificationBody(heading, rows, undefined, t.geIntro);
  const lead = t.geTermsLead.replace("{version}", version);

  const sent = await sendMail({
    to,
    replyTo: MAIL_TO,
    subject: heading,
    html: `${body.html}<p>${escapeHtml(lead)}</p>${cancellationPolicyHtml(t, escapeHtml)}<p>${escapeHtml(t.geReply)}</p>`,
    text: `${body.text}\n\n${lead}\n\n${cancellationPolicyText(t)}\n\n${t.geReply}`,
  });

  if (!sent) {
    console.error("[stripe/webhook] booking", bookingId, "confirmed but guest not emailed");
  }
}
