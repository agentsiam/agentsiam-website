"use client";

import { useState } from "react";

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
};

/**
 * The review form. Validation here is a courtesy that saves a round trip; /api/review checks
 * every field again and is the one that counts.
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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const valid =
      rating >= 1 &&
      text.trim().length >= limits.textMin &&
      name.trim().length >= 1 &&
      consent;
    if (!valid) {
      setError(labels.errorInvalid);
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
    "mt-1.5 w-full rounded-[12px] border border-hairline bg-bg px-3.5 py-3 text-[15px] focus:border-primary focus:outline-none";

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-6" noValidate>
      <fieldset>
        <legend className="text-[14px] font-semibold">{labels.rating}</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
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
      </fieldset>

      <label className="block">
        <span className="text-[14px] font-semibold">{labels.text}</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={7}
          maxLength={limits.textMax}
          className={field}
        />
        <span className="mt-1 block text-[12.5px] text-muted">{labels.textHint}</span>
      </label>

      <label className="block">
        <span className="text-[14px] font-semibold">{labels.name}</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={limits.nameMax}
          autoComplete="given-name"
          className={field}
        />
        <span className="mt-1 block text-[12.5px] text-muted">{labels.nameHint}</span>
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

      <label className="flex items-start gap-3 text-[14px] leading-normal">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>{labels.consent}</span>
      </label>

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
