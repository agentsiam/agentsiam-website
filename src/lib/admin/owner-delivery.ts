/**
 * Putting a renter's requirement to the owners in the property pool, by hand.
 *
 * Stage 1 of the design in agentsiam-consulting, as-work/2026-11-22-owner-delivery/: a person
 * sends every message, from their own LINE, Facebook or email, and the admin prepares the
 * message and records what was done. Nothing here sends anything.
 *
 * Three rules from the record shape it. Decision 92: the owner is shown the requirement, and
 * the renter's name and contact cross only once that owner has accepted the introduction
 * terms, never waived. Decision 94: an open requirement is put to every matching property at
 * once, and "matching" means the required fields of the inquiry form. And the fee is read
 * from the price book at the moment the message is written, never restated here.
 *
 * Pure functions only, so the page and the API can share them and a test can call them.
 */

import { getDictionary } from "@/i18n";
import { DATE_FLEXIBILITY } from "@/lib/stay-request";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { datesAsWritten } from "@/lib/stay-request-record";
import { CONTACT_CHANNELS, LICENCES, POOL_KINDS, WALKABLE } from "./types";
import type { Candidate, Inquiry, Lead, PoolProperty } from "./types";

export type OwnerLanguage = "th" | "en";

/* ---------------------------------------------------------------------------------------
 * The fee, from the price book.
 * ------------------------------------------------------------------------------------- */

export type IntroductionFee = { ratePct: number; cap: string };

/**
 * `rate_pct` and `cap` from the `renter_introduction` block of price-book.md, and only while
 * that block says `status: agreed`. Null otherwise, and the screen then says the fee could
 * not be read rather than writing a message without it or with a remembered figure.
 */
export function introductionFee(priceBook: string): IntroductionFee | null {
  const start = priceBook.search(/^\s{2}renter_introduction:\s*$/m);
  if (start < 0) return null;
  const rest = priceBook.slice(start);
  const lines = rest.split("\n");
  const block: string[] = [lines[0]];
  for (const line of lines.slice(1)) {
    // The next sibling key at the same indent ends the block.
    if (/^\s{2}[a-z_]+:\s*$/.test(line)) break;
    block.push(line);
  }
  const text = block.join("\n");
  const field = (name: string) =>
    text.match(new RegExp(`^\\s{4}${name}:\\s*(.+?)\\s*(?:#.*)?$`, "m"))?.[1] ?? "";
  if (field("status") !== "agreed") return null;
  const ratePct = Number(field("rate_pct"));
  const cap = field("cap");
  if (!Number.isFinite(ratePct) || ratePct <= 0 || !cap) return null;
  return { ratePct, cap };
}

/** The cap in Thai, for the one value the price book uses today. Any other wording is left
 * in English and flagged on screen, because a fee cap is not something to machine-translate. */
const CAP_IN_THAI: Record<string, string> = { "one month's rent": "ค่าเช่าหนึ่งเดือน" };

/* ---------------------------------------------------------------------------------------
 * What the renter asked for, from the inquiry record when there is one.
 * ------------------------------------------------------------------------------------- */

/**
 * A requirement in one shape whether it came through the form or was typed into the lead
 * row by hand. A hand-entered lead has no inquiry record, so most fields are blank, its
 * dates are whatever the row says, and it has no consent on record. A form lead's dates,
 * nights, guests and area come from its row instead wherever a person has changed the row
 * since the form wrote it.
 */
export type Requirement = {
  fromForm: boolean;
  checkIn: string;
  checkOut: string;
  nights: string;
  datesAsTyped: string;
  flexibility: string;
  adults: number | null;
  children: number;
  guestsAsTyped: string;
  area: string;
  bedroomsMinimum: string;
  pets: string;
  petsCount: number | null;
  petsSpecies: string;
  smoking: string;
  mustHaves: string[];
  replyLanguage: string;
  consent: "yes" | "no" | "not recorded";
  repeatOf: string;
};

/*
 * Stored values, read for what they are. The inquiry record is written by the form, but also
 * through the agent API and by hand, and one field of the wrong type, a number where the form
 * writes text, took the lead page down at the first string method called on it.
 */

/** Text as stored: a string as it is, a finite number written out, anything else blank. */
function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

/** A count as stored: a whole number from zero up, as a number or in digits; else null. */
function countOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isInteger(value) && value >= 0 ? value : null;
  if (typeof value === "string" && /^\s*\d+\s*$/.test(value)) return Number(value);
  return null;
}

/** The text entries of a stored list, and no entries when it is not a list. */
function textsOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

/**
 * The stay as the form writes it into the row, "2027-01-05 to 2027-02-28 (month only)", with
 * the dates changed or the bracket changed or gone; null for anything else. A bracket that is
 * not one of the form's own flexibility answers is left out rather than read as one, because
 * a row's brackets are where people write notes, and a note must not reach an owner.
 */
function stayFromRow(
  text: string,
): { checkIn: string; checkOut: string; nights: number; flexibility: string } | null {
  const match = text.match(
    /^(\d{4}-\d{2}-\d{2})\s*(?:to|-)\s*(\d{4}-\d{2}-\d{2})\s*(?:\(([^()]*)\))?$/i,
  );
  if (!match) return null;
  const [, checkIn, checkOut, bracket] = match;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  // Some engines read 2027-02-30 as a day in March. A date that does not exist is not read.
  const real = (time: number, iso: string) =>
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso;
  if (!real(start, checkIn) || !real(end, checkOut) || end <= start) return null;
  const said = bracket?.trim().toLowerCase() ?? "";
  const flexibility = !said
    ? "exact"
    : (DATE_FLEXIBILITY as readonly string[]).includes(said)
      ? said
      : "";
  return { checkIn, checkOut, nights: Math.round((end - start) / 86_400_000), flexibility };
}

export function requirementOf(lead: Lead, inquiry: Inquiry | null): Requirement {
  if (!inquiry) {
    return {
      fromForm: false,
      checkIn: "",
      checkOut: "",
      nights: textOf(lead.nights),
      datesAsTyped: textOf(lead.dates_requested),
      flexibility: "",
      adults: null,
      children: 0,
      guestsAsTyped: textOf(lead.guests),
      area: textOf(lead.area_wanted),
      bedroomsMinimum: "",
      pets: "",
      petsCount: null,
      petsSpecies: "",
      smoking: "",
      mustHaves: [],
      replyLanguage: "",
      consent: "not recorded",
      repeatOf: "",
    };
  }
  // The lead row can be edited in the admin and the enquiry record cannot, so where the row
  // no longer says what the request form wrote into it, a person has changed it since, and
  // the row is what the messages and the ranking go by. Before this, a renter's new dates
  // were put right on the row and the owners were still asked about the old ones. A blank
  // row cell changes nothing: it is more often a cell nobody filled than one emptied.
  const row = {
    dates: textOf(lead.dates_requested).trim(),
    nights: textOf(lead.nights).trim(),
    guests: textOf(lead.guests).trim(),
    area: textOf(lead.area_wanted).trim(),
  };
  const formNights = countOf(inquiry.nights);
  const formAdults = countOf(inquiry.adults);
  const formChildren = countOf(inquiry.children) ?? 0;

  let checkIn = textOf(inquiry.check_in);
  let checkOut = textOf(inquiry.check_out);
  let flexibility = textOf(inquiry.date_flexibility);
  let datesAsTyped = "";
  let nights = row.nights || (formNights === null ? "" : String(formNights));
  if (row.dates && row.dates !== datesAsWritten(inquiry).trim()) {
    const stay = stayFromRow(row.dates);
    if (stay) {
      ({ checkIn, checkOut, flexibility } = stay);
      // New dates under the old number of nights: the dates decide. A number of nights the
      // person changed as well is theirs to keep.
      if (!row.nights || row.nights === String(formNights)) nights = String(stay.nights);
    } else {
      checkIn = "";
      checkOut = "";
      flexibility = "";
      datesAsTyped = row.dates;
    }
  }

  // The form writes the row's guests as adults and children added up.
  const guestsChanged =
    row.guests !== "" && (formAdults === null || row.guests !== String(formAdults + formChildren));

  return {
    fromForm: true,
    checkIn,
    checkOut,
    nights,
    datesAsTyped,
    flexibility,
    adults: guestsChanged ? null : formAdults,
    children: guestsChanged ? 0 : formChildren,
    guestsAsTyped: guestsChanged ? row.guests : "",
    area: row.area || textOf(inquiry.area_wanted),
    bedroomsMinimum: textOf(inquiry.bedrooms_minimum).trim(),
    pets: textOf(inquiry.pets),
    petsCount: countOf(inquiry.pets_count),
    petsSpecies: textOf(inquiry.pets_species),
    smoking: textOf(inquiry.smoking),
    mustHaves: textsOf(inquiry.must_haves),
    replyLanguage: textOf(inquiry.reply_language),
    consent: inquiry.consent_to_pass_to_owner === "yes" ? "yes" : "no",
    repeatOf: textOf(inquiry.repeat_of),
  };
}

/* ---------------------------------------------------------------------------------------
 * Matching the pool against the requirement.
 * ------------------------------------------------------------------------------------- */

export type PoolMatch = {
  property: PoolProperty;
  /** Why it fits and why it may not, in words, for the person deciding whether to ask. */
  fits: string[];
  misses: string[];
  /** The candidate on this lead's shortlist that is this property, if there is one. */
  candidate: Candidate | null;
  termsAgreed: boolean;
  /** Who pays the introduction fee for this house, from the pool row's `fee_paid_by`. */
  feePaidBy: FeePaidBy;
  /** Earlier leads, from a repeat, where this property was already asked. */
  askedForEarlier: { leadId: string; askedOn: string }[];
};

function firstNumber(value: string): number | null {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : null;
}

function sameArea(wanted: string, theirs: string): boolean {
  const a = wanted.trim().toLowerCase();
  const b = theirs.trim().toLowerCase();
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a);
}

/**
 * Every pool property, sorted fits first, each with its reasons.
 *
 * Only the two required fields a pool row can be checked against decide a fit: the area,
 * where "Any" fits everything, and the bedroom minimum. Dates cannot be checked, because
 * availability is what asking the owner finds out. Nothing is hidden: a property that misses
 * on bedrooms is still listed under the ones that fit, because the pool is seven rows and the
 * person asking knows things the row does not.
 */
export function matchPool(
  requirement: Requirement,
  properties: PoolProperty[],
  shortlist: Candidate[],
  earlier: { leadId: string; candidates: Candidate[] }[],
): PoolMatch[] {
  const matches = properties.map((property): PoolMatch => {
    const fits: string[] = [];
    const misses: string[] = [];

    const area = requirement.area.trim();
    if (!area || area.toLowerCase() === "any") fits.push("any area is fine");
    else if (sameArea(area, property.area)) fits.push(`in ${property.area}`);
    else misses.push(`in ${property.area || "an area not recorded"}, asked for ${area}`);

    const minimum = firstNumber(requirement.bedroomsMinimum);
    const theirs = firstNumber(property.bedrooms);
    if (minimum === null) {
      // A hand-entered lead, or none given: nothing to check.
    } else if (theirs === null) misses.push("bedrooms not recorded");
    else if (theirs >= minimum) fits.push(`${theirs} ${theirs === 1 ? "bedroom" : "bedrooms"}`);
    else {
      misses.push(
        `${theirs} ${theirs === 1 ? "bedroom" : "bedrooms"}, asked for ${requirement.bedroomsMinimum}`,
      );
    }

    if (/^not available/i.test(property.status.trim())) {
      misses.push(`pool status: ${property.status}`);
    }

    const candidate =
      shortlist.find((entry) => entry.property_id === property.property_id) ?? null;

    const askedForEarlier = earlier.flatMap(({ leadId, candidates }) =>
      candidates
        .filter((entry) => entry.property_id === property.property_id && entry.asked_on)
        .map((entry) => ({ leadId, askedOn: entry.asked_on })),
    );

    return {
      property,
      fits,
      misses,
      candidate,
      termsAgreed: property.g2_terms_agreed.trim().toLowerCase() === "yes",
      feePaidBy: feePaidBy(property),
      askedForEarlier,
    };
  });

  return matches.sort((a, b) => a.misses.length - b.misses.length);
}

/**
 * Who pays the introduction fee, from the pool row's `fee_paid_by` column: `owner`, the
 * standard terms, or `renter`, the renter-paid alternative in the price book's
 * `renter_introduction.renter_paid_collection`. Anything else, a blank cell or a row written
 * before the column existed, reads as `owner`, the column's default.
 */
export type FeePaidBy = "owner" | "renter";

export function feePaidBy(property: Pick<PoolProperty, "fee_paid_by">): FeePaidBy {
  return (property.fee_paid_by ?? "").trim().toLowerCase() === "renter" ? "renter" : "owner";
}

/* ---------------------------------------------------------------------------------------
 * The two messages.
 * ------------------------------------------------------------------------------------- */

/** DD/MM/YYYY, the form dates are written in to a person. */
function dmy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/**
 * Whether the owner is written to by email. Only when email is the one channel the pool row
 * names: an owner found on LINE, Facebook or WhatsApp is answered in that chat, and a row
 * naming several channels is most likely being worked in one of the chats.
 */
export function isEmailChannel(channel: string): boolean {
  const channels = channel
    .split(/[;,]/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return channels.length === 1 && channels[0] === "email";
}

/**
 * The sign-off, by channel. Paul, 01/12/2026: on a chat the owner already replies where we
 * wrote to them, so an email address and a website there are noise. An email signs off with
 * both, because a letter without them has nowhere to go back to.
 */
function signOff(channel: string): string[] {
  return isEmailChannel(channel) ? ["", "AgentSiam", "www.agentsiam.com | hi@agentsiam.com"] : [];
}

/**
 * The three owner messages follow the order service-model.md sets for S7: the owner is shown
 * the requirement first, accepts the introduction terms next, and receives the renter's
 * contact only after that. Each message is sent at its own moment and carries only what that
 * moment needs.
 *
 * Paul, 01/12/2026: the fee does not belong in the first message. An owner who has not yet
 * said the house is free has no reason to read about 15%, and leading with it reads as a
 * sales pitch to a stranger.
 *
 * The Thai is Paul's reviewed copy of 01/12/2026, written in as given. It uses ครับ and ผม,
 * which suits Paul as the sender and not everyone. The English is a draft with no review.
 */

/**
 * The name as an owner should read it. Pool names carry our own notes in brackets, such as
 * "(the post gives no name)" or "(building name from the sign in Nils's screenshot)", which
 * are for us and must never reach the owner. Everything in brackets goes; the rest stays. A
 * bracket that is never closed is a note whose end was lost, so everything from it to the
 * end of the name goes too, rather than the note reaching the owner.
 */
/**
 * The house's name as its owner knows it: `owner_property_name` when the pool records one,
 * otherwise `name`, which for a house not yet given an AgentSiam name is the name it was found
 * under. Brackets go either way, as ownerFacingName says.
 */
export function ownerNameOf(row: { name: string; owner_property_name?: string }): string {
  return ownerFacingName((row.owner_property_name ?? "").trim() || row.name);
}

export function ownerFacingName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\([\s\S]*$/, "")
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/,$/, "");
}

/**
 * The first message: the requirement and the question, nothing else. No fee, no renter name
 * or contact, no budget. The budget is left out on purpose (opinion, not a recorded rule): an
 * owner asked "what would the total be" and told the renter's ceiling answers with the
 * ceiling.
 */
export function askOwnerMessage(
  requirement: Requirement,
  propertyName: string,
  channel: string,
  language: OwnerLanguage,
): string {
  const labels = stayRequestLabels(getDictionary(language));
  const lines: string[] = [];
  const th = language === "th";
  propertyName = ownerFacingName(propertyName);
  // The form's labels are written to start a line on screen. Inside a sentence the English
  // ones read better lower case; Thai has no case.
  const inline = (label: string) => (th ? label : label.charAt(0).toLowerCase() + label.slice(1));

  lines.push(
    th
      ? `สวัสดีครับ ผมติดต่อจาก AgentSiam บริษัทบริหารที่พักในเชียงใหม่ (www.agentsiam.com) ขณะนี้เรามีผู้เช่าที่กำลังมองหาที่พัก และคิดว่า ${propertyName} น่าจะเหมาะกับความต้องการของผู้เช่าครับ`
      : `Hello, I'm writing from AgentSiam, a holiday rental company in Chiang Mai (www.agentsiam.com). We have a renter looking for a home, and we think ${propertyName} could suit them.`,
  );
  lines.push("");

  // Dates.
  if (requirement.checkIn && requirement.checkOut) {
    // Paul's reviewed Thai, 01/12/2026, for "a few days either way". "Month only" keeps the
    // request form's own label, which the review did not cover.
    const flexible = requirement.flexibility && requirement.flexibility !== "exact";
    const flex = !flexible
      ? ""
      : requirement.flexibility === "a few days either way"
        ? th
          ? ", สามารถเลื่อนวันได้ไม่กี่วัน"
          : ", flexible by a few days"
        : `, ${inline(labels.flexibility[requirement.flexibility as keyof typeof labels.flexibility] ?? requirement.flexibility)}`;
    lines.push(
      th
        ? `- วันที่เข้าพัก: ${dmy(requirement.checkIn)} ถึง ${dmy(requirement.checkOut)} (${requirement.nights} คืน)${flex}`
        : `- Dates: ${dmy(requirement.checkIn)} to ${dmy(requirement.checkOut)} (${requirement.nights} ${requirement.nights === "1" ? "night" : "nights"})${flex}`,
    );
  } else if (requirement.datesAsTyped) {
    lines.push(th ? `- วันที่เข้าพัก: ${requirement.datesAsTyped}` : `- Dates: ${requirement.datesAsTyped}`);
  }

  // Guests.
  if (requirement.adults !== null) {
    const kids = requirement.children > 0;
    lines.push(
      th
        ? `- จำนวนผู้เข้าพัก: ผู้ใหญ่ ${requirement.adults} คน${kids ? ` เด็ก ${requirement.children} คน` : ""}`
        : `- Guests: ${requirement.adults} ${requirement.adults === 1 ? "adult" : "adults"}${
            kids ? `, ${requirement.children} ${requirement.children === 1 ? "child" : "children"}` : ""
          }`,
    );
  } else if (requirement.guestsAsTyped) {
    lines.push(th ? `- จำนวนผู้เข้าพัก: ${requirement.guestsAsTyped} คน` : `- Guests: ${requirement.guestsAsTyped}`);
  }

  // Bedrooms.
  if (requirement.bedroomsMinimum) {
    const plus = requirement.bedroomsMinimum.endsWith("+");
    const n = requirement.bedroomsMinimum.replace("+", "");
    lines.push(
      th
        ? plus
          ? `- จำนวนห้องนอน: ${n} ห้องขึ้นไป`
          : `- จำนวนห้องนอน: อย่างน้อย ${n} ห้อง`
        : `- Bedrooms: ${n} or more`,
    );
  }

  // Pets, only when they answered.
  if (requirement.pets && requirement.pets !== "none") {
    // A value the form never offers is written as stored, never as "undefined".
    const kind =
      requirement.pets === "other"
        ? requirement.petsSpecies || labels.pets.other
        : (labels.pets[requirement.pets as keyof typeof labels.pets] ?? requirement.pets);
    const count = requirement.petsCount ?? 1;
    lines.push(th ? `- สัตว์เลี้ยง: ${kind} ${count} ตัว` : `- Pets: ${count} ${inline(kind)}`);
  } else if (requirement.pets === "none") {
    lines.push(th ? `- สัตว์เลี้ยง: ${labels.pets.none}` : `- Pets: ${labels.pets.none}`);
  }

  if (requirement.smoking) {
    const smoking =
      labels.smoking[requirement.smoking as keyof typeof labels.smoking] ?? requirement.smoking;
    lines.push(th ? `- การสูบบุหรี่: ${smoking}` : `- Smoking: ${smoking}`);
  }

  if (requirement.mustHaves.length > 0) {
    const wants = requirement.mustHaves.map(
      (want) => inline(labels.mustHaves[want as keyof typeof labels.mustHaves] ?? want),
    );
    lines.push(
      th ? `- สิ่งอำนวยความสะดวกที่ต้องมี: ${wants.join(", ")}` : `- Must have: ${wants.join(", ")}`,
    );
  }

  lines.push("");
  lines.push(
    th
      ? `ไม่ทราบว่าช่วงวันดังกล่าว ${propertyName} ยังว่างอยู่หรือไม่ครับ และราคารวมสำหรับการเข้าพักทั้งหมดเป็นเท่าใดครับ`
      : `Is ${propertyName} free for those dates, and what would the total be for the whole stay?`,
  );
  lines.push(...signOff(channel));
  return lines.join("\n");
}

/**
 * The second message: the introduction terms. Offered only to an owner who has not accepted
 * them, and sent only once that owner has said the house is free. The rate and the cap are
 * read from the price book at the moment it is written, never restated here; null when the
 * price book cannot be read, and the screen then says so rather than sending a remembered
 * figure.
 */
export function termsMessage(
  fee: IntroductionFee | null,
  channel: string,
  language: OwnerLanguage,
  paidBy: FeePaidBy = "owner",
): string | null {
  if (!fee) return null;
  const th = language === "th";
  const cap = th ? (CAP_IN_THAI[fee.cap] ?? fee.cap) : fee.cap;
  // Renter-paid: the renter pays the fee on top of the rent, AgentSiam collects the whole rent
  // and pays the owner theirs in full. The owner is told they pay nothing and get their full
  // rent; the renter's fee is not theirs to know and is not mentioned. This Thai is NOT yet
  // reviewed by Paul and must be before it ships.
  const feeLine =
    paidBy === "renter"
      ? th
        ? "สำหรับการเช่าครั้งนี้ ท่านไม่ต้องจ่ายค่าบริการใด ๆ ให้เรา และจะได้รับค่าเช่าเต็มจำนวนจาก AgentSiam ครับ"
        : "There is no fee for you on this let: you pay us nothing, and you receive your full rent from AgentSiam."
      : th
        ? `ค่าแนะนำคือ ${fee.ratePct}% ของค่าเช่าสำหรับการเช่าครั้งนี้ โดยไม่เกิน${cap} ท่านจะชำระค่าแนะนำเฉพาะเมื่อการเช่าเกิดขึ้นจริงเท่านั้น และผู้เช่าไม่ต้องชำระค่าใช้จ่ายใด ๆ ให้แก่เราครับ`
        : `The fee is ${fee.ratePct}% of the rent for this let, never more than ${cap}. You pay it only if the let goes ahead, and the renter pays us nothing.`;
  // Paul's reviewed Thai, 01/12/2026. "ในแชตนี้" is the review's; on email it becomes
  // "ทางอีเมลนี้", which the review did not cover.
  const replyHere = isEmailChannel(channel) ? "ทางอีเมลนี้" : "ในแชตนี้";
  const lines = [
    th
      ? "ขอบคุณครับ ก่อนที่เราจะส่งข้อมูลผู้เช่าให้ท่าน เราขอแจ้งเงื่อนไขการแนะนำผู้เช่าก่อนครับ"
      : "Thank you. Before we pass you the renter's details, here are our introduction terms.",
    feeLine,
    th
      ? `หากท่านตกลงตามเงื่อนไขข้างต้น กรุณาตอบกลับ${replyHere}ได้เลยครับ แล้วเราจะส่งชื่อและช่องทางติดต่อของผู้เช่าให้ทันทีครับ`
      : "If you agree, just reply here and we will send you the renter's name and contact straight away.",
    ...signOff(channel),
  ];
  return lines.join("\n");
}

/** The language name for the third message, so the owner knows how to write to them. */
const LANGUAGE_NAMES: Record<OwnerLanguage, Record<string, string>> = {
  en: { en: "English", th: "Thai", zh: "Chinese" },
  th: { en: "ภาษาอังกฤษ", th: "ภาษาไทย", zh: "ภาษาจีน" },
};

/**
 * The third message: who the renter is and how to reach them. Only offered once the owner
 * has accepted the terms and the renter consented. The contact is pasted in by the person
 * sending it, from the request email in hi@agentsiam.com, because the site does not hold it.
 */
export function renterDetailsMessage(
  requirement: Requirement,
  renterName: string,
  contact: string,
  channel: string,
  language: OwnerLanguage,
): string {
  const th = language === "th";
  const dates =
    requirement.checkIn && requirement.checkOut
      ? `${dmy(requirement.checkIn)} ${th ? "ถึง" : "to"} ${dmy(requirement.checkOut)}`
      : requirement.datesAsTyped;
  const lines = [
    th
      ? `ขอบคุณที่ตกลงครับ นี่คือข้อมูลผู้เช่าสำหรับการเข้าพักวันที่ ${dates}`
      : `Thank you for agreeing. The renter for ${dates}:`,
    th ? `ชื่อ: ${renterName}` : `Name: ${renterName}`,
    th ? `ช่องทางติดต่อ: ${contact}` : `Contact: ${contact}`,
  ];
  const reply = LANGUAGE_NAMES[language][requirement.replyLanguage];
  if (reply) {
    lines.push(th ? `ผู้เช่าสะดวกสื่อสารเป็น${reply}` : `They would like to be answered in ${reply}.`);
  }
  lines.push(...signOff(channel));
  return lines.join("\n");
}

/* ---------------------------------------------------------------------------------------
 * A pool row as a shortlist candidate.
 * ------------------------------------------------------------------------------------- */

/** The admin's own lists, so a value added there is recognised here too. */
const ALLOWED: Record<"channel" | "pool" | "walkable" | "licence", string[]> = {
  channel: [...CONTACT_CHANNELS],
  pool: [...POOL_KINDS],
  walkable: [...WALKABLE],
  licence: [...LICENCES],
};

/** The first value the admin recognises, case-insensitively, or the fallback. Pool rows are
 * typed by hand, so "phone; Facebook" has to become "phone" rather than fail a save. */
function recognised(value: string, allowed: string[], fallback: string): string {
  for (const part of value.split(/[;,/]/)) {
    const hit = allowed.find((item) => item.toLowerCase() === part.trim().toLowerCase());
    if (hit) return hit;
  }
  return fallback;
}

export function candidateFromPool(property: PoolProperty): Partial<Candidate> {
  return {
    property_id: property.property_id,
    property_name: property.name,
    source_link: /^https?:\/\//.test(property.source.trim()) ? property.source.trim() : "",
    contact_channel: recognised(property.contact_channel, ALLOWED.channel, ""),
    contact_handle: property.contact_handle,
    area: property.area,
    map_link: property.map_link,
    bedrooms: property.bedrooms,
    bed_set_up: property.bed_setup,
    pool: recognised(property.pool, ALLOWED.pool, ""),
    walkable: recognised(property.walkable, ALLOWED.walkable, ""),
    licence: recognised(property.short_stay_licence, ALLOWED.licence, "unknown"),
    notes: `Added from the property pool, ${property.property_id}.`,
  };
}
