"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AVAILABILITY_CHANNELS,
  AVAILABILITY_SOURCES,
  FREE_CURRENT_DAYS,
  headline,
  kindWords,
  periodsOf,
  rangeWords,
  sourcesWords,
  spanWords,
  toldWords,
  WITHDRAWN,
  type AvailabilityEntry,
  type AvailabilityPeriod,
  type NightKind,
} from "@/lib/admin/availability";
import { daysBetween, proseDate } from "@/lib/admin/dates";
import { ADDED_PARAM } from "@/lib/admin/saved";
import { otaCheckLinks, type OtaLink } from "@/lib/admin/ota-links";

/**
 * A pool house's availability on its own page: one calendar from today on, worked out from every
 * answer the owner or the listing gave, and a short form to add an answer that shows the
 * calendar it will make before it is saved. Nights already past are not shown; the file keeps
 * them. The answers a period rests on are folded under it, for whoever needs the exact words,
 * each with a Correct link: the same form, filled in with what that answer says.
 */

const INPUT = "mt-1 w-full rounded-box border border-border bg-bg px-3 py-2 text-sm text-text";
const LABEL = "block text-xs font-semibold text-muted";

const TONE: Record<NightKind, string> = {
  booked: "bg-wash-red text-deep-red",
  free: "bg-wash-green text-deep-green",
  listing: "bg-wash-green text-deep-green",
  recheck: "bg-wash-gold text-deep-gold",
  unknown: "bg-surface-2 text-muted",
};

/** What the calendar says and nothing else, to tell whether an answer would change it. */
function shape(periods: AvailabilityPeriod[]): string {
  return periods.map((period) => `${period.kind} ${period.from} ${period.to}`).join("|");
}

export function AvailabilityPanel({
  propertyId,
  entries,
  unreadable,
  today,
  problem,
  listings,
}: {
  propertyId: string;
  /** This house's answers, every one, past included. */
  entries: AvailabilityEntry[];
  /** Rows for this house that a hand edit left unreadable, by id. */
  unreadable: string[];
  today: string;
  /** Why the answers could not be read, when they could not. */
  problem: string | null;
  /** The house's Booking.com and Agoda listing links, to open for a person to read. */
  listings?: { booking_url?: string; agoda_url?: string };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  /** The answer being corrected, or null while a new one is added. */
  const [correcting, setCorrecting] = useState<AvailabilityEntry | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [state, setState] = useState<"booked" | "free" | typeof WITHDRAWN>("booked");
  const [toldOn, setToldOn] = useState(today);
  const [source, setSource] = useState<string>("owner");
  const [channel, setChannel] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const periods = periodsOf(entries, propertyId, today);
  const withdrawing = state === WITHDRAWN;
  const kept = correcting ? entries.filter((entry) => entry !== correcting) : entries;
  // The calendar as it will read once the answer in the form is saved. Its id sorts after every
  // real one, as the id the store gives it will.
  const draft = withdrawing
    ? periodsOf(kept, propertyId, today)
    : from && (!to || from < to) && toldOn
      ? periodsOf(
          [
            ...kept,
            {
              availability_id: "AV-~",
              property_id: propertyId,
              from_date: from,
              to_date: to,
              state,
              source,
              channel,
              told_on: toldOn,
              recorded_by: "",
              note,
            },
          ],
          propertyId,
          today,
        )
      : null;
  const changes = draft !== null && shape(draft) !== shape(periods);
  // Opened with the dates being recorded, once both are in and in order.
  const links = listings ? otaCheckLinks(listings, from && to && from < to ? { checkIn: from, checkOut: to } : null) : [];

  function show(entry: AvailabilityEntry | null) {
    setCorrecting(entry);
    setFrom(entry?.from_date ?? "");
    setTo(entry?.to_date ?? "");
    setState(entry?.state === "free" ? "free" : "booked");
    setToldOn(entry?.told_on ?? today);
    setSource(entry?.source || "owner");
    setChannel(entry?.channel ?? "");
    setNote(entry?.note ?? "");
    setError("");
    setOpen(true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: propertyId,
          // Taking an answer back copies its dates, so the row says by itself what it undid.
          from_date: withdrawing && correcting ? correcting.from_date : from,
          to_date: withdrawing && correcting ? correcting.to_date : to,
          state,
          source: withdrawing && correcting ? correcting.source : source,
          channel: withdrawing && correcting ? correcting.channel : channel,
          told_on: withdrawing ? today : toldOn,
          note,
          replaces: correcting?.availability_id ?? "",
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
      if (response.ok && body.id) {
        const url = new URL(window.location.href);
        url.searchParams.set(ADDED_PARAM, body.id);
        // Drawn again in place rather than reloaded, so an edit not saved in the form above stays.
        router.replace(`${url.pathname}${url.search}`, { scroll: false });
        router.refresh();
        setOpen(false);
        setCorrecting(null);
        setBusy(false);
        return;
      }
      setError(body.error ?? "The answer was not saved.");
    } catch {
      setError("The answer could not be sent, so nothing was saved.");
    }
    setBusy(false);
  }

  return (
    <section id="availability" className="mt-5 scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-text">Availability</h2>
        <span className="text-xs text-muted">
          The owner&apos;s word, not Beds24. A free answer is current for {FREE_CURRENT_DAYS} days.
        </span>
      </div>

      {problem ? <p className="mt-3 rounded-[10px] bg-wash-red p-3 text-deep-red">{problem}</p> : null}

      {!problem && periods.length === 0 ? (
        <p className="mt-3 text-muted">No answer on record for today or later.</p>
      ) : null}

      {periods.length > 0 ? (
        <>
          <p className="mt-3 font-semibold text-text">{headline(periods)}</p>
          <PeriodList periods={periods} onCorrect={problem ? undefined : show} />
          {periods[periods.length - 1].to ? (
            <p className="mt-2 text-xs text-muted">
              Nothing on record from {proseDate(periods[periods.length - 1].to)}.
            </p>
          ) : null}
        </>
      ) : null}

      {unreadable.length > 0 ? (
        <p className="mt-3 rounded-[10px] bg-wash-gold p-3 text-deep-gold">
          {unreadable.join(", ")} cannot be read: a date or the state is not in the form the file
          takes. Put it right in property-availability.csv; until then it counts for nothing.
        </p>
      ) : null}

      {links.length > 0 && !open ? <ListingLinks links={links} label="Read it on" /> : null}

      {!problem && !open ? (
        <button
          type="button"
          onClick={() => show(null)}
          className="mt-4 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
        >
          Add an answer
        </button>
      ) : null}

      {!problem && open ? (
        <form
          key={correcting?.availability_id ?? "new"}
          onSubmit={submit}
          className="mt-4 rounded-panel border border-hairline bg-surface-2 p-4"
        >
          {correcting ? (
            <div className="mb-4">
              <h3 className="font-semibold text-text">Correct {correcting.availability_id}</h3>
              <p className="text-xs text-muted">
                {rangeWords(correcting)}, {toldWords(correcting)}. It stops counting once this is saved, and stays in
                the file.
              </p>
            </div>
          ) : null}
          {error ? <p className="mb-3 text-sm text-deep-red">{error}</p> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {withdrawing ? null : (
            <>
            <div>
              <label htmlFor="av-from" className={LABEL}>
                From, the first night
              </label>
              <input id="av-from" type="date" autoFocus={correcting !== null} className={INPUT} value={from} onChange={(e) => setFrom(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="av-to" className={LABEL}>
                To, the check-out day (empty if no end given)
              </label>
              <input id="av-to" type="date" className={INPUT} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </div>
            {links.length > 0 ? (
              <div className="sm:col-span-2 -mt-2">
                <ListingLinks links={links} label={from && to && from < to ? "Check these dates on" : "Put in the dates, then check on"} />
              </div>
            ) : null}
            </>
            )}
            <fieldset className="sm:col-span-2">
              <legend className={LABEL}>What the owner said</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
                {(correcting ? (["booked", "free", WITHDRAWN] as const) : (["booked", "free"] as const)).map((option) => (
                  <label key={option} className="inline-flex items-center gap-2 text-text">
                    <input
                          type="radio"
                      name="av-state"
                      value={option}
                      checked={state === option}
                      onChange={() => {
                        setState(option);
                        // The old answer's words are not the reason it is taken back.
                        if (option === WITHDRAWN) setNote("");
                        else if (withdrawing) setNote(correcting?.note ?? "");
                      }}
                    />
                    {option === "booked"
                      ? "Booked, not free"
                      : option === "free"
                        ? "Free"
                        : "Nothing, it was recorded by mistake"}
                  </label>
                ))}
              </div>
            </fieldset>
            {withdrawing ? null : (
            <>
            <div>
              <label htmlFor="av-told" className={LABEL}>
                Told on
              </label>
              <input id="av-told" type="date" className={INPUT} value={toldOn} max={today} onChange={(e) => setToldOn(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="av-channel" className={LABEL}>
                Channel
              </label>
              <select id="av-channel" className={INPUT} value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="">Not recorded</option>
                {AVAILABILITY_CHANNELS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="av-source" className={LABEL}>
                Who said it
              </label>
              <select id="av-source" className={INPUT} value={source} onChange={(e) => setSource(e.target.value)}>
                {AVAILABILITY_SOURCES.map((option) => (
                  <option key={option} value={option}>
                    {option === "owner" ? "The owner" : "The listing's calendar"}
                  </option>
                ))}
              </select>
            </div>
            </>
            )}
            <div className={withdrawing ? "sm:col-span-2" : undefined}>
              <label htmlFor="av-note" className={LABEL}>
                Note
              </label>
              <input
                id="av-note"
                className={INPUT}
                placeholder={withdrawing ? "What went wrong, if it helps" : "Their words, or where the screenshot is"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
          {draft ? (
            <div className="mt-4 rounded-[10px] bg-bg p-3">
              <p className="text-xs font-semibold text-muted">
                {changes
                  ? "Once saved, the house will read"
                  : correcting
                    ? "This will not change the calendar from today on."
                    : "This will not change the calendar: it already reads this way, a newer answer covers these nights, or the owner's booking stands over the listing."}
              </p>
              {changes && draft.length > 0 ? <PeriodList periods={draft} /> : null}
              {changes && draft.length === 0 ? (
                <p className="mt-2 text-muted">No answer on record for today or later.</p>
              ) : null}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy || (!withdrawing && (!from || !toldOn))}
              className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Saving" : withdrawing ? "Take it back" : correcting ? "Save correction" : "Save answer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCorrecting(null);
              }}
              className="rounded-full border border-hairline px-4 py-2 text-sm text-text"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

/** The calendar, one line per period. With `onCorrect`, each period's answers fold out under it,
 * each with its Correct link. */
function PeriodList({
  periods,
  onCorrect,
}: {
  periods: AvailabilityPeriod[];
  onCorrect?: (entry: AvailabilityEntry) => void;
}) {
  return (
    <ul className="mt-2 divide-y divide-hairline">
      {periods.map((period) => {
        const nights = period.to ? (daysBetween(period.from, period.to) ?? 0) : null;
        return (
          <li key={period.from} className="py-2.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono font-medium text-text">
                {spanWords(period.from, period.to)}
              </span>
              <span className={`rounded-box px-2 py-0.5 text-xs font-semibold ${TONE[period.kind]}`}>
                {kindWords(period.kind)}
              </span>
              {nights === null ? null : (
                <span className="text-muted">
                  {nights} {nights === 1 ? "night" : "nights"}
                </span>
              )}
            </div>
            {period.listingOpen.length > 0 ? (
              <p className="mt-1 text-xs text-deep-gold">
                The listing shows {period.listingOpen.map((open) => spanWords(open.from, open.to)).join(", ")} free.
                The owner&apos;s booking stands until they say otherwise.
              </p>
            ) : null}
            {onCorrect && period.entries.length > 0 ? (
              <details className="mt-1 text-xs text-muted">
                <summary className="cursor-pointer">{sourcesWords(period)}</summary>
                <ul className="mt-1 space-y-2 border-l border-hairline pl-3">
                  {period.entries.map((entry) => (
                    <li key={entry.availability_id}>
                      <span className="text-text">{rangeWords(entry)}</span>, {toldWords(entry)}
                      {entry.note ? <span className="block text-text">{entry.note}</span> : null}
                      <span className="block">
                        {entry.availability_id}, recorded by {entry.recorded_by || "nobody named"}
                        {entry.replaces ? `, corrects ${entry.replaces}` : ""}{" "}
                        <button
                          type="button"
                          onClick={() => onCorrect(entry)}
                          className="ml-1 font-semibold text-primary underline"
                          aria-label={`Correct ${entry.availability_id}`}
                        >
                          Correct
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The house's Booking.com and Agoda links on one quiet line. Opened by a person, never fetched. */
function ListingLinks({ links, label }: { links: OtaLink[]; label: string }) {
  return (
    <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <span className="text-muted">{label}</span>
      {links.map((link) => (
        <a key={link.site} href={link.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
          {link.site}
        </a>
      ))}
    </p>
  );
}
