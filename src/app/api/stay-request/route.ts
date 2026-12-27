import { after, NextResponse } from "next/server";
import { getDictionary } from "@/i18n";
import { isLocale, LOCALES } from "@/i18n/config";
import { lineIdAsWritten, withoutHandles } from "@/lib/admin/contact-keys";
import { isCalendarDate } from "@/lib/admin/records";
import { addLeadFromRequestForm, readLeads, readRecentInquiries, writeInquiry } from "@/lib/admin/store";
import type { Inquiry, Lead } from "@/lib/admin/types";
import { today } from "@/lib/admin/types";
import { AREAS } from "@/lib/areas";
import { cleanAttribution } from "@/lib/attribution";
import { acknowledge } from "@/lib/email/acknowledge";
import { MAIL_CONFIGURED, notificationBody, sendMail } from "@/lib/mailer";
import { PROPERTIES, propertyByKey, unitKey } from "@/lib/property";
import { callerIp, rateLimit } from "@/lib/rate-limit";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import {
  BEDROOM_MINIMUMS,
  BUDGET_UNITS,
  CURRENCIES,
  DATE_FLEXIBILITY,
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_PETS,
  MUST_HAVES,
  PARTY,
  PETS,
  YES_NO,
  nightsBetween,
  type RoutingCase,
} from "@/lib/stay-request";
import {
  REPEAT_WINDOW_DAYS,
  contactKeys,
  findRepeats,
  matchingConfigured,
  normaliseEmail,
  normaliseLine,
  repeatsAsWritten,
  type ContactKind,
  type RepeatMatch,
} from "@/lib/lead-match";
import { leadRowFrom, notificationRows, type Reachable } from "@/lib/stay-request-record";

// Node runtime for two reasons now: the SMTP transport is Node-only, and the document
// store reads and writes the filesystem when it is pointed at a local checkout.
export const runtime = "nodejs";

/**
 * Renter inquiries from the request form: the monthly-stay page, and every property page
 * that is listed for enquiry rather than bookable.
 *
 * Separate from /api/contact because the two leads are counted separately: an owner enquiry
 * and a renter request land in the same mailbox, and the subject line is what tells them
 * apart at a glance.
 *
 * THE ORDER IS THE DESIGN. The inquiry is recorded in the document store first, as a row in
 * renter-leads.csv and a structured record beside it, and only then is anything emailed. For
 * months this endpoint sent one email and persisted nothing, so there was no record an
 * inquiry had ever arrived except a message in a mailbox. A submission that cannot be
 * recorded is still emailed, because a renter who waited for a reply should get one, but it
 * is never emailed quietly: the subject says NOT RECORDED and the first row of the body says
 * what went wrong.
 *
 * What it does not do: nothing is sent to a property owner from here. All three routing
 * cases land with AgentSiam, and the case is recorded on the inquiry. Putting a requirement
 * to pool owners is done by a person from the admin's "Ask pool owners" panel, which matches
 * the pool and writes the message (src/lib/admin/owner-delivery.ts).
 *
 * "How did you find us?" stays required. It is the one question that tells us which page,
 * search or AI answer produced the lead, and it costs the renter one line.
 *
 * Nationality, passport, identity document and payment details are not collected, here or
 * on the form. None is needed to match a property. A renter is charged nothing for an
 * introduction to an owner-paid house; for a renter-paid one (`fee_paid_by` on the pool row)
 * the fee is inside the one all-in price the renter is quoted, and it is never shown apart.
 * Either way nothing is taken through this form.
 */

const MAX = {
  name: 80,
  email: 160,
  phone: 60,
  whatsapp: 60,
  line: 60,
  area: 60,
  checkIn: 10,
  checkOut: 10,
  childrenAges: 60,
  petsSpecies: 40,
  foundVia: 200,
  page: 120,
  property: 60,
  locale: 8,
  message: 4000,
};

type Field = keyof typeof MAX;

function clean(value: unknown, field: Field): string {
  return typeof value === "string" ? value.trim().slice(0, MAX[field]) : "";
}

/** A fixed choice, or the fallback. Never the renter's own string: these words are written
 * into the document store and are matched against the property pool. */
function choice<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return (allowed as readonly string[]).includes(trimmed) ? (trimmed as T) : fallback;
}

/**
 * A fixed choice that is allowed to be unanswered, and is unanswered by default.
 *
 * The three questions behind the form's disclosure, who is coming, a vehicle and pets,
 * are selected rather than typed, and most renters never open that block. A
 * fallback of "a couple" or "no pets" would write an answer nobody gave into a lead row
 * somebody then sources a property against, so blank stays blank.
 */
function optionalChoice(value: unknown, allowed: readonly string[]): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return allowed.includes(trimmed) ? trimmed : "";
}

/**
 * A whole number inside a range, or the fallback when the question was left blank. Null for
 * anything else, a number outside the range or not a number at all, which the request is
 * refused for. Neither can come from the form, whose boxes stop at the same limits, so it is a
 * hand-rolled POST or a page from before a limit changed; recording the fallback instead wrote
 * a group of 25 adults down as 1 (CRM stress test, 06/12/2026).
 */
function count(value: unknown, min: number, max: number, fallback: number): number | null {
  if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
    return fallback;
  }
  const parsed = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

/**
 * Earlier renter rows with the same email address or LINE ID in their own fields. The
 * fingerprint check reads the structured records, so it cannot see a row whose record was
 * never written, which is the request a renter sends again when the first one seemed to fail,
 * nor a lead added by hand from an email. Phone and WhatsApp numbers are not kept in the rows
 * and are compared by fingerprint only.
 */
function rowRepeats(rows: Lead[], email: string, line: string, since: string): RepeatMatch[] {
  const mine = { email: normaliseEmail(email), line: normaliseLine(lineIdAsWritten(line)) };
  if (!mine.email && !mine.line) return [];
  const found: RepeatMatch[] = [];
  for (const row of rows) {
    if ((row.received_date ?? "") < since) continue;
    const on: ContactKind[] = [];
    if (mine.email && normaliseEmail(row.email ?? "") === mine.email) on.push("email");
    if (mine.line && normaliseLine(row.line_id ?? "") === mine.line) on.push("line");
    if (on.length > 0) found.push({ lead_id: row.lead_id, matched_on: on });
  }
  return found;
}

/** The repeats both checks found, each lead once with every handle it matched on. */
function mergeRepeats(lists: RepeatMatch[][]): RepeatMatch[] {
  const kinds = new Map<string, Set<ContactKind>>();
  for (const match of lists.flat()) {
    const seen = kinds.get(match.lead_id) ?? new Set<ContactKind>();
    for (const kind of match.matched_on) seen.add(kind);
    kinds.set(match.lead_id, seen);
  }
  const order: ContactKind[] = ["email", "phone", "line"];
  return [...kinds]
    .map(([lead_id, seen]) => ({ lead_id, matched_on: order.filter((kind) => seen.has(kind)) }))
    .sort((a, b) => a.lead_id.localeCompare(b.lead_id));
}

/**
 * Which of the three cases this is, from the property the form was sitting on.
 *
 * `beds24` is the field that decides it, and it is the only field in the code that says who
 * holds the calendar: a property with a Beds24 room is one AgentSiam manages and can answer
 * out of the reservation system, and a property without one is listed on agentsiam.com and
 * on no channel, so its owner has to be asked. A key nothing matches is treated as an open
 * requirement rather than refused, because the lead matters more than the hidden field: a
 * renamed route must not lose an inquiry.
 *
 * The form posts the house's `unitKey()` and that is what is stored (decision 110). A page
 * rendered before that change posts the URL slug instead, so a slug is still recognised on
 * the way in, and is never what is written down.
 */
function routeInquiry(posted: string): { routing: RoutingCase; name: string; key: string } {
  if (!posted) return { routing: "open requirement", name: "", key: "" };
  const property = propertyByKey(posted) ?? PROPERTIES.find((item) => item.slug === posted);
  if (!property) return { routing: "open requirement", name: "", key: "" };
  return {
    routing: property.beds24 ? "managed property" : "listed with AgentSiam",
    name: property.title,
    key: unitKey(property),
  };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  // JSON that parses but is not an object, such as null or a list, is no request either, and
  // reading a field off it would be a server error rather than an answer.
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  // Honeypot. Answer 200 so a bot does not learn to retry with the field cleared.
  if (clean(body.company, "name")) {
    return NextResponse.json({ ok: true });
  }

  if (rateLimit("stay-request", callerIp(request), { max: 6, windowMs: 10 * 60 * 1000 })) {
    return NextResponse.json(
      { error: `Too many messages. Please email us at ${CONTACT_EMAIL}.` },
      { status: 429 },
    );
  }

  const name = clean(body.name, "name");
  const reachable: Reachable = {
    name,
    email: clean(body.email, "email"),
    phone: clean(body.phone, "phone"),
    whatsapp: clean(body.whatsapp, "whatsapp"),
    line: clean(body.line, "line"),
  };

  const checkIn = clean(body.checkIn, "checkIn");
  const checkOut = clean(body.checkOut, "checkOut");
  const foundVia = clean(body.foundVia, "foundVia");
  const page = clean(body.page, "page");
  const message = clean(body.message, "message");

  const locale = clean(body.locale, "locale");
  const wroteIn = isLocale(locale) ? locale : "en";
  const replyLanguage = choice(body.replyLanguage, LOCALES, wroteIn);

  // At least one channel, and the kind is named by which field it came in. Email-only
  // excluded Thai and Chinese renters who use LINE and nothing else.
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reachable.email);
  const channelKinds = [
    emailOk ? "email" : "",
    reachable.phone ? "phone" : "",
    reachable.whatsapp ? "WhatsApp" : "",
    reachable.line ? "LINE" : "",
  ].filter(Boolean);

  // Real days: 2027-02-31 passed a shape check and was recorded with nights as NaN.
  const datesOk = isCalendarDate(checkIn) && isCalendarDate(checkOut) && checkOut > checkIn;

  if (!name || !foundVia || !datesOk || channelKinds.length === 0) {
    return NextResponse.json(
      {
        error:
          "Please check the name, the dates, how you found us, and that there is at least " +
          "one way to reach you.",
      },
      { status: 400 },
    );
  }

  if (reachable.email && !emailOk) {
    return NextResponse.json({ error: "That email address does not look right." }, { status: 400 });
  }

  const route = routeInquiry(clean(body.property, "property"));
  const area = clean(body.area, "area");
  const adults = count(body.adults, 1, MAX_ADULTS, 1);
  const children = count(body.children, 0, MAX_CHILDREN, 0);
  const pets = optionalChoice(body.pets, PETS);
  const petsCount = pets === "" || pets === "none" ? 0 : count(body.petsCount, 1, MAX_PETS, 1);
  const budgetAmount = count(body.budgetAmount, 1, 100_000_000, 0);
  if (adults === null || children === null || petsCount === null || budgetAmount === null) {
    return NextResponse.json(
      {
        error:
          `Please check the numbers: 1 to ${MAX_ADULTS} adults, up to ${MAX_CHILDREN} children ` +
          `and ${MAX_PETS} pets, and a budget in whole numbers.`,
      },
      { status: 400 },
    );
  }

  const mustHaves = Array.isArray(body.mustHaves)
    ? MUST_HAVES.filter((want) => (body.mustHaves as unknown[]).includes(want))
    : [];

  const inquiry: Inquiry = {
    // Assigned by the store when the row is appended, inside its own retry.
    lead_id: "",
    received_on: today(),
    received_at: new Date().toISOString(),
    routing: route.routing,
    property_ref: route.key,
    property_name: route.name,
    reply_language: replyLanguage,
    wrote_in: wroteIn,
    from_page: page || "unknown",
    contact_channels: channelKinds,
    check_in: checkIn,
    check_out: checkOut,
    nights: nightsBetween(checkIn, checkOut),
    date_flexibility: choice(body.flexibility, DATE_FLEXIBILITY, "exact"),
    adults,
    children,
    // Their own words lose any email address or phone number before they are stored, here and
    // below: the inquiry record can be shown to an owner, and the handles stay in the email.
    children_ages: children > 0 ? withoutHandles(clean(body.childrenAges, "childrenAges")) : "",
    budget_amount: budgetAmount === 0 ? null : budgetAmount,
    budget_unit: choice(body.budgetUnit, BUDGET_UNITS, "per month"),
    budget_currency: choice(body.budgetCurrency, CURRENCIES, "THB"),
    // The area list is the site's own, and the blank is the flexible answer rather than a
    // missing one, which is why it is written as a word rather than left empty. "Any" is
    // the word the lead file already uses for it.
    area_wanted: AREAS.some((item) => item.name === area) ? area : "Any",
    bedrooms_minimum: choice(body.bedrooms, BEDROOM_MINIMUMS, "2"),
    must_haves: [...mustHaves],
    party: optionalChoice(body.party, PARTY),
    vehicle: optionalChoice(body.vehicle, YES_NO),
    pets,
    pets_count: pets === "" || pets === "none" ? null : petsCount,
    pets_species: pets === "other" ? withoutHandles(clean(body.petsSpecies, "petsSpecies")) : "",
    notes: withoutHandles(message),
    found_via: withoutHandles(foundVia),
    consent_to_pass_to_owner: body.consentOwner === true || body.consentOwner === "yes" ? "yes" : "no",
    // The words they actually read, taken from the dictionary of the page they read them on
    // rather than from the request, so the consent record cannot be rewritten by whoever
    // posts the form.
    consent_text: getDictionary(wroteIn).srConsentOwner,
    attribution: cleanAttribution(body.attribution),
  };

  /* The repeat check, before the row is written so the row can carry it. It never blocks a
   * request: a repeat is recorded and emailed like any other, flagged, and a part that cannot
   * run says so in the email rather than passing as "no repeat". Two parts: the keyed
   * fingerprints of every handle in the structured records (src/lib/lead-match.ts), and the
   * Email and LINE ID fields of the lead rows, which catch a row that has no record. */
  const since = new Date(Date.now() - REPEAT_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const repeats: RepeatMatch[][] = [];
  const unchecked: string[] = [];
  if (!matchingConfigured()) {
    unchecked.push("fingerprints not compared, LEAD_MATCH_KEY is not set");
    console.error("[stay-request] repeat check off, LEAD_MATCH_KEY is not set");
  } else {
    inquiry.contact_keys = contactKeys(reachable);
    try {
      repeats.push(findRepeats(inquiry.contact_keys, await readRecentInquiries(since)));
    } catch (error) {
      unchecked.push(`fingerprints not compared, ${error instanceof Error ? error.message : "unknown error"}`);
      console.error("[stay-request] repeat check failed", error);
    }
  }
  try {
    repeats.push(rowRepeats(await readLeads(), emailOk ? reachable.email : "", reachable.line, since));
  } catch (error) {
    unchecked.push(`lead rows not compared, ${error instanceof Error ? error.message : "unknown error"}`);
    console.error("[stay-request] repeat check on the lead rows failed", error);
  }
  if (repeats.length > 0) inquiry.repeat_of = repeatsAsWritten(mergeRepeats(repeats));
  const repeatProblem = unchecked.length > 0 ? unchecked.join("; ") : null;

  /* The record first, and the whole record: the row a person reads, then the structured
   * file a filter can read. A failure in either is carried into the email rather than
   * swallowed. */
  let recordProblem: string | null = null;
  try {
    inquiry.lead_id = await addLeadFromRequestForm(
      leadRowFrom(inquiry, reachable, channelKinds),
      inquiry.from_page,
    );
  } catch (error) {
    recordProblem = `The lead row could not be written: ${
      error instanceof Error ? error.message : "unknown error"
    }`;
    console.error("[stay-request] lead row not written", error);
  }

  if (!recordProblem) {
    try {
      await writeInquiry(inquiry);
    } catch (error) {
      recordProblem = `Lead row ${inquiry.lead_id} was written, but its structured record was not: ${
        error instanceof Error ? error.message : "unknown error"
      }`;
      console.error("[stay-request] inquiry record not written", error);
    }
  }

  const dates = `${checkIn} to ${checkOut}`;
  const subject = !inquiry.lead_id
    ? `NOT RECORDED, stay request: ${name}, ${dates}`
    : `Stay request ${inquiry.lead_id}${
        inquiry.repeat_of ? ` (repeat of ${inquiry.repeat_of.replace(/ \(.*?\)/g, "")})` : ""
      }: ${name}, ${dates}, ${route.routing}${recordProblem ? ", record incomplete" : ""}`;

  let sent = false;
  if (MAIL_CONFIGURED) {
    const { html, text } = notificationBody(
      `New stay request from ${SITE_NAME}.com`,
      notificationRows(inquiry, reachable, recordProblem, repeatProblem),
      message,
    );
    sent = await sendMail({
      subject,
      html,
      text,
      replyTo: emailOk ? reachable.email : undefined,
    });
  } else {
    console.error("[stay-request] no mail transport configured, nobody was notified");
  }

  // Nothing kept it and nobody was told: the only honest answer is that it did not go. A row
  // that was written is kept even when its structured record or the email failed, because it
  // is in the work queue as a new lead due today. Telling that renter it failed sent them back
  // to send it again, as a second lead (CRM stress test, 06/12/2026).
  if (!inquiry.lead_id && !sent) {
    return NextResponse.json(
      { error: `Sending failed. Please email us at ${CONTACT_EMAIL}.` },
      { status: 502 },
    );
  }

  if (!sent) {
    console.error(
      `[stay-request] ${inquiry.lead_id} is recorded but no notification was sent`,
    );
  }

  // Only for a lead that is in the CRM, in the language they asked to be answered in, and after
  // the answer has gone: the page neither waits for it nor hears that it failed.
  if (inquiry.lead_id && emailOk) {
    after(() => acknowledge({ reader: "renter", locale: replyLanguage, email: reachable.email }));
  }

  return NextResponse.json({ ok: true });
}
