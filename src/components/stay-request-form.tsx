"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LineFollowPanel } from "./line-cta";
import type { Locale } from "@/i18n/config";
import { trackEvent } from "@/lib/analytics";
import { AREAS } from "@/lib/areas";
import { CONTACT_EMAIL, EMAIL_PATTERN } from "@/lib/site";
import {
  BEDROOM_MINIMUMS,
  BUDGET_UNITS,
  CONTACT_KINDS,
  CURRENCIES,
  DATE_FLEXIBILITY,
  FORM_PARTY,
  FOUND_VIA,
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_PETS,
  MUST_HAVES,
  OUT_OF_TOWN_AREAS,
  PETS,
  SMOKING,
  nightsBetween,
  type BudgetUnit,
  type ContactKind,
  type DateFlexibility,
  type FormParty,
  type FoundVia,
  type MustHave,
  type Pets,
  type Smoking,
} from "@/lib/stay-request";

/**
 * The renter request form: the monthly-stay page, and every property page that is listed
 * for enquiry rather than bookable.
 *
 * It asks in fixed choices what renters are already telling us in prose. The lead file
 * carries "about 2026-12-21 (start flexible)" in a dates cell and a paragraph of must-haves
 * inside a requirements cell, which is information given and then made unmatchable against
 * the property pool. A select and eight choices are the whole fix.
 *
 * WHAT IS REQUIRED IS DELIBERATELY SHORT: a name, one way to reach them, the dates, and how
 * they found us. Everything else is offered and optional, and the answers that only some
 * renters have, pets, smoking, a vehicle in town, sit behind one disclosure rather than in
 * front of everyone.
 *
 * THREE SCREENS, CONTACT LAST. The stay, then the house, then how we reach you. The form
 * used to open on name and contact details, which is the largest ask on it, before the
 * renter had said anything about what they wanted. Every screen stays mounted and is only
 * hidden, so an answer survives Back, and FormData still reads all three at the end. Each
 * screen is checked on Continue rather than by the browser on submit, because a browser
 * cannot focus a required field it has been told is hidden.
 *
 * ANSWERS THAT FOLLOW FROM OTHER ANSWERS ARE FILLED IN, NEVER LOCKED, AND NEVER OVER
 * SOMETHING THE RENTER CHANGED BY HAND:
 *
 *   Who is coming follows the head count where the count settles it: one adult is "just
 *   me", any child is "a family", three adults or more is "a group". Two adults is a couple
 *   or two friends, so it is left to them. Picking who is coming sets the count the other
 *   way round.
 *
 *   The bedroom minimum follows who is coming. It defaulted to two for everyone, which hid
 *   one-bedroom houses from a renter travelling alone.
 *
 *   The budget's unit follows the length of the stay: under 28 nights per night, otherwise
 *   per month. It defaulted to per month for a weekend.
 *
 *   A vehicle matters in Mae Rim, Hang Dong and San Sai and barely in town, so it is asked
 *   in the open for those three and behind the disclosure for the rest.
 *
 *   The dates, the head count and the property arrive from the search the renter already
 *   ran, when the link that brought them here carried it.
 *
 * Working remotely is not a kind of party, since a family can work remotely too. It is a
 * tick that turns on fast wifi and a desk, which is what matching on it ever meant. The
 * record still accepts "remote worker" as a party, for the leads that already carry it.
 *
 * Labels arrive as props rather than the dictionary, because this is a client component and
 * serialising 700 keys to the browser so that forty can be read is what the home page and
 * the local guide were fixed for. `stayRequestLabels` in src/lib/stay-request-copy.ts
 * builds them.
 */
export type StayRequestLabels = {
  name: string;
  contactTitle: string;
  contactPick: string;
  contactKinds: Record<ContactKind, string>;
  contactExamples: Record<ContactKind, string>;
  contactMissing: string;
  emailIncomplete: string;
  replyLanguage: string;
  answerInline: string;
  languages: Record<Locale, string>;
  optional: string;
  stepOf: string;
  steps: [string, string, string];
  continueLabel: string;
  back: string;
  area: string;
  areaAny: string;
  checkIn: string;
  checkOut: string;
  flexLabel: string;
  datesInline: string;
  flexibility: Record<DateFlexibility, string>;
  monthStart: string;
  monthLength: string;
  monthOne: string;
  monthsN: string;
  datesMissing: string;
  datesPast: string;
  datesOrder: string;
  guests: string;
  adults: string;
  children: string;
  childN: string;
  ageUnderOne: string;
  bedroomsMin: string;
  budget: string;
  budgetHint: string;
  budgetUnit: string;
  budgetUnits: Record<BudgetUnit, string>;
  budgetCurrency: string;
  mustHavesTitle: string;
  mustHaves: Record<MustHave, string>;
  moreTitle: string;
  moreHint: string;
  partyLabel: string;
  party: Record<FormParty, string>;
  remote: string;
  remoteHint: string;
  vehicle: string;
  yes: string;
  no: string;
  petsLabel: string;
  pets: Record<Pets, string>;
  petsCount: string;
  petsSpecies: string;
  smokingLabel: string;
  smoking: Record<Smoking, string>;
  notSaid: string;
  notes: string;
  notesHint: string;
  foundVia: string;
  foundViaChoices: Record<FoundVia, string>;
  foundViaOtherHint: string;
  foundViaMissing: string;
  required: string;
  consentOwner: string;
  consentOwnerHint: string;
  aboutProperty: string;
  send: string;
  sending: string;
  sentTitle: string;
  sentBody: string;
  error: string;
  consent: string;
  privacy: string;
  lineTitle: string;
  lineBody: string;
  lineCta: string;
  lineQrAlt: string;
};

const field =
  "w-full rounded-box border-[1.5px] border-hairline bg-bg px-3.5 py-3 text-sm outline-none focus-visible:border-ink scroll-mt-32";

/** The loud label, for a question that leads. Used sparingly on purpose. */
const label = "text-xs font-semibold uppercase tracking-[0.06em] text-muted";

/** The quiet one, for a field sitting under a question already asked. */
const labelQuiet = "text-[12.5px] text-muted";

/**
 * A qualifier's control: under the sentence it belongs to, and visibly narrower than the
 * fields it qualifies. At 16px on a phone, to keep Safari from zooming, it cannot sit inside
 * the sentence, so the register is kept by the muted label above it.
 */
const qualifierSelect =
  "w-full max-w-[220px] rounded-box border-[1.5px] border-hairline bg-bg px-3 py-2 outline-none focus-visible:border-ink";

const sectionHeading = "font-display text-[17px] font-bold tracking-[-0.015em] outline-none";

/** A choice that reads as a chip and is still a real radio or checkbox underneath, so the
 * keyboard and the screen reader are unaffected. */
const chip =
  "inline-block rounded-full border-[1.5px] border-hairline px-3.5 py-2 text-[13.5px] text-body peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:border-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink/30";

function Optional({ word }: { word: string }) {
  return <span className="font-normal normal-case tracking-normal">({word})</span>;
}

/** The input type and autocomplete that belong to the channel they picked. */
const HANDLE_INPUT: Record<ContactKind, { type: string; autoComplete: string; pattern?: string }> = {
  email: { type: "email", autoComplete: "email", pattern: EMAIL_PATTERN },
  phone: { type: "tel", autoComplete: "tel" },
  WhatsApp: { type: "tel", autoComplete: "tel" },
  LINE: { type: "text", autoComplete: "off" },
};

/** Intl locale per site locale. Thai pinned to the Gregorian calendar, as the booking panel
 * is, so a month reads the same year everywhere on the site. */
const INTL_LOCALE: Record<Locale, string> = {
  en: "en-GB",
  th: "th-TH-u-ca-gregory",
  zh: "zh-CN",
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_LENGTHS = [1, 2, 3, 4, 5, 6, 9, 12] as const;
const CHILD_AGES = Array.from({ length: 18 }, (_, age) => age);

/** Today as the date input writes it, in the reader's own day rather than the server's. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The day after an ISO date, the earliest a stay can end. */
function dayAfter(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/** First of a month, `months` after the first of the month `iso` falls in. */
function addMonths(iso: string, months: number): string {
  const [year, month] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}

/** Who is coming, where the head count settles it. Two adults does not. */
function partyFor(adults: number, children: number): FormParty | null {
  if (children > 0) return "family";
  if (adults === 1) return "solo";
  if (adults >= 3) return "group";
  return null;
}

/** The bedroom minimum that fits who is coming, as one of BEDROOM_MINIMUMS. */
function bedroomsFor(party: FormParty | "", adults: number, children: number): string {
  if (party === "solo" || party === "couple") return "1";
  if (party === "family") return children >= 3 ? "3" : "2";
  if (party === "group") {
    const rooms = Math.min(5, Math.max(2, Math.ceil(adults / 2)));
    return rooms === 5 ? "5+" : String(rooms);
  }
  return "2";
}

/** The renter's own first event of the form, then one per screen reached. Event names only,
 * nothing typed, per src/lib/analytics.ts. */
const STEP_EVENTS = ["stay_request_started", "stay_request_step_2", "stay_request_step_3"] as const;

export function StayRequestForm({
  labels,
  areas,
  defaultArea = "",
  defaultBedrooms,
  page,
  locale,
  property = "",
  propertyName = "",
  privacyHref,
}: {
  labels: StayRequestLabels;
  /** English area names. The value is what reaches the record, and the record is kept in
   * English because the CRM files are. */
  areas: string[];
  defaultArea?: string;
  /** The home's own bedroom count when the form sits on its page. Given, it is the answer:
   * who is coming no longer moves the bedroom minimum, because a renter asking about a
   * four-bedroom villa is asking about four bedrooms. */
  defaultBedrooms?: number;
  /** The bare route the form sits on, so the record says which page produced the lead. */
  page: string;
  /** The locale of the page they are reading, posted so the consent record can be stored in
   * the words they actually saw. */
  locale: Locale;
  /** The house's `unitKey()` (src/lib/property.ts) when the form sits on its page. Decides
   * the routing case, so a renter asking about one house is never treated as an open
   * requirement. */
  property?: string;
  propertyName?: string;
  privacyHref: string;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const started = useRef(false);

  // LINE first on the Thai page: it is how most Thai renters are reached, and the chooser
  // is still one tap from the other three.
  const [contactKind, setContactKind] = useState<ContactKind>(locale === "th" ? "LINE" : "email");

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [flexibility, setFlexibility] = useState<DateFlexibility>("exact");
  const [monthStart, setMonthStart] = useState("");
  const [monthLength, setMonthLength] = useState(3);

  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [childAges, setChildAges] = useState<string[]>([]);
  const [party, setParty] = useState<FormParty | "">("");

  const [area, setArea] = useState(defaultArea);
  const [bedrooms, setBedrooms] = useState(
    defaultBedrooms === undefined
      ? "2"
      : defaultBedrooms >= 5
        ? "5+"
        : String(Math.max(1, defaultBedrooms)),
  );
  const bedroomsTouched = useRef(defaultBedrooms !== undefined);
  const [budgetUnit, setBudgetUnit] = useState<BudgetUnit>("per month");
  const budgetUnitTouched = useRef(false);
  const [mustHaves, setMustHaves] = useState<MustHave[]>([]);
  const [remote, setRemote] = useState(false);
  const [vehicle, setVehicle] = useState("");
  const [pets, setPets] = useState<Pets | "">("");

  const [foundVia, setFoundVia] = useState<FoundVia | "">("");
  const [foundViaOther, setFoundViaOther] = useState("");

  const sentRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const checkInRef = useRef<HTMLInputElement>(null);

  // The stay they already searched for. Read from the URL in an effect rather than through
  // useSearchParams, because the pages this sits on are static; see results-map.tsx.
  useEffect(() => {
    let cancelled = false;
    async function adopt() {
      const params = new URLSearchParams(window.location.search);
      const from = params.get("from") ?? "";
      const to = params.get("to") ?? "";
      const guests = Number(params.get("guests"));
      const beds = Number(params.get("beds"));
      // The first area only: the form asks for one, the search allows several.
      const areaSlug = (params.get("area") ?? "").split(",")[0];
      const areaName = AREAS.find((item) => item.slug === areaSlug)?.name;
      await Promise.resolve();
      if (cancelled) return;
      const today = localToday();
      if (ISO_DATE.test(from) && from >= today) {
        setCheckIn(from);
        if (ISO_DATE.test(to) && to > from) setCheckOut(to);
      }
      if (Number.isInteger(guests) && guests >= 1) {
        const count = Math.min(guests, MAX_ADULTS);
        setAdults(count);
        const derived = partyFor(count, 0);
        setParty(derived ?? "");
        if (!bedroomsTouched.current) setBedrooms(bedroomsFor(derived ?? "", count, 0));
      }
      // A bedroom count the search asked for is an answer, so the party no longer moves it.
      if (Number.isInteger(beds) && beds >= 1) {
        bedroomsTouched.current = true;
        setBedrooms(beds >= 5 ? "5+" : String(beds));
      }
      if (areaName && areas.includes(areaName)) setArea((current) => current || areaName);
    }
    checkInRef.current?.setAttribute("min", localToday());
    adopt();
    return () => {
      cancelled = true;
    };
  }, [areas]);

  useEffect(() => {
    if (status === "sent") sentRef.current?.focus();
  }, [status]);

  /** The dates the record will carry, whichever way they were asked. */
  const stay =
    flexibility === "month only"
      ? monthStart
        ? { checkIn: monthStart, checkOut: addMonths(monthStart, monthLength) }
        : { checkIn: "", checkOut: "" }
      : { checkIn, checkOut };
  const stayNights =
    stay.checkIn && stay.checkOut && stay.checkOut > stay.checkIn
      ? nightsBetween(stay.checkIn, stay.checkOut)
      : 0;

  function followStay(nights: number, flex: DateFlexibility) {
    if (budgetUnitTouched.current) return;
    if (flex === "month only") setBudgetUnit("per month");
    else if (nights > 0) setBudgetUnit(nights < 28 ? "per night" : "per month");
  }

  function applyParty(next: FormParty | "", nextAdults: number, nextChildren: number) {
    setParty(next);
    if (!bedroomsTouched.current) setBedrooms(bedroomsFor(next, nextAdults, nextChildren));
  }

  function changeCounts(nextAdults: number, nextChildren: number) {
    setAdults(nextAdults);
    setChildren(nextChildren);
    setChildAges((ages) => ages.slice(0, nextChildren));
    const derived = partyFor(nextAdults, nextChildren);
    if (derived) applyParty(derived, nextAdults, nextChildren);
    // Two adults with no children: "just me" and "a family" no longer fit, the others might.
    else if (party === "solo" || party === "family") applyParty("", nextAdults, nextChildren);
    else applyParty(party, nextAdults, nextChildren);
  }

  function pickParty(next: FormParty) {
    // Picking the selected chip again clears it, which is how "not said" is reached.
    if (party === next) {
      applyParty("", adults, children);
      return;
    }
    let nextAdults = adults;
    let nextChildren = children;
    if (next === "solo") [nextAdults, nextChildren] = [1, 0];
    if (next === "couple") [nextAdults, nextChildren] = [2, 0];
    if (next === "family") nextChildren = Math.max(1, children);
    if (next === "group") [nextAdults, nextChildren] = [Math.max(2, adults), 0];
    setAdults(nextAdults);
    setChildren(nextChildren);
    setChildAges((ages) => ages.slice(0, nextChildren));
    applyParty(next, nextAdults, nextChildren);
  }

  function toggleMustHave(want: MustHave, on: boolean) {
    setMustHaves((current) =>
      on ? (current.includes(want) ? current : [...current, want]) : current.filter((w) => w !== want),
    );
  }

  function toggleRemote(on: boolean) {
    setRemote(on);
    if (on) {
      toggleMustHave("fast wifi", true);
      toggleMustHave("a desk", true);
    }
  }

  function markStarted() {
    if (started.current) return;
    started.current = true;
    trackEvent(STEP_EVENTS[0]);
  }

  /** The current screen's own checks. Null when it may move on. */
  function stepProblem(index: 0 | 1 | 2): { message: string; focus?: HTMLElement | null } | null {
    const screen = formRef.current?.querySelector<HTMLElement>(`[data-step="${index}"]`);
    if (index === 0) {
      if (!stay.checkIn || !stay.checkOut) {
        return { message: labels.datesMissing, focus: checkInRef.current };
      }
      if (flexibility !== "month only" && stay.checkIn < localToday()) {
        return { message: labels.datesPast, focus: checkInRef.current };
      }
      if (stay.checkOut <= stay.checkIn) return { message: labels.datesOrder };
    }
    // Whatever the browser can check on this screen: the numbers' ranges, the email shape.
    const invalid = screen
      ? Array.from(screen.querySelectorAll<HTMLInputElement>("input, select, textarea")).find(
          (control) => !control.checkValidity(),
        )
      : undefined;
    if (invalid) {
      invalid.reportValidity();
      return { message: "" };
    }
    if (index === 2) {
      const handle = formRef.current?.querySelector<HTMLInputElement>('[name="contactHandle"]');
      if (!handle?.value.trim()) return { message: labels.contactMissing, focus: handle };
      if (!foundVia || (foundVia === "other" && !foundViaOther.trim())) {
        return { message: labels.foundViaMissing };
      }
    }
    return null;
  }

  function goTo(next: 0 | 1 | 2) {
    setError(null);
    setStep(next);
    if (next > step) trackEvent(STEP_EVENTS[next]);
    // After the screen has swapped: the heading takes focus, so a screen reader announces
    // where they are, and the top of the form comes into view on a phone.
    requestAnimationFrame(() => {
      headingRefs.current[next]?.focus();
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }

  function onContinue() {
    const problem = stepProblem(step);
    if (problem) {
      if (problem.message) setError(problem.message);
      problem.focus?.focus();
      return;
    }
    goTo((step + 1) as 1 | 2);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field on an earlier screen moves on rather than sending half a form.
    if (step < 2) {
      onContinue();
      return;
    }
    for (const index of [0, 1, 2] as const) {
      const problem = stepProblem(index);
      if (problem) {
        if (index !== step) setStep(index);
        if (problem.message) setError(problem.message);
        problem.focus?.focus();
        return;
      }
    }
    setError(null);
    setStatus("sending");

    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    const handle = text("contactHandle").trim();

    // The handle is posted under its own channel's field name. The endpoint has always read
    // four separate fields and named the channel by whichever carried a value.
    const channel = {
      email: contactKind === "email" ? handle : "",
      phone: contactKind === "phone" ? handle : "",
      whatsapp: contactKind === "WhatsApp" ? handle : "",
      line: contactKind === "LINE" ? handle : "",
    };

    const data = {
      name: text("name"),
      ...channel,
      replyLanguage: text("replyLanguage"),
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      flexibility,
      adults: String(adults),
      children: String(children),
      // One age per child, as the record's existing free-text cell reads them: "4, 7".
      childrenAges: childAges
        .slice(0, children)
        .filter(Boolean)
        .map((age) => (age === "0" ? "under 1" : age))
        .join(", "),
      area,
      bedrooms,
      budgetAmount: text("budgetAmount"),
      budgetUnit,
      budgetCurrency: text("budgetCurrency"),
      mustHaves,
      party,
      vehicle,
      pets: text("pets"),
      petsCount: text("petsCount"),
      petsSpecies: text("petsSpecies"),
      smoking: text("smoking"),
      message: text("message"),
      // The chip's English value, or their own words behind "somewhere else".
      foundVia: foundVia === "other" ? foundViaOther.trim() : foundVia,
      consentOwner: form.get("consentOwner") === "yes",
      company: text("company"),
      page,
      locale,
      property,
    };

    try {
      const response = await fetch("/api/stay-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.error) console.warn("[stay-request]", result.error);
        setError(labels.error.replace("{email}", CONTACT_EMAIL));
        setStatus("idle");
        return;
      }
      setStatus("sent");
      // After the route accepted it, and with no parameters: nothing typed here goes to Google.
      trackEvent("stay_request_sent");
    } catch {
      setError(labels.error.replace("{email}", CONTACT_EMAIL));
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return (
      <div
        role="status"
        ref={sentRef}
        tabIndex={-1}
        className="rounded-panel border border-hairline p-7 outline-none"
      >
        <div
          aria-hidden="true"
          className="flex h-10.5 w-10.5 items-center justify-center rounded-full bg-teal text-xl text-white"
        >
          ✓
        </div>
        <h3 className="mt-3.5 font-display text-[23px] font-extrabold tracking-[-0.02em]">
          {labels.sentTitle}
        </h3>
        <p className="mt-2 text-[14.5px] leading-relaxed text-body">
          {labels.sentBody}{" "}
          <a className="text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <LineFollowPanel
          labels={{
            title: labels.lineTitle,
            body: labels.lineBody,
            cta: labels.lineCta,
            qrAlt: labels.lineQrAlt,
          }}
        />
      </div>
    );
  }

  const sending = status === "sending";
  const handleInput = HANDLE_INPUT[contactKind];
  const outOfTown = (OUT_OF_TOWN_AREAS as readonly string[]).includes(area);
  const monthName = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const months =
    flexibility === "month only"
      ? Array.from({ length: 18 }, (_, index) => addMonths(localToday(), index))
      : [];

  const vehicleSelect = (
    <label className="grid min-w-0 gap-1.5 text-sm">
      <span className={outOfTown ? label : labelQuiet}>{labels.vehicle}</span>
      <select
        value={vehicle}
        onChange={(event) => setVehicle(event.target.value)}
        className={field}
      >
        <option value="">{labels.notSaid}</option>
        <option value="no">{labels.no}</option>
        <option value="yes">{labels.yes}</option>
      </select>
    </label>
  );

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onFocus={markStarted}
      noValidate
      className="scroll-mt-24 rounded-panel border border-hairline p-6 sm:p-7"
    >
      {propertyName ? (
        <p className="mb-6 text-[14.5px] leading-relaxed text-body">
          {labels.aboutProperty.replace("{property}", propertyName)}
        </p>
      ) : null}

      {/* Where they are. Three bars and the screen's name; the bars are decoration. */}
      <div className="mb-5">
        <div aria-hidden="true" className="flex gap-1.5">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className={`h-1 flex-1 rounded-full ${index <= step ? "bg-ink" : "bg-hairline"}`}
            />
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-muted">
          {labels.stepOf.replace("{n}", String(step + 1))}
        </p>
      </div>

      {/* -- Screen 1: the stay ------------------------------------------------------ */}
      <div data-step="0" hidden={step !== 0}>
        <h3
          ref={(node) => {
            headingRefs.current[0] = node;
          }}
          tabIndex={-1}
          className={sectionHeading}
        >
          {labels.steps[0]}
        </h3>

        {flexibility === "month only" ? (
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={label}>{labels.monthStart}</span>
              <select
                value={monthStart}
                onChange={(event) => {
                  setMonthStart(event.target.value);
                  followStay(0, "month only");
                }}
                className={field}
              >
                <option value="" disabled>
                  {labels.monthStart}
                </option>
                {months.map((first) => (
                  <option key={first} value={first}>
                    {monthName.format(new Date(`${first}T00:00:00Z`))}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={label}>{labels.monthLength}</span>
              <select
                value={monthLength}
                onChange={(event) => setMonthLength(Number(event.target.value))}
                className={field}
              >
                {MONTH_LENGTHS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? labels.monthOne : labels.monthsN.replace("{n}", String(n))}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={label}>{labels.checkIn}</span>
              <input
                ref={checkInRef}
                type="date"
                value={checkIn}
                onChange={(event) => {
                  const next = event.target.value;
                  setCheckIn(next);
                  setError(null);
                  const out = next && checkOut && checkOut <= next ? "" : checkOut;
                  if (out !== checkOut) setCheckOut(out);
                  followStay(next && out ? nightsBetween(next, out) : 0, flexibility);
                }}
                className={field}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={label}>{labels.checkOut}</span>
              <input
                type="date"
                value={checkOut}
                min={checkIn ? dayAfter(checkIn) : undefined}
                onChange={(event) => {
                  const next = event.target.value;
                  setCheckOut(next);
                  setError(null);
                  followStay(checkIn && next ? nightsBetween(checkIn, next) : 0, flexibility);
                }}
                className={field}
              />
            </label>
          </div>
        )}
        <label className="mt-2.5 grid min-w-0 gap-1 text-[12.5px] text-muted">
          <span>{labels.datesInline}</span>
          <select
            aria-label={labels.flexLabel}
            value={flexibility}
            onChange={(event) => {
              const next = event.target.value as DateFlexibility;
              setFlexibility(next);
              // Switching to a month carries the month they had already picked a date in.
              if (next === "month only" && !monthStart && checkIn) {
                setMonthStart(`${checkIn.slice(0, 8)}01`);
              }
              followStay(stayNights, next);
            }}
            className={qualifierSelect}
          >
            {DATE_FLEXIBILITY.map((value) => (
              <option key={value} value={value}>
                {labels.flexibility[value]}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="mt-6">
          <legend className={label}>{labels.partyLabel}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {FORM_PARTY.map((who) => (
              <label key={who} className="cursor-pointer">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={party === who}
                  onChange={() => pickParty(who)}
                />
                <span className={chip}>{labels.party[who]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <span className={label}>{labels.guests}</span>
          <div className="mt-1.5 grid gap-3.5 grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm">
              <span className={labelQuiet}>{labels.adults}</span>
              <input
                type="number"
                value={adults}
                min={1}
                max={MAX_ADULTS}
                className={field}
                onChange={(event) =>
                  changeCounts(Math.max(1, Number(event.target.value) || 1), children)
                }
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              <span className={labelQuiet}>{labels.children}</span>
              <input
                type="number"
                value={children}
                min={0}
                max={MAX_CHILDREN}
                className={field}
                onChange={(event) =>
                  changeCounts(adults, Math.max(0, Number(event.target.value) || 0))
                }
              />
            </label>
          </div>
          {/* One age per child. A single free-text box arrived as "4 and 7", "4,7", "4yo"
              and "toddler", and none of them could be filtered on. */}
          {children > 0 ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Array.from({ length: Math.min(children, MAX_CHILDREN) }, (_, index) => (
                <label key={index} className="grid min-w-0 gap-1 text-sm">
                  <span className={labelQuiet}>
                    {labels.childN.replace("{n}", String(index + 1))}
                  </span>
                  <select
                    value={childAges[index] ?? ""}
                    onChange={(event) =>
                      setChildAges((ages) => {
                        const next = [...ages];
                        next[index] = event.target.value;
                        return next;
                      })
                    }
                    className={field}
                  >
                    <option value="">{labels.notSaid}</option>
                    {CHILD_AGES.map((age) => (
                      <option key={age} value={String(age)}>
                        {age === 0 ? labels.ageUnderOne : age}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          ) : null}
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[14.5px] text-body">
          <input
            type="checkbox"
            checked={remote}
            onChange={(event) => toggleRemote(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          />
          <span>
            {labels.remote}
            <span className="block text-[12.5px] text-muted">{labels.remoteHint}</span>
          </span>
        </label>
      </div>

      {/* -- Screen 2: the house ----------------------------------------------------- */}
      <div data-step="1" hidden={step !== 1}>
        <h3
          ref={(node) => {
            headingRefs.current[1] = node;
          }}
          tabIndex={-1}
          className={sectionHeading}
        >
          {labels.steps[1]}
        </h3>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1.5 text-sm">
            <span className={label}>{labels.area}</span>
            <select value={area} onChange={(event) => setArea(event.target.value)} className={field}>
              <option value="">{labels.areaAny}</option>
              {areas.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm">
            <span className={label}>{labels.bedroomsMin}</span>
            <select
              value={bedrooms}
              onChange={(event) => {
                bedroomsTouched.current = true;
                setBedrooms(event.target.value);
              }}
              className={field}
            >
              {BEDROOM_MINIMUMS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {/* Out of town it is a real question, so it is asked in the open. */}
          {outOfTown ? vehicleSelect : null}
        </div>

        {/* A budget with no unit is the most common unusable answer in the lead file, so the
            unit and the currency sit beside the number, unlabelled. */}
        <div className="mt-4">
          <span className={label}>
            {labels.budget} <Optional word={labels.optional} />
          </span>
          <div className="mt-1.5 grid gap-2.5 sm:grid-cols-[1fr_auto_auto]">
            <input
              type="number"
              name="budgetAmount"
              min={1}
              className={field}
              placeholder={labels.budgetHint}
            />
            <select
              aria-label={labels.budgetUnit}
              value={budgetUnit}
              onChange={(event) => {
                budgetUnitTouched.current = true;
                setBudgetUnit(event.target.value as BudgetUnit);
              }}
              className={field}
            >
              {BUDGET_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {labels.budgetUnits[unit]}
                </option>
              ))}
            </select>
            <select
              name="budgetCurrency"
              aria-label={labels.budgetCurrency}
              defaultValue="THB"
              className={field}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className={label}>
            {labels.mustHavesTitle} <Optional word={labels.optional} />
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {MUST_HAVES.map((want) => (
              <label key={want} className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustHaves.includes(want)}
                  onChange={(event) => toggleMustHave(want, event.target.checked)}
                  className="peer sr-only"
                />
                <span className={chip}>{labels.mustHaves[want]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* The answers only some renters have, behind a disclosure so the majority is not
            asked to read a minority's questions. */}
        <details className="group mt-5 border-t border-hairline pt-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[14.5px] font-semibold">
            <span
              aria-hidden="true"
              className="inline-block text-muted transition-transform group-open:rotate-90"
            >
              &rsaquo;
            </span>
            {labels.moreTitle}
          </summary>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{labels.moreHint}</p>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            {outOfTown ? null : vehicleSelect}
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={labelQuiet}>{labels.petsLabel}</span>
              <select
                name="pets"
                value={pets}
                className={field}
                onChange={(event) => setPets(event.target.value as Pets | "")}
              >
                <option value="">{labels.notSaid}</option>
                {PETS.map((kind) => (
                  <option key={kind} value={kind}>
                    {labels.pets[kind]}
                  </option>
                ))}
              </select>
            </label>
            {pets !== "" && pets !== "none" ? (
              <label className="grid min-w-0 gap-1.5 text-sm">
                <span className={labelQuiet}>{labels.petsCount}</span>
                <input
                  type="number"
                  name="petsCount"
                  defaultValue={1}
                  min={1}
                  max={MAX_PETS}
                  className={field}
                />
              </label>
            ) : null}
            {pets === "other" ? (
              <label className="grid min-w-0 gap-1.5 text-sm">
                <span className={labelQuiet}>{labels.petsSpecies}</span>
                <input name="petsSpecies" maxLength={40} className={field} />
              </label>
            ) : null}
            <label className="grid min-w-0 gap-1.5 text-sm">
              <span className={labelQuiet}>{labels.smokingLabel}</span>
              <select name="smoking" defaultValue="" className={field}>
                <option value="">{labels.notSaid}</option>
                {SMOKING.map((value) => (
                  <option key={value} value={value}>
                    {labels.smoking[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-3.5 grid gap-1.5 text-sm">
            <span className={labelQuiet}>{labels.notes}</span>
            <textarea
              name="message"
              rows={3}
              maxLength={4000}
              className={`${field} resize-y`}
              placeholder={labels.notesHint}
            />
          </label>
        </details>
      </div>

      {/* -- Screen 3: how we reach you ---------------------------------------------- */}
      <div data-step="2" hidden={step !== 2}>
        <h3
          ref={(node) => {
            headingRefs.current[2] = node;
          }}
          tabIndex={-1}
          className={sectionHeading}
        >
          {labels.steps[2]}
        </h3>

        <label className="mt-4 grid gap-1.5 text-sm">
          <span className={label}>{labels.name}</span>
          <input required name="name" autoComplete="name" maxLength={80} className={field} />
        </label>

        {/* One channel, chosen, rather than four empty boxes that read as four required
            fields. The handle's type and autocomplete follow the choice. */}
        <div className="mt-4">
          <span className={label}>{labels.contactTitle}</span>
          <div className="mt-1.5 grid gap-2.5 sm:grid-cols-[minmax(0,10rem)_1fr]">
            <select
              aria-label={labels.contactTitle}
              value={contactKind}
              onChange={(event) => setContactKind(event.target.value as ContactKind)}
              className={field}
            >
              {CONTACT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {labels.contactKinds[kind]}
                </option>
              ))}
            </select>
            <input
              key={contactKind}
              name="contactHandle"
              type={handleInput.type}
              autoComplete={handleInput.autoComplete}
              aria-label={labels.contactKinds[contactKind]}
              placeholder={labels.contactExamples[contactKind]}
              maxLength={160}
              pattern={handleInput.pattern}
              // The browser's own words for a pattern miss are "match the requested format",
              // which names nothing. Only the email option carries a pattern.
              onInvalid={(event) => {
                const input = event.currentTarget;
                if (input.validity.patternMismatch || input.validity.typeMismatch) {
                  input.setCustomValidity(labels.emailIncomplete);
                }
              }}
              onInput={(event) => event.currentTarget.setCustomValidity("")}
              className={field}
            />
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{labels.contactPick}</p>
          <label className="mt-2.5 grid min-w-0 gap-1 text-[12.5px] text-muted">
            <span>{labels.answerInline}</span>
            <select
              name="replyLanguage"
              aria-label={labels.replyLanguage}
              defaultValue={locale}
              className={qualifierSelect}
            >
              {(Object.keys(labels.languages) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {labels.languages[code]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Chips, not a box to type in at the send button. Still required. */}
        <fieldset className="mt-6">
          <legend className={label}>
            {labels.foundVia} <Optional word={labels.required} />
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {FOUND_VIA.map((source) => (
              <label key={source} className="cursor-pointer">
                <input
                  type="radio"
                  name="foundViaChoice"
                  value={source}
                  checked={foundVia === source}
                  onChange={() => {
                    setFoundVia(source);
                    setError(null);
                  }}
                  className="peer sr-only"
                />
                <span className={chip}>{labels.foundViaChoices[source]}</span>
              </label>
            ))}
          </div>
          {foundVia === "other" ? (
            <input
              value={foundViaOther}
              onChange={(event) => setFoundViaOther(event.target.value)}
              maxLength={200}
              aria-label={labels.foundVia}
              placeholder={labels.foundViaOtherHint}
              className={`${field} mt-2.5`}
            />
          ) : null}
        </fieldset>

        {/* Opt-in, not a gate. An unticked box is a real answer and is recorded as one. */}
        <div className="mt-5 rounded-box bg-surface p-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-[14.5px] text-body">
            <input
              type="checkbox"
              name="consentOwner"
              value="yes"
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>{labels.consentOwner}</span>
          </label>
          <p className="mt-2 pl-7 text-[12.5px] leading-relaxed text-muted">
            {labels.consentOwnerHint}
          </p>
        </div>
      </div>

      {/* Honeypot. Hidden from people and from screen readers. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error ? (
        <p role="alert" className="mt-4 text-[12.5px] text-deep-red">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex items-center gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => goTo((step - 1) as 0 | 1)}
            className="cursor-pointer rounded-full px-4 py-3.5 text-[15px] font-semibold text-body hover:text-ink"
          >
            {labels.back}
          </button>
        ) : null}
        {step < 2 ? (
          <button
            type="button"
            onClick={onContinue}
            className="flex-1 cursor-pointer rounded-full bg-ink px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-ink-hover"
          >
            {labels.continueLabel}
          </button>
        ) : (
          <button
            type="submit"
            disabled={sending}
            className="flex-1 cursor-pointer rounded-full bg-ink px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:bg-muted/40"
          >
            {sending ? labels.sending : labels.send}
          </button>
        )}
      </div>

      {step === 2 ? (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          {labels.consent}{" "}
          <Link className="underline hover:text-primary" href={privacyHref}>
            {labels.privacy}
          </Link>
          .
        </p>
      ) : null}
    </form>
  );
}
