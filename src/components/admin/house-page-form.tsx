"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";
import type { PageInput } from "@/lib/admin/house-page";
import { QUESTIONS, RULES, STANDARD_ANSWERS, type HouseQuestion, type HouseRule } from "@/lib/listed-house";

const LANGUAGES = [["en", "English"], ["th", "Thai"], ["zh", "Chinese"]] as const;
type Language = (typeof LANGUAGES)[number][0];

const RULE_LABELS: Record<HouseRule, string> = {
  "no-pets": "No pets",
  "no-smoking-indoors": "No smoking indoors",
  "no-events": "No parties or events",
  "children-on-stairs": "Toddlers need watching on the stairs and the roof terrace",
};
const QUESTION_LABELS: Record<HouseQuestion, string> = {
  pets: "Pets",
  parking: "Parking",
  min_stay: "Shortest stay",
  address: "When guests get the address",
  exact: "How exact the numbers are",
  pool: "Pool",
};
const ANSWER_LABELS: { [Q in HouseQuestion]: Record<(typeof STANDARD_ANSWERS)[Q][number], string> } = {
  pets: { ask: "Tell us, and we ask the owner", yes: "Yes, dogs and cats", "not-set": "The owner has no policy yet" },
  parking: { gated: "Gated, number of spaces confirmed on enquiry" },
  min_stay: { month: "One month, let by the month only", "owner-sets": "The owner sets it for the dates" },
  address: { agreed: "Once the stay is agreed", confirmed: "When the booking is confirmed" },
  exact: { published: "The owner's published figures, times measured by us" },
  pool: { private: "Its own pool, children need an adult", "private-overlooked": "Its own pool, not seen from every room" },
};
const OWN = "own";

/** One language as the form holds it: lists are lines of text, as a person types them. */
type Draft = {
  tagline: string;
  description: string;
  title: string;
  summary: string;
  limits: string;
  facts: string;
  price_note: string;
  answers: Partial<Record<HouseQuestion, string>>;
};

const words = (value: unknown) => (typeof value === "string" ? value : "");
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const lines = (value: unknown, between: string) => (Array.isArray(value) ? value.map(words).join(between) : "");

function draftOf(value: unknown): Draft {
  const from = record(value);
  return {
    tagline: words(from.tagline),
    description: lines(from.description, "\n\n"),
    title: words(from.title),
    summary: words(from.summary),
    limits: lines(from.limits, "\n"),
    facts: Array.isArray(from.facts) ? from.facts.map((one) => `${words(record(one).label)}: ${words(record(one).value)}`).join("\n") : "",
    price_note: words(from.price_note),
    answers: record(from.answers) as Draft["answers"],
  };
}

function wordsOf(draft: Draft, own: HouseQuestion[]) {
  const split = (value: string, at: RegExp) => value.split(at).map((one) => one.trim()).filter(Boolean);
  return {
    tagline: draft.tagline.trim(),
    description: split(draft.description, /\n\s*\n/),
    title: draft.title.trim(),
    summary: draft.summary.trim(),
    limits: split(draft.limits, /\n/),
    // The colon Chinese is typed with counts too.
    facts: split(draft.facts, /\n/).map((line) => {
      const at = line.search(/[:：]/);
      return at < 0 ? { label: line, value: "" } : { label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
    }),
    price_note: draft.price_note.trim(),
    answers: Object.fromEntries(own.map((question) => [question, (draft.answers[question] ?? "").trim()])),
  };
}

const BUTTON = "rounded-full px-4 py-2 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 disabled:opacity-40";

/**
 * A house's page on agentsiam.com: the switch, and every word and detail that is not a field of its
 * record. What it saves is page.json in the house's photo folder.
 */
export function HousePageForm({
  propertyId,
  file,
  stamp,
  live,
  name,
  point,
  closed,
  needs,
  suggested,
  auto,
}: {
  propertyId: string;
  /** page.json as it is, null when there is none, or why it cannot be read. */
  file: unknown;
  stamp: string;
  /** The address the site shows it at now, or null. */
  live: string | null;
  name: string;
  point: string;
  closed: boolean;
  /** What it still needs before it can be shown. */
  needs: string[];
  suggested: string;
  /** What the record answers by itself. */
  auto: { guests: number | null; nights: number | null };
}) {
  const router = useRouter();
  const id = useId();
  const from = record(file);
  const on = from.show === true || (live !== null && from.show !== false);
  const checkedName = words(record(from.checked).name);
  const checkedPoint = words(record(from.checked).point);
  const [language, setLanguage] = useState<Language>("en");
  const [drafts, setDrafts] = useState(() => Object.fromEntries(LANGUAGES.map(([key]) => [key, draftOf(record(from.words)[key])])) as Record<Language, Draft>);
  const [address, setAddress] = useState(words(from.address) || suggested);
  const [card, setCard] = useState(words(from.card));
  const [radius, setRadius] = useState(from.map_radius ? String(from.map_radius) : "");
  const [rules, setRules] = useState<string[]>(Array.isArray(from.rules) ? from.rules.map(words) : []);
  const [answers, setAnswers] = useState<Partial<Record<HouseQuestion, string>>>(() => {
    const own = record(record(record(from.words).en).answers);
    return { ...(record(from.answers) as Record<string, string>), ...Object.fromEntries(Object.keys(own).map((question) => [question, OWN])) };
  });
  const rated = record(from.rating);
  const [rating, setRating] = useState({ value: rated.value ? String(rated.value) : "", count: rated.count ? String(rated.count) : "", source: words(rated.source), read_on: words(rated.read_on) });
  const [checked, setChecked] = useState(false);
  const [ownerYes, setOwnerYes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  if (typeof file === "string") {
    return (
      <section id="page" className="mt-5 scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
        <h2 className="text-base font-semibold text-text">Page on agentsiam.com</h2>
        <p className="mt-2 text-deep-red">{file}</p>
      </section>
    );
  }

  async function send(body: Record<string, unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const response = await fetch("/api/admin/house-page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: propertyId, ...body }),
      });
      if (response.ok) {
        setSaved(done);
        setChecked(false);
        setOwnerYes(false);
        // Only this record is read again, so an edit not yet saved elsewhere on the page stays.
        router.refresh();
      } else {
        const answer = (await response.json().catch(() => ({}))) as { error?: string };
        setError(answer.error ?? "The change was not saved.");
      }
    } catch {
      setError("The change could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  function save() {
    const own = QUESTIONS.filter((question) => answers[question] === OWN);
    const page: PageInput = {
      address: address.trim(),
      card: card.trim(),
      map_radius: radius.trim() ? Number(radius) : null,
      rating:
        rating.value.trim() || rating.source.trim() || rating.read_on
          ? { value: Number(rating.value), ...(rating.count.trim() ? { count: Number(rating.count) } : {}), source: rating.source.trim(), read_on: rating.read_on }
          : null,
      rules: RULES.filter((rule) => rules.includes(rule)),
      answers: Object.fromEntries(QUESTIONS.filter((question) => answers[question] && answers[question] !== OWN).map((question) => [question, answers[question] as string])),
      words: Object.fromEntries(LANGUAGES.map(([key]) => [key, wordsOf(drafts[key], own)])) as PageInput["words"],
    };
    void send({ action: "save", page, checked, seen: stamp }, on ? "Saved. The page changes within the hour." : "Saved.");
  }

  const draft = drafts[language];
  const label = LANGUAGES.find(([key]) => key === language)?.[1];
  const set = (change: Partial<Draft>) => setDrafts({ ...drafts, [language]: { ...draft, ...change } });
  const area = (key: "tagline" | "description" | "title" | "summary" | "limits" | "facts" | "price_note", says: string, rows: number, hint?: string) => (
    <div>
      <Label htmlFor={`${id}-${key}`} label={says} hint={hint} />
      <textarea id={`${id}-${key}`} lang={language} rows={rows} className={INPUT} value={draft[key]} disabled={busy} onChange={(event) => set({ [key]: event.target.value })} />
    </div>
  );
  const short = (key: string, says: string, value: string, change: (value: string) => void, more: { hint?: string; type?: string; disabled?: boolean } = {}) => (
    <div>
      <Label htmlFor={`${id}-${key}`} label={says} hint={more.hint} />
      <input id={`${id}-${key}`} type={more.type ?? "text"} className={INPUT} value={value} disabled={busy || more.disabled} onChange={(event) => change(event.target.value)} />
    </div>
  );
  const changedCheck = on && (checkedName !== name.trim() || checkedPoint.replace(/\s/g, "") !== point.replace(/\s/g, ""));

  return (
    <section
      id="page"
      className="mt-5 scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm"
      // It sits inside the record's own form, which Enter in a text box would send.
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-text">Page on agentsiam.com</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? "bg-wash-green text-deep-green" : "bg-surface-2 text-muted"}`}>
          {on ? (live ? "Shown" : "Going up") : live ? "Coming down" : "Not shown"}
        </span>
      </div>
      {live ? (
        <p className="mt-1">
          <a href={`/${live}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">
            agentsiam.com/{live}
          </a>
        </p>
      ) : null}

      {on ? (
        <div className="mt-3">
          <button type="button" disabled={busy} className={`${BUTTON} border border-hairline text-text`} onClick={() => send({ action: "off" }, "Switched off. The page is gone within the hour.")}>
            Take off agentsiam.com
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {needs.length > 0 ? (
            <>
              <p className="font-semibold text-text">Before it can be shown</p>
              <ul className="list-disc space-y-1 pl-5 text-muted">
                {needs.map((need) => (
                  <li key={need}>{need.charAt(0).toUpperCase() + need.slice(1)}</li>
                ))}
              </ul>
            </>
          ) : (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={ownerYes} disabled={busy} onChange={(event) => setOwnerYes(event.target.checked)} />
              <span>I looked at the saved screenshot, and it shows the owner&apos;s yes to the fee and to using the photos.</span>
            </label>
          )}
          <button
            type="button"
            disabled={busy || needs.length > 0 || !ownerYes}
            className={`${BUTTON} bg-ink text-bg`}
            onClick={() => send({ action: "on", owner_yes: ownerYes }, "Switched on. The page is up within the hour.")}
          >
            Show on agentsiam.com
          </button>
        </div>
      )}

      {changedCheck ? (
        <p className="mt-3 rounded-box bg-wash-gold p-3 text-deep-gold">
          The page still says {checkedName || "no name"}, with its map circle at {checkedPoint || "no point"}. The record has changed since. To
          show the record&apos;s, open the words, tick the check and save.
        </p>
      ) : null}

      {closed && !on ? null : (
        <details className="mt-4 border-t border-hairline pt-4" open={file === null ? undefined : !on}>
          <summary className="cursor-pointer font-semibold text-text">Words and details</summary>
          <p className="mt-2 text-muted">
            Bedrooms, beds, price, features, landmarks and the other facts come from the record above. Here is only what it has no field for.
          </p>

          <div role="group" aria-label="Language" className="mt-4 flex gap-2">
            {LANGUAGES.map(([key, says]) => (
              <button key={key} type="button" aria-pressed={language === key} onClick={() => setLanguage(key)} className={`rounded-full px-3 py-1 text-xs font-semibold ${language === key ? "bg-ink text-bg" : "bg-surface-2 text-text"}`}>
                {says}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-3">
            {area("tagline", `Line under the name, ${label}`, 2)}
            {area("description", `Description, ${label}`, 8, "An empty line starts a new paragraph.")}
            {area("title", `Google title, ${label}`, 1)}
            {area("summary", `Google description, ${label}`, 2)}
            {area("limits", `Limits to know before booking, ${label}`, 2, "One a line. The same number in every language.")}
            {area("facts", `Extra facts, ${label}`, 2, "One a line, such as Land: 1,412 m². The same number in every language.")}
            {area("price_note", `Not in the price, ${label}`, 1, "Such as electricity, water or a deposit.")}
          </div>

          <h3 className="mt-5 font-semibold text-text">Questions guests ask</h3>
          <p className="mt-1 text-muted">
            {auto.guests === null ? "How many people is left off, because the record does not say." : `How many people: ${auto.guests}, from the record.`}{" "}
            {auto.nights === null ? "" : `Shortest stay: ${auto.nights} nights from the record, unless you answer it here.`}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {QUESTIONS.map((question) => (
              <div key={question}>
                <Label htmlFor={`${id}-q-${question}`} label={QUESTION_LABELS[question]} />
                <select
                  id={`${id}-q-${question}`}
                  className={INPUT}
                  value={answers[question] ?? ""}
                  disabled={busy}
                  onChange={(event) => setAnswers({ ...answers, [question]: event.target.value || undefined })}
                >
                  <option value="">Left off the page</option>
                  {STANDARD_ANSWERS[question].map((one) => (
                    <option key={one} value={one}>
                      {(ANSWER_LABELS[question] as Record<string, string>)[one]}
                    </option>
                  ))}
                  <option value={OWN}>Its own answer</option>
                </select>
                {answers[question] === OWN ? (
                  <textarea
                    aria-label={`${QUESTION_LABELS[question]}, ${label}`}
                    lang={language}
                    rows={3}
                    className={INPUT}
                    placeholder={`In ${label}`}
                    value={draft.answers[question] ?? ""}
                    disabled={busy}
                    onChange={(event) => set({ answers: { ...draft.answers, [question]: event.target.value } })}
                  />
                ) : null}
              </div>
            ))}
          </div>

          <fieldset className="mt-5">
            <legend className="font-semibold text-text">House rules</legend>
            <div className="mt-2 space-y-1.5">
              {RULES.map((rule) => (
                <label key={rule} className="flex items-start gap-2">
                  <input type="checkbox" className="mt-0.5" checked={rules.includes(rule)} disabled={busy} onChange={(event) => setRules(event.target.checked ? [...rules, rule] : rules.filter((one) => one !== rule))} />
                  <span>{RULE_LABELS[rule]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {short("address", "Page address", address, setAddress, {
              hint: words(from.since) ? "It has been public, so it stays." : "agentsiam.com/ and then this. It cannot change once shown.",
              disabled: words(from.since) !== "",
            })}
            {short("card", "Share card, in English", card, setCard, { hint: "After the name, such as: a two-bedroom house in Hang Dong, Chiang Mai" })}
            {short("radius", "Map circle in metres", radius, setRadius, { hint: "Blank is 600.", type: "number" })}
            {short("stars", "Guest rating", rating.value, (value) => setRating({ ...rating, value }), { hint: "As the platform shows it, such as 4.75" })}
            {short("count", "Number of reviews", rating.count, (count) => setRating({ ...rating, count }), { type: "number" })}
            {short("source", "Rated on", rating.source, (source) => setRating({ ...rating, source }), { hint: "Such as Airbnb" })}
            {short("read", "Rating read on", rating.read_on, (read_on) => setRating({ ...rating, read_on }), { type: "date" })}
          </div>

          <label className="mt-5 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5" checked={checked} disabled={busy} onChange={(event) => setChecked(event.target.checked)} />
            <span>
              Checked: guests may see the name <strong>{name || "(none yet)"}</strong> and a map circle at <strong>{point || "(no public point yet)"}</strong>,
              and the words match the record.
            </span>
          </label>
          <button type="button" disabled={busy} className={`${BUTTON} mt-3 bg-ink text-bg`} onClick={save}>
            {busy ? "Saving" : "Save words and details"}
          </button>
        </details>
      )}
      <p role="status" className="mt-2 text-xs text-deep-green">
        {saved}
      </p>
      <p role="alert" className="mt-1 text-xs text-deep-red">
        {error}
      </p>
    </section>
  );
}
