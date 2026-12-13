"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LineFollowPanel } from "@/components/line-cta";
import type { Dictionary } from "@/i18n";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { trackEvent } from "@/lib/analytics";
import { attributionForForm } from "@/lib/attribution";
import { managementCityBySlug } from "@/lib/management-cities";
import { CONTACT_EMAIL, EMAIL_PATTERN } from "@/lib/site";

/**
 * Owner intake, in the shape the handoff designed: name, a way to reach you, property type
 * and neighbourhood as chips, and a message field that hints at size / furnishing /
 * anything unusual.
 *
 * Two departures from the design, both to keep the existing Resend pipeline working:
 *
 * - Email is its own required field. The design has a single "Email, phone or LINE" input,
 *   but the notification sets reply-to from the address, so a LINE handle in that slot
 *   would silently break replies. Phone and LINE ID are optional boxes of their own, one
 *   of the three is required, and each lands in its own field of the owner's lead.
 * - Selecting a condo shows the warning inline rather than after submitting. That is the
 *   design's own note, moved earlier: telling someone the answer is probably no *before*
 *   they write three paragraphs is the whole point of the qualifier upstream.
 */

const field =
  "rounded-box border-[1.5px] border-hairline bg-bg px-3.5 py-3 text-sm outline-none focus-visible:border-ink scroll-mt-32";

function Chip({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`cursor-pointer rounded-full border-[1.5px] px-3.5 py-2 text-[12.5px] ${
        selected
          ? "border-ink bg-ink font-semibold text-white"
          : "border-hairline bg-bg text-text hover:border-ink"
      }`}
    >
      {label}
    </button>
  );
}

type Situation = "not-listed" | "self-run" | "managed";

const stepHeading = "font-display text-[17px] font-bold tracking-[-0.015em] outline-none";

/** The four chip questions an enquiry cannot go without. */
type Question = "situation" | "propertyType" | "area" | "bedrooms";

/** English values, as every chip here posts, so the record reads the same in any language. */
const SITUATION_ANSWERS: Record<Situation, { listed: "Yes" | "No"; agency: "" | "Yes" | "No" }> = {
  "not-listed": { listed: "No", agency: "" },
  "self-run": { listed: "Yes", agency: "No" },
  managed: { listed: "Yes", agency: "Yes" },
};

/** The query string does not change under a mounted form, so there is nothing to watch. */
function noSubscription() {
  return () => {};
}

export function ContactForm({
  t,
  locale,
  homeHref,
  privacyHref,
}: {
  t: Dictionary;
  locale: Locale;
  /** Locale-aware hrefs, resolved on the server so this component stays locale-agnostic. */
  homeHref: string;
  privacyHref: string;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  // The confirmation replaces the form, so focus has to be moved onto it or it lands on
  // <body> and the reader is left with no cursor and no announcement.
  const sentRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [propertyType, setPropertyType] = useState("");
  const [chosenArea, setArea] = useState("");
  // Read from the address bar on the client, so /contact stays a static page; the server
  // snapshot is empty, so the first render matches the HTML and the chip appears after.
  const citySlug = useSyncExternalStore(
    noSubscription,
    () => new URLSearchParams(window.location.search).get("city") ?? "",
    () => "",
  );
  const pageCityMatch = managementCityBySlug(citySlug);
  // The value stays English, as every chip value does, so the record reads the same in
  // any language; the label is the reader's.
  const pageCity = pageCityMatch?.name ?? "";
  const pageCityLabel = pageCityMatch ? t[pageCityMatch.nameKey] : "";
  // The page's city stands until the owner picks another chip.
  const area = chosenArea || pageCity;
  // The three ICP answers. Occupancy and nightly rate are deliberately not asked: they are
  // read off the listing (next 60 days) at the reply step, Nils 06/11/2026.
  // One question in the words the owner page already uses, "Where are you starting from?",
  // in place of two yes-or-no questions (Paul, 21/11/2026). Each answer is posted as the two
  // values the endpoint has always read, `listed` and `agency`, because the ICP tag in
  // /api/contact is built from that pair: not listed is ICP5, self-run is ICP3 or ICP1, with a
  // manager is ICP4 or ICP2.
  const [situation, setSituation] = useState<Situation | "">("");
  const { listed, agency } = situation ? SITUATION_ANSWERS[situation] : { listed: "", agency: "" };
  const [bedrooms, setBedrooms] = useState("");

  // English values, translated labels. The value is what reaches the mailbox, so an
  // enquiry reads the same whichever language it was written in.
  const types: [string, string][] = [
    ["House", t.typeHouse],
    ["Townhouse", t.typeTownhouse],
    ["Pool villa", t.typePoolVilla],
    ["Condo / apartment", t.typeCondoShort],
  ];
  const areas: [string, string][] = [
    ["Nimman", t.areaNimman],
    ["Santitham", t.areaSantitham],
    ["Old City", t.areaOldCity],
    ["Chang Khlan", t.areaChangKhlan],
    ["Wat Ket", t.areaRiverside],
    ["Hang Dong", t.areaHangDong],
    ["Mae Rim", t.areaMaeRim],
    ["San Sai", t.areaSanSai],
    ["Chang Khian", t.areaChangKhian],
    ["Chang Phueak", t.areaChangPhueak],
    ["Pa Daet", t.areaPaDaet],
    // An owner sent here from /management/<city> gets that city as a chip, chosen for them.
    // Without it a Phuket or Bangkok owner saw eight Chiang Mai neighbourhoods, had to pick
    // "Elsewhere", and the enquiry arrived not saying which city.
    ...(pageCity ? ([[pageCity, pageCityLabel]] as [string, string][]) : []),
    ["Elsewhere", t.c2AreaElsewhere],
  ];
  const situations: [Situation, string][] = [
    ["not-listed", t.c2Route1When],
    ["self-run", t.c2Route2When],
    ["managed", t.c2Route3When],
  ];
  const bedroomCounts = ["1", "2", "3", "4", "5+"];

  // Two screens: the property, then who they are. The property comes first so the condo
  // note lands before anyone has given a name, and because it is the easier half to start.
  // Both screens stay mounted and are only hidden, so Back loses nothing.
  const [step, setStep] = useState<0 | 1>(0);
  const [missing, setMissing] = useState<Question[]>([]);
  const [areaOther, setAreaOther] = useState("");
  const started = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRefs = useRef<(HTMLHeadingElement | null)[]>([]);

  function answer<T extends string>(question: Question, set: (value: T) => void, value: T) {
    set(value);
    setMissing((current) => current.filter((item) => item !== question));
    setError(null);
  }

  function markStarted() {
    if (started.current) return;
    started.current = true;
    trackEvent("contact_form_started");
  }

  function goTo(next: 0 | 1) {
    setError(null);
    setStep(next);
    if (next > step) trackEvent("contact_form_step_2");
    requestAnimationFrame(() => {
      headingRefs.current[next]?.focus();
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }

  /** Chips are buttons, not inputs, so the browser cannot enforce them. Each unanswered
   * question is marked where it is and the first is brought into view, rather than one
   * sentence at the bottom naming all four. Required by Nils, 06/11/2026: listed, property
   * type, where it is and bedrooms. */
  function propertyAnswered(): boolean {
    const gaps: Question[] = [];
    if (!situation) gaps.push("situation");
    if (!propertyType) gaps.push("propertyType");
    if (!area) gaps.push("area");
    if (!bedrooms) gaps.push("bedrooms");
    setMissing(gaps);
    if (gaps.length === 0) return true;
    setStep(0);
    formRef.current
      ?.querySelector(`[data-question="${gaps[0]}"]`)
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  }

  function onContinue() {
    if (propertyAnswered()) goTo(1);
  }

  useEffect(() => {
    if (status === "sent") sentRef.current?.focus();
  }, [status]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // Enter on the first screen moves on rather than sending half a form.
    if (step === 0) {
      onContinue();
      return;
    }
    if (!propertyAnswered()) {
      setError(t.c2FormNeedDetails);
      return;
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    // The form is noValidate, because a browser cannot focus a field on a hidden screen, so
    // the second screen's own fields are checked here.
    for (const name of ["name", "email"]) {
      const input = formRef.current?.querySelector<HTMLInputElement>(`[name="${name}"]`);
      if (input && !input.checkValidity()) {
        input.reportValidity();
        return;
      }
    }
    if (![fields.email, fields.phone, fields.line].some((value) => String(value ?? "").trim())) {
      setError(t.c2FormNeedContact);
      return;
    }
    setStatus("sending");

    const data = {
      ...fields,
      propertyType,
      // "Elsewhere" said nothing on its own. The record's area cell is forty characters.
      area: area === "Elsewhere" && areaOther.trim() ? `Elsewhere: ${areaOther.trim()}` : area,
      listed,
      agency: listed === "Yes" ? agency : "",
      bedrooms,
      locale,
      // Read at submit, never before: see src/lib/attribution.ts.
      page: window.location.pathname,
      attribution: attributionForForm(),
    };

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        // The route's own English string is no longer shown to the reader: it reached a
        // Thai owner verbatim. It still travels, so it is kept for the console.
        if (result.error) console.warn("[contact]", result.error);
        setError(t.ctErrorGeneric.replace("{email}", CONTACT_EMAIL));
        setStatus("idle");
        return;
      }
      setStatus("sent");
      // After the route accepted it, never before: a counted enquiry that never reached
      // anyone is worse than no number at all. Carries the event name and nothing else,
      // so none of what was just typed into this form goes to Google.
      trackEvent("contact_form_sent");
    } catch {
      setError(t.ctErrorNetwork.replace("{email}", CONTACT_EMAIL));
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return (
      // role="status" and a focused heading. The form is removed on success, so without
      // both of these a screen-reader user got silence and a cursor on <body>.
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
        <h2 className="mt-3.5 font-display text-[23px] font-extrabold tracking-[-0.02em]">
          {t.ctSentTitle}
        </h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-body">
          {t.ctSentBody}{" "}
          <a className="text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <LineFollowPanel
          labels={{
            title: t.lineSentTitle,
            body: t.lineSentBody,
            cta: t.lineSentCta,
            qrAlt: t.lineQrAlt,
          }}
        />
        <Link
          href={homeHref}
          className="mt-5 inline-block text-sm font-semibold underline underline-offset-4"
        >
          {t.backHome}
        </Link>
      </div>
    );
  }

  const sending = status === "sending";

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onFocus={markStarted}
      noValidate
      className="scroll-mt-24 rounded-panel border border-hairline p-6"
    >
      {/* Where they are. The bars are decoration; the line under them is the words. */}
      <div className="mb-5">
        <div aria-hidden="true" className="flex gap-1.5">
          {[0, 1].map((index) => (
            <span
              key={index}
              className={`h-1 flex-1 rounded-full ${index <= step ? "bg-ink" : "bg-hairline"}`}
            />
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-muted">
          {t.ctStepOf.replace("{n}", String(step + 1))}
        </p>
      </div>

      {/* -- Screen 1: the property ------------------------------------------------- */}
      <div data-step="0" hidden={step !== 0}>
        <h2
          ref={(node) => {
            headingRefs.current[0] = node;
          }}
          tabIndex={-1}
          className={stepHeading}
        >
          {t.ctStepProperty}
        </h2>

      <fieldset data-question="situation" className="mt-4">
        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {t.c2RouteTitle}
        </legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {situations.map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              selected={situation === value}
              onSelect={() => answer("situation", setSituation, value)}
            />
          ))}
        </div>
        {missing.includes("situation") ? (
          <p className="mt-2 text-[12.5px] text-deep-red">{t.ctPickOne}</p>
        ) : null}
      </fieldset>

      {listed === "Yes" ? (
        <>
          <label className="mt-5.5 grid gap-1.5 text-sm">
            <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
              {t.c2FormLinkLabel}{" "}
              <span className="font-normal normal-case tracking-normal">({t.optional})</span>
            </span>
            <input type="url" name="listingUrl" className={field} placeholder="https://" />
          </label>
        </>
      ) : null}

      <fieldset data-question="propertyType" className="mt-5.5">
        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {t.propertyType}
        </legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {types.map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              selected={propertyType === value}
              onSelect={() => answer("propertyType", setPropertyType, value)}
            />
          ))}
        </div>
        {missing.includes("propertyType") ? (
          <p className="mt-2 text-[12.5px] text-deep-red">{t.ctPickOne}</p>
        ) : null}
      </fieldset>

      {/* role="status": picking the condo chip inserts a paragraph of consequential
          advice, and a sighted user sees it appear while a screen-reader user was told
          nothing until they happened to wander back. */}
      {propertyType === "Condo / apartment" ? (
        <p
          role="status"
          className="mt-3 rounded-box bg-wash-red px-3.5 py-3 text-[13.5px] leading-relaxed text-deep-red"
        >
          {t.ctCondoNote}
        </p>
      ) : null}

      <fieldset data-question="area" className="mt-5.5">
        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {t.whereIsIt}
        </legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {areas.map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              selected={area === value}
              onSelect={() => answer("area", setArea, value)}
            />
          ))}
        </div>
        {missing.includes("area") ? (
          <p className="mt-2 text-[12.5px] text-deep-red">{t.ctPickOne}</p>
        ) : null}
        {/* "Elsewhere" said nothing on its own. Short, because the record's area cell is
            forty characters and "Elsewhere: " takes eleven of them. */}
        {area === "Elsewhere" ? (
          <input
            value={areaOther}
            onChange={(event) => setAreaOther(event.target.value)}
            maxLength={28}
            aria-label={t.ctWhereElse}
            placeholder={t.ctWhereElse}
            className={`${field} mt-2.5 w-full`}
          />
        ) : null}
      </fieldset>

      <fieldset data-question="bedrooms" className="mt-5.5">
        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {t.c2FormBedrooms}
        </legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {bedroomCounts.map((value) => (
            <Chip key={value} label={value} selected={bedrooms === value} onSelect={() => answer("bedrooms", setBedrooms, value)} />
          ))}
        </div>
        {missing.includes("bedrooms") ? (
          <p className="mt-2 text-[12.5px] text-deep-red">{t.ctPickOne}</p>
        ) : null}
      </fieldset>
      </div>

      {/* -- Screen 2: who they are ------------------------------------------------- */}
      <div data-step="1" hidden={step !== 1}>
        <h2
          ref={(node) => {
            headingRefs.current[1] = node;
          }}
          tabIndex={-1}
          className={stepHeading}
        >
          {t.ctStepYou}
        </h2>
      <div className="mt-4 grid gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        <label className="grid gap-1.5 text-sm">
          <span className="sr-only">{t.yourName}</span>
          <input
            required
            name="name"
            autoComplete="name"
            className={field}
            placeholder={t.yourName}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="sr-only">{t.labelEmail}</span>
          <input
            type="email"
            name="email"
            pattern={EMAIL_PATTERN}
            onInvalid={(event) => {
              const input = event.currentTarget;
              if (input.validity.patternMismatch || input.validity.typeMismatch) {
                input.setCustomValidity(t.c2EmailIncomplete);
              }
            }}
            onInput={(event) => event.currentTarget.setCustomValidity("")}
            autoComplete="email"
            className={field}
            placeholder={t.labelEmail}
          />
        </label>
      </div>

      {/* Phone and LINE ID in boxes of their own since 06/12/2026, so each lands in its own
          field of the lead. The labels are the stay form's, already in all three languages. */}
      <div className="mt-3.5 grid gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        <label className="grid gap-1.5 text-sm">
          <span className="sr-only">{t.srPhone}</span>
          <input
            type="tel"
            name="phone"
            autoComplete="tel"
            className={field}
            placeholder={t.srPhone}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="sr-only">{t.srLine}</span>
          <input
            name="line"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={field}
            placeholder={t.srLine}
          />
        </label>
      </div>

      <p className="mt-2 text-xs text-muted">{t.c2FormReachHint}</p>

      {/* The label said "Anything else (optional)" on a field carrying `required`, so the
          browser refused the form over a field the label called optional. The field stays
          optional since 06/11/2026: the ICP answers carry the lead, and a required free-text box is where people on phones give up.
          maxLength matches the server, which silently truncated at 4,000 characters and
          returned success. */}
      <label className="mt-5.5 grid gap-2.5 text-sm">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {t.ctMessageLabel}{" "}
          <span className="font-normal normal-case tracking-normal">
            ({t.optional})
          </span>
        </span>
        <textarea
          maxLength={4000}
          name="message"
          rows={4}
          className={`${field} resize-y`}
          placeholder={t.contactMsgHint}
        />
      </label>

      </div>

      {/* Honeypot. Hidden from people and from screen readers, irresistible to bots. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-[12.5px] text-deep-red">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex items-center gap-3">
        {step === 1 ? (
          <button
            type="button"
            onClick={() => goTo(0)}
            className="cursor-pointer rounded-full px-4 py-3.5 text-[15px] font-semibold text-body hover:text-ink"
          >
            {t.srBack}
          </button>
        ) : null}
        {step === 0 ? (
          <button
            type="button"
            onClick={onContinue}
            className="flex-1 cursor-pointer rounded-full bg-ink px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-ink-hover"
          >
            {t.srContinue}
          </button>
        ) : (
          <button
            type="submit"
            disabled={sending}
            className="flex-1 cursor-pointer rounded-full bg-ink px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:bg-muted/40"
          >
            {sending ? t.sending : t.send}
          </button>
        )}
      </div>

      <p hidden={step !== 1} className="mt-3 text-xs leading-relaxed text-muted">
        {t.formConsent}{" "}
        <Link className="underline hover:text-primary" href={privacyHref}>
          {t.privacy}
        </Link>
        {/* English closes the sentence with a full stop after the link. Thai and Chinese
            introduce it with a colon and take no terminal stop -- Thai does not use one at
            all. This cannot live in the dictionary: getDictionary treats a blank string as
            a translator's placeholder and falls back to English, so an empty value here
            would render the English full stop on every locale. */}
        {locale === DEFAULT_LOCALE ? "." : null}
      </p>
    </form>
  );
}
