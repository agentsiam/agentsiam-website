/**
 * Tells the person who sent a website form that it arrived. The one email the site sends to a
 * customer by itself, called by the two form routes once the lead is in the CRM.
 *
 * It never throws and never changes what the person sees on the page. It writes nothing to the
 * lead: not its stage, its history, its next action or a first reply.
 *
 * Anybody can type somebody else's address in a form, so this must not be a way to send mail to
 * strangers. One address gets at most one in 24 hours, both forms together, and all addresses
 * together at most DAILY_MAX in a day, which also keeps the free plan's daily limit from being
 * used up here. When the store cannot say whether one was sent, none is.
 */

import { createHash } from "node:crypto";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { acknowledgement, type AcknowledgementReader } from "./acknowledgement";
import { renderEmail } from "./render";
import { AUTOMATIC_READY, recordRefused, sendAutomatic } from "./send";
import { redis } from "./store";

const ONE_DAY = 60 * 60 * 24;

/** Far above a real day's forms, and half of what Resend's free plan sends in one. */
export const DAILY_MAX = 50;

export async function acknowledge({
  reader,
  locale,
  email,
}: {
  reader: AcknowledgementReader;
  /** The language to write in. Anything that is not one of ours is answered in English. */
  locale: string;
  email: string;
}): Promise<void> {
  // A preview has no key by design. Production without one is a fault, and is recorded below.
  if (!AUTOMATIC_READY && process.env.VERCEL_ENV !== "production") return;

  // The address itself is never stored, only its fingerprint, and only for a day.
  const address = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const sentKey = `email:ack:${address}`;
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;

  try {
    if ((await redis<string | null>(["SET", sentKey, "1", "NX", "EX", ONE_DAY])) !== "OK") return;

    const countKey = `email:ack-count:${new Date().toISOString().slice(0, 10)}`;
    const count = await redis<number>(["INCR", countKey]);
    if (count === 1) await redis(["EXPIRE", countKey, ONE_DAY * 2]);
    if (count > DAILY_MAX) {
      await redis(["DEL", sentKey]);
      await recordRefused("acknowledgement", `More than ${DAILY_MAX} forms in one day, so this one was not acknowledged.`);
      return;
    }

    const result = await sendAutomatic({
      kind: "acknowledgement",
      to: email.trim(),
      email: renderEmail(acknowledgement(reader, language)),
      // The same for a day, so a second try after an answer that never came cannot send twice.
      idempotencyKey: `ack-${reader}-${language}-${address}`,
    });
    // One that did not go may be tried again when the person sends the form again.
    if (!result.ok) await redis(["DEL", sentKey]);
  } catch (error) {
    console.error("[email] acknowledgement not sent, the store did not answer", error);
  }
}
