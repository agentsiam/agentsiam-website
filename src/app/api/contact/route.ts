import { after, NextResponse } from "next/server";
import { contactHandleKeys, contactsSharingHandle, handleKeys, leadHandleKeys, lineIdAsWritten, lineIdKey } from "@/lib/admin/contact-keys";
import {
  addOwnerLeadFromForm,
  contactOfLead,
  findOwnerByContact,
  readContactsIfAny,
  readOwnerLeads,
  updateContact,
  updateOwnerLead,
  writeOwnerInquiry,
} from "@/lib/admin/store";
import type { Attribution, Contact, OwnerInquiry, OwnerLead } from "@/lib/admin/types";
import { isClosed, isoDay, isWorked, REPEAT_ENQUIRY_STEP } from "@/lib/admin/readiness";
import { today } from "@/lib/admin/types";
import { ATTRIBUTION_MAX } from "@/lib/attribution";
import { cleanOwnerDetails, detailRows, entryAskOf, unitsCell } from "@/lib/owner-enquiry";
import { acknowledge } from "@/lib/email/acknowledge";
import { MAIL_CONFIGURED, notificationBody, sendMail } from "@/lib/mailer";
import { callerIp, rateLimit } from "@/lib/rate-limit";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

// Node runtime, not edge: the Resend call is a plain fetch either way, but keeping
// this on Node avoids surprises if a future version reads a Node-only API.
export const runtime = "nodejs";

// THE ORDER IS THE DESIGN, as in /api/stay-request: the lead is written into leads.csv in
// the document store first, with the enquiry as it arrived beside it in
// owner-inquiries/L-####.json, and only then is anything emailed. Until this, an owner
// enquiry was an email and nothing else, and every lead was retyped into the CRM by hand. A
// submission that cannot be recorded is still emailed, with NOT RECORDED in the subject and
// the reason in the first row, because an owner who waited for a reply should get one.
//
// Delivery lives in src/lib/mailer.ts, which picks Zoho SMTP or Resend from the
// environment. See DNS-EMAIL-RUNBOOK.md for why this site sends over SMTP today.

// Field lengths. propertyType and area are picked from fixed chip lists in the UI, so the
// caps here are a backstop against a hand-rolled POST rather than a real constraint.
const MAX = {
  name: 80,
  email: 160,
  phone: 60,
  line: 60,
  propertyType: 40,
  area: 40,
  locale: 8,
  message: 4000,
  listed: 4,
  agency: 4,
  bedrooms: 4,
  listingUrl: 400,
  page: 120,
};

/**
 * The ICP tag, Nils 06/11/2026: the form is the first ICP filter. Occupancy is not asked;
 * it is read off the listing for the next 60 days at the reply step, against the internal
 * 50% line, so a listed property can only be narrowed to two ICPs here and the rest stays
 * pending until someone reads the listing or speaks to the owner.
 */
function icpTag(listed: string, agency: string, listingUrl: string): string {
  if (listed === "No") return "ICP5";
  if (listed !== "Yes") return "ICP pending";
  const pair = agency === "Yes" ? "ICP4 or ICP2" : agency === "No" ? "ICP3 or ICP1" : "ICP pending";
  return listingUrl ? `${pair}, read occupancy` : `${pair}, follow up: no listing`;
}

type Field = keyof typeof MAX;

/** The form's chip values, in English whatever the page language, to the CRM's own words
 * for `property_type`. A value with no match is written as the form sent it. */
const PROPERTY_TYPES: Record<string, string> = {
  House: "house",
  Townhouse: "townhouse",
  "Pool villa": "villa",
  "Condo / apartment": "condo",
};

const ATTRIBUTION_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "referrer",
  "landing_path",
  "captured",
] as const;

/** Whatever the browser sent, cut to strings of a sane length. Never trusted for anything
 * but the record: it is the visitor's own URL, and anyone can type a URL. */
function cleanAttribution(value: unknown): Attribution {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out = {} as Attribution;
  for (const key of ATTRIBUTION_KEYS) {
    const raw = input[key];
    out[key] = typeof raw === "string" ? raw.trim().slice(0, ATTRIBUTION_MAX) : "";
  }
  return out;
}

/** Two working days after an ISO day, the reply the site promises, as the date the CRM
 * writes. Thai public holidays are not known here, so a reply due across Songkran reads a day
 * or two early, which is the safe side to be wrong on. */
function twoWorkingDaysFrom(day: string): string {
  const next = new Date(`${day}T00:00:00Z`);
  let added = 0;
  while (added < 2) {
    next.setUTCDate(next.getUTCDate() + 1);
    const weekday = next.getUTCDay();
    if (weekday !== 0 && weekday !== 6) added += 1;
  }
  return next.toISOString().slice(0, 10);
}

function clean(value: unknown, field: Field): string {
  return typeof value === "string" ? value.trim().slice(0, MAX[field]) : "";
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  // JSON that parses but is not an object, such as null or a list, is no enquiry either, and
  // reading a field off it would be a server error rather than an answer.
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  // Honeypot. A real person never sees this field, so anything in it is a bot.
  // Answer 200 so the bot does not learn to retry with the field cleared.
  if (clean(body.company, "name")) {
    return NextResponse.json({ ok: true });
  }

  // Throttled like the booking routes. Every accepted request sends real mail through the
  // Zoho relay, so an open loop here floods the enquiry mailbox and burns a daily quota
  // that the booking notifications also depend on.
  if (rateLimit("contact", callerIp(request), { max: 6, windowMs: 10 * 60 * 1000 })) {
    return NextResponse.json(
      { error: `Too many messages. Please email us at ${CONTACT_EMAIL}.` },
      { status: 429 },
    );
  }

  const name = clean(body.name, "name");
  const email = clean(body.email, "email");
  const phone = clean(body.phone, "phone");
  // The LINE ID box, beside the phone box since 06/12/2026. A value that is one word of what a
  // LINE ID is made of goes in the lead's LINE ID field; anything else they typed there is
  // kept in the contact cell as written, so nothing they gave is lost.
  const line = clean(body.line, "line");
  const lineId = lineIdAsWritten(line);
  const propertyType = clean(body.propertyType, "propertyType");
  const area = clean(body.area, "area");
  const message = clean(body.message, "message");
  const listed = clean(body.listed, "listed");
  const agency = clean(body.agency, "agency");
  const bedrooms = clean(body.bedrooms, "bedrooms");
  const listingUrl = clean(body.listingUrl, "listingUrl");
  const icp = icpTag(listed, agency, listingUrl);
  // The property and the owner's situation in fixed answers, so the first reply can go
  // straight to a pitch. Every answer is optional here: the form asks for them, and an
  // enquiry from an older form, or with one skipped, is still a lead. See
  // src/lib/owner-enquiry.ts for why each one is asked.
  const details = cleanOwnerDetails(body.details);
  const detailLine = detailRows(details)
    .map(([label, value]) => `${label}: ${value}.`)
    .join(" ");
  // Which language the enquiry was written in, so the reply goes back in that language.
  const locale = clean(body.locale, "locale");
  const page = clean(body.page, "page") || "/contact";
  const attribution = cleanAttribution(body.attribution);

  // An email, a phone or a LINE ID, at least one. A given email still has to look like one,
  // because it becomes the reply-to address.
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!name || (!emailOk && !phone && !line) || (email && !emailOk) || !listed || !propertyType || !area || !bedrooms) {
    return NextResponse.json(
      { error: "Please check the name and contact fields." },
      { status: 400 },
    );
  }

  /* The record first. */
  const receivedOn = today();
  const wroteIn = locale || "en";
  let leadId = "";
  let repeatOf: OwnerLead | null = null;
  let recordProblem: string | null = null;

  try {
    const leads = await readOwnerLeads();
    // A known person is found on the Contacts first (CRM migration phase 3a), which hold the
    // details as they are now; then on the leads' own cells, as before. Contacts that cannot be
    // read cost only that first look: the lead is still written.
    const contacts = await readContactsIfAny().catch(() => [] as Contact[]);
    const known = contactsSharingHandle(contacts, {
      email: emailOk ? email : "",
      phone,
      line_id: line,
      line_user_id: "",
    })[0];
    if (known) {
      // Their open lead, the latest; failing that their latest lead, closed or not, which is
      // where a repeat enquiry has always gone.
      const theirs = leads
        .filter((lead) => (lead.contact_id ?? "").trim() === known.contact_id)
        .sort((a, b) => (b.received_date ?? "").localeCompare(a.received_date ?? "") || b.lead_id.localeCompare(a.lead_id));
      repeatOf = theirs.find((lead) => !isClosed(lead.stage)) ?? theirs[0] ?? null;
    }
    repeatOf ??= findOwnerByContact(leads, emailOk ? email : "", phone, line);
    const contact = repeatOf ? contactOfLead(repeatOf, contacts) : null;
    if (repeatOf) {
      leadId = repeatOf.lead_id;
      // The site promises a reply within two working days to every enquiry, a repeat one
      // too. A next step already due sooner stands; a later or missing one gives way to the
      // reply, and is kept after it so the plan for this owner is not lost. The stage is
      // left to a person: a lost or won lead keeps it, and the email is what reaches them.
      // On a won or lost lead an old step is not work, so however soon it was dated it gives
      // way too, unless it is already this reply: otherwise the reply would never come due.
      const replyBy = twoWorkingDaysFrom(receivedOn);
      const planned = isoDay(repeatOf.next_action_date);
      const previous = (repeatOf.next_action ?? "").trim();
      const stands = planned !== null && planned <= replyBy && isWorked(repeatOf);
      const reply = stands
        ? {}
        : {
            next_action: `${REPEAT_ENQUIRY_STEP}, in the language they wrote in${
              previous ? `. Then: ${previous}` : ""
            }`,
            next_action_date: replyBy,
          };
      // An email or LINE ID the row has no value for is filled in; one that differs from the
      // row's is not written over it. Either way the history line names what was given that
      // the row does not hold, and the name if it is not the row's, so a match that was wrong
      // leaves this person's details on the record rather than nowhere.
      // With a Contact, the details are filled in on the Contact, and the lead's own cells,
      // frozen since the migration, are left alone.
      const holder = contact ?? repeatOf;
      const fill = {
        ...(emailOk && !(holder.email ?? "").trim() ? { email } : {}),
        ...(lineId && !(holder.line_id ?? "").trim() ? { line_id: lineId } : {}),
      };
      const held = new Set([...leadHandleKeys(repeatOf), ...(contact ? contactHandleKeys(contact) : [])]);
      const isNew = (value: string) => {
        const keys = handleKeys(value);
        return keys.length === 0 ? !(repeatOf?.contact_info ?? "").includes(value) : keys.some((key) => !held.has(key));
      };
      const given = [
        emailOk && !("email" in fill) && isNew(email) ? `email ${email}` : "",
        phone && isNew(phone) ? `phone ${phone}` : "",
        line && !("line_id" in fill) && (!lineIdKey(line) || lineIdKey(line) !== lineIdKey(repeatOf.line_id ?? ""))
          ? `LINE ID ${line}`
          : "",
      ].filter(Boolean);
      const asName = name.trim().toLowerCase() === (repeatOf.name ?? "").trim().toLowerCase() ? "" : ` as ${name}`;
      if (contact && Object.keys(fill).length > 0) {
        // Another contact may hold what was given, and then it is refused there. The history
        // line names it instead, so it is on the record either way.
        const wrote = await updateContact(contact.contact_id, fill, "the owner form")
          .then(() => true)
          .catch(() => false);
        if (!wrote) {
          if (fill.email) given.push(`email ${fill.email}`);
          if (fill.line_id) given.push(`LINE ID ${fill.line_id}`);
        }
      }
      await updateOwnerLead(
        leadId,
        { last_contact_date: receivedOn, ...reply, ...(contact ? {} : fill) },
        "the owner form",
        `Website form again from ${page}${asName}, ${listed === "Yes" ? "listed" : "not listed"}, ` +
          `${bedrooms} bed ${propertyType}, ${area}.` +
          (given.length > 0 ? ` Gave ${given.join(", ")}.` : "") +
          (detailLine ? ` ${detailLine}` : "") +
          ` In their words: ${message || "(no message)"}`,
      );
    } else {
      // The email and the LINE ID have fields of their own; the cell keeps the phone, and a
      // LINE box answer that is not a LINE ID, as written.
      const contactInfo = [phone ? `phone: ${phone}` : "", line && !lineId ? `LINE: ${line}` : ""]
        .filter(Boolean)
        .join("; ");
      const channels = [emailOk ? "email" : "", phone ? "phone" : "", line ? "LINE" : ""].filter(Boolean);
      const notes = [
        `Website form, wrote in ${wroteIn}, from ${page}.`,
        `Listed: ${listed}.`,
        listed === "Yes" ? `With an agency: ${agency || "not answered"}.` : "",
        `Bedrooms: ${bedrooms}.`,
        detailLine,
        listingUrl ? `Listing: ${listingUrl}.` : "No listing link given.",
        "Full enquiry: owner-inquiries/ in the CRM folder, under this lead ID.",
        message ? `In their words: ${message}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      leadId = await addOwnerLeadFromForm(
        {
          name,
          property_type: PROPERTY_TYPES[propertyType] ?? propertyType,
          area,
          units: unitsCell(details.units) || "1",
          // What they asked for, in the CRM's own codes, when they said. Blank otherwise.
          ...(entryAskOf(details) ? { entry_ask: entryAskOf(details) } : {}),
          contact_channel: channels.join("; "),
          contact_info: contactInfo,
          // Only when given, so a row is never written a column the file may not have yet.
          ...(emailOk ? { email } : {}),
          ...(lineId ? { line_id: lineId } : {}),
          // A link we sent one owner is tagged utm_medium=outreach (the CRM README's UTM
          // scheme), so a form that follows our message stays an outbound lead.
          origin: attribution.utm_medium.toLowerCase() === "outreach" ? "outbound" : "inbound",
          source: "website-form",
          stage: "new",
          next_action: "Reply within two working days, in the language they wrote in",
          next_action_date: twoWorkingDaysFrom(receivedOn),
          notes,
          history: `${receivedOn}: Website form enquiry received from ${page} (the owner form)`,
          received_date: receivedOn,
          icp_suggested: icp,
          utm_source: attribution.utm_source,
          utm_medium: attribution.utm_medium,
          utm_campaign: attribution.utm_campaign,
          referrer: attribution.referrer,
        },
        page,
      );

      const inquiry: OwnerInquiry = {
        lead_id: leadId,
        received_on: receivedOn,
        received_at: new Date().toISOString(),
        name,
        email,
        phone,
        line,
        wrote_in: wroteIn,
        form_page: page,
        listed,
        agency: listed === "Yes" ? agency : "",
        listing_url: listingUrl,
        bedrooms,
        property_type: propertyType,
        area,
        message,
        details,
        icp_suggested: icp,
        attribution,
      };
      try {
        await writeOwnerInquiry(inquiry);
      } catch (error) {
        recordProblem = `Lead row ${leadId} was written, but its enquiry record was not: ${
          error instanceof Error ? error.message : "unknown error"
        }`;
        console.error("[contact] owner inquiry record not written", error);
      }
    }
  } catch (error) {
    recordProblem = `${leadId ? `Lead ${leadId}` : "The lead row"} could not be written: ${
      error instanceof Error ? error.message : "unknown error"
    }`;
    console.error("[contact] lead not recorded", error);
  }

  const source = [
    attribution.utm_source,
    attribution.utm_medium,
    attribution.utm_campaign,
  ]
    .filter(Boolean)
    .join(" / ");

  // NOT RECORDED is kept for an enquiry with no row at all, the one somebody has to log by
  // hand. A lead whose row exists but whose enquiry record or history line did not save is
  // named by its id instead, so following the email can never add the same owner twice.
  const unrecorded = recordProblem !== null && !leadId;

  const rows: [string, string][] = [
    ...(recordProblem
      ? ([[unrecorded ? "NOT RECORDED" : "Record incomplete", recordProblem]] as [string, string][])
      : []),
    ["Lead", leadId ? (repeatOf ? `${leadId}, a repeat enquiry` : `${leadId}, new`) : "none"],
    ["Name", name],
    ["ICP", icp],
    ["Email", email || "not given"],
    ["Phone", phone || "not given"],
    ["LINE ID", line || "not given"],
    ["Listed now", listed || "not answered"],
    ["With an agency", listed === "Yes" ? agency || "not answered" : "n/a"],
    ["Listing link", listingUrl || "not given"],
    ["Bedrooms", bedrooms || "not selected"],
    ["Property type", propertyType || "not selected"],
    ["Neighbourhood", area || "not selected"],
    ...detailRows(details),
    ["Wrote in", wroteIn],
    ["Form page", page],
    ["Campaign", source || "none"],
    ["Referrer", attribution.referrer || "none or this site"],
  ];

  const { html, text } = notificationBody(
    `New enquiry from ${SITE_NAME}.com`,
    rows,
    message || "(no message)",
  );

  const subject = unrecorded
    ? `NOT RECORDED, website enquiry: ${name} (${icp}${propertyType ? `, ${propertyType}` : ""})`
    : `Website enquiry ${leadId}${repeatOf ? ", repeat" : ""}: ${name} (${icp}${
        propertyType ? `, ${propertyType}` : ""
      })${recordProblem ? ", record incomplete" : ""}`;

  let sent = false;
  if (MAIL_CONFIGURED) {
    sent = await sendMail({
      subject,
      html,
      text,
      replyTo: emailOk ? email : undefined,
    });
  } else {
    // Missing configuration is our fault, not the visitor's. A recorded lead is still in the
    // CRM; an unrecorded one falls through to the error below, which points them at the
    // mailbox directly.
    console.error("[contact] no mail transport configured, nobody was notified");
  }

  if (!sent) {
    // Recorded but nobody told is still a lead in the CRM; not recorded and nobody told is
    // the only case where the honest answer is that it did not go.
    if (unrecorded) {
      return NextResponse.json(
        { error: `Sending failed. Please email us at ${CONTACT_EMAIL}.` },
        { status: 502 },
      );
    }
    console.error(`[contact] ${leadId} is recorded but no notification was sent`);
  }

  // Only for a lead that is in the CRM, and after the answer has gone: the page neither waits
  // for it nor hears that it failed.
  if (leadId && emailOk) after(() => acknowledge({ reader: "owner", locale: wroteIn, email }));

  return NextResponse.json({ ok: true });
}
