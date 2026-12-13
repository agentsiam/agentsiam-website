"use client";

import { useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics";

type Labels = {
  rating: string;
  star: string;
  text: string;
  textHint: string;
  name: string;
  nameHint: string;
  country: string;
  consent: string;
  submit: string;
  sending: string;
  thanks: string;
  errorInvalid: string;
  errorLink: string;
  errorDecided: string;
  errorDeclined: string;
  errorGeneric: string;
  textRemaining: string;
  pickRating: string;
  needName: string;
  needConsent: string;
};

type Gap = "rating" | "text" | "name" | "consent";

/**
 * The review form. Validation here is a courtesy that saves a round trip; /api/review checks
 * every field again and is the one that counts.
 *
 * Each gap is marked under its own field, and the first one is brought into view, rather
 * than one sentence above the button naming all four, the same as the owner and stay forms.
 * The review's minimum length is counted down as they type, so it is never a surprise at the
 * end.
 */
export function ReviewForm({
  token,
  locale,
  limits,
  labels,
}: {
  token: string;
  locale: string;
  limits: { textMin: number; textMax: number; nameMax: number; countryMax: number };
  labels: Labels;
}) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const started = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const remaining = Math.max(0, limits.textMin - text.trim().length);

  function markStarted() {
    if (started.current) return;
    started.current = true;
    trackEvent("review_started");
  }

  function clear(gap: Gap) {
    setGaps((current) => current.filter((item) => item !== gap));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const missing: Gap[] = [];
    if (rating < 1) missing.push("rating");
    if (text.trim().length < limits.textMin) missing.push("text");
    if (name.trim().length < 1) missing.push("name");
    if (!consent) missing.push("consent");
    setGaps(missing);
    if (missing.length > 0) {
      setError(null);
      formRef.current
        ?.querySelector(`[data-gap="${missing[0]}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setError(null);
    setState("sending");
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, rating, text, name, country, consent, lang: locale }),
      });
      if (response.ok) {
        setState("done");
        // After the route accepted it, and with no parameters, per src/lib/analytics.ts.
        trackEvent("review_sent");
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(
        body.error === "link"
          ? labels.errorLink
          : body.error === "decided"
            ? labels.errorDecided
            : body.error === "declined"
              ? labels.errorDeclined
              : body.error === "invalid"
                ? labels.errorInvalid
                : labels.errorGeneric,
      );
    } catch {
      setError(labels.errorGeneric);
    }
    setState("idle");
  }

  if (state === "done") {
    return (
      <p role="status" className="mt-8 rounded-panel bg-surface px-6 py-5 text-[15px] leading-relaxed">
        {labels.thanks}
      </p>
    );
  }

  const field =
    "mt-1.5 w-full rounded-box border border-hairline bg-bg px-3.5 py-3 text-[15px] focus:border-primary focus:outline-none";

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onFocus={markStarted}
      className="mt-8 flex flex-col gap-6"
      noValidate
    >
      <fieldset data-gap="rating" className="scroll-mt-32">
        <legend className="text-[14px] font-semibold">{labels.rating}</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  clear("rating");
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`block px-1 text-[34px] leading-none peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary ${
                  value <= rating ? "text-deep-gold" : "text-hairline"
                }`}
              >
                ★
              </span>
              <span className="sr-only">{labels.star.replace("{n}", String(value))}</span>
            </label>
          ))}
        </div>
        {gaps.includes("rating") ? <Gap text={labels.pickRating} /> : null}
      </fieldset>

      <label data-gap="text" className="block scroll-mt-32">
        <span className="text-[14px] font-semibold">{labels.text}</span>
        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (event.target.value.trim().length >= limits.textMin) clear("text");
          }}
          rows={7}
          maxLength={limits.textMax}
          className={field}
        />
        {/* The hint until they start, then the count of what is left, then nothing. Red only
            once they have tried to send short. */}
        {text.trim().length === 0 ? (
          <span className={`mt-1 block text-[12.5px] ${gaps.includes("text") ? "text-deep-red" : "text-muted"}`}>
            {labels.textHint}
          </span>
        ) : remaining > 0 ? (
          <span
            aria-live="polite"
            className={`mt-1 block text-[12.5px] ${gaps.includes("text") ? "text-deep-red" : "text-muted"}`}
          >
            {labels.textRemaining.replace("{n}", String(remaining))}
          </span>
        ) : null}
      </label>

      <label data-gap="name" className="block scroll-mt-32">
        <span className="text-[14px] font-semibold">{labels.name}</span>
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clear("name");
          }}
          maxLength={limits.nameMax}
          autoComplete="given-name"
          className={field}
        />
        {gaps.includes("name") ? (
          <Gap text={labels.needName} />
        ) : (
          <span className="mt-1 block text-[12.5px] text-muted">{labels.nameHint}</span>
        )}
      </label>

      <label className="block">
        <span className="text-[14px] font-semibold">{labels.country}</span>
        <input
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          maxLength={limits.countryMax}
          autoComplete="country-name"
          className={field}
        />
      </label>

      <div data-gap="consent" className="scroll-mt-32">
        <label className="flex items-start gap-3 text-[14px] leading-normal">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              clear("consent");
            }}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>{labels.consent}</span>
        </label>
        {gaps.includes("consent") ? <Gap text={labels.needConsent} /> : null}
      </div>

      {error ? (
        <p role="alert" className="text-[14px] font-semibold text-deep-red">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={state === "sending"} className="pill-primary self-start">
        {state === "sending" ? labels.sending : labels.submit}
      </button>
    </form>
  );
}

function Gap({ text }: { text: string }) {
  return <span className="mt-1.5 block text-[12.5px] text-deep-red">{text}</span>;
}
