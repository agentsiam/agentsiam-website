"use client";

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import {
  AVAILABILITY_CHANNELS,
  AVAILABILITY_SOURCES,
  FREE_CURRENT_DAYS,
  isCurrentFree,
  isPast,
  rangeWords,
  toldWords,
  type AvailabilityEntry,
} from "@/lib/admin/availability";
import { ADDED_PARAM } from "@/lib/admin/saved";
import { otaCheckLinks, type OtaLink } from "@/lib/admin/ota-links";

/**
 * A pool house's availability on its own page: every answer the owner or the listing gave,
 * newest first, and a short form to add one. The answer belongs to the house, so whoever is
 * looking for the next renter reads it here and in the guest lead's suggestions.
 *
 * It is drawn inside the property's own form, and a form cannot hold another. So its form element
 * is put at the end of the page and its fields name that form, which keeps Enter, the required
 * dates and Save answer its own.
 */

const INPUT = "mt-1 w-full rounded-box border border-border bg-bg px-3 py-2 text-sm text-text";
const LABEL = "block text-xs font-semibold text-muted";

function tone(entry: AvailabilityEntry, today: string): { label: string; className: string } {
  if (isPast(entry, today)) return { label: "past", className: "bg-surface-2 text-muted" };
  if (entry.state === "booked") return { label: "booked", className: "bg-wash-red text-deep-red" };
  if (isCurrentFree(entry, today)) return { label: "free", className: "bg-wash-green text-deep-green" };
  return { label: "free, recheck", className: "bg-wash-gold text-deep-gold" };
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
  /** This house's answers, newest first. */
  entries: AvailabilityEntry[];
  /** Rows for this house that a hand edit left unreadable, by id. */
  unreadable: string[];
  today: string;
  /** Why the answers could not be read, when they could not. */
  problem: string | null;
  /** The house's Booking.com and Agoda listing links, to open for a person to read. */
  listings?: { booking_url?: string; agoda_url?: string };
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [state, setState] = useState<"booked" | "free">("booked");
  const [toldOn, setToldOn] = useState(today);
  const [source, setSource] = useState<string>("owner");
  const [channel, setChannel] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Opened with the dates being recorded, once both are in and in order.
  const links = listings ? otaCheckLinks(listings, from && to && from < to ? { checkIn: from, checkOut: to } : null) : [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // React hands the event up to the form this is drawn in, which would save the property too.
    event.stopPropagation();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: propertyId,
          from_date: from,
          to_date: to,
          state,
          source,
          channel,
          told_on: toldOn,
          note,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
      if (response.ok && body.id) {
        const url = new URL(window.location.href);
        url.searchParams.set(ADDED_PARAM, body.id);
        window.location.assign(url.toString());
        return;
      }
      setError(body.error ?? "The answer was not saved.");
    } catch {
      setError("The answer could not be sent, so nothing was saved.");
    }
    setBusy(false);
  }

  return (
    <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-text">Availability</h2>
        <span className="text-xs text-muted">
          The owner&apos;s word, not Beds24. A free answer is current for {FREE_CURRENT_DAYS} days.
        </span>
      </div>

      {problem ? <p className="mt-3 rounded-[10px] bg-wash-red p-3 text-deep-red">{problem}</p> : null}

      {!problem && entries.length === 0 ? (
        <p className="mt-3 text-muted">No answer on record yet.</p>
      ) : null}

      {entries.length > 0 ? (
        <ul className="mt-3 divide-y divide-hairline">
          {entries.map((entry) => {
            const shown = tone(entry, today);
            return (
              <li key={entry.availability_id} className="py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className={`rounded-box px-2 py-0.5 text-xs font-semibold ${shown.className}`}>
                    {shown.label}
                  </span>
                  <span className="font-mono font-medium text-text">{rangeWords(entry)}</span>
                  <span className="text-muted">{toldWords(entry)}</span>
                </div>
                {entry.note ? <p className="mt-1 text-text">{entry.note}</p> : null}
                <p className="mt-0.5 text-xs text-muted">
                  {entry.availability_id}, recorded by {entry.recorded_by || "nobody named"}
                </p>
              </li>
            );
          })}
        </ul>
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
          onClick={() => setOpen(true)}
          className="mt-4 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
        >
          Add an answer
        </button>
      ) : null}

      {!problem && open ? (
        <div className="mt-4 rounded-panel border border-hairline bg-surface-2 p-4">
          {createPortal(<form id={formId} onSubmit={submit} />, document.body)}
          {error ? <p className="mb-3 text-sm text-deep-red">{error}</p> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="av-from" className={LABEL}>
                From, the first night
              </label>
              <input id="av-from" form={formId} type="date" className={INPUT} value={from} onChange={(e) => setFrom(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="av-to" className={LABEL}>
                To, the check-out day
              </label>
              <input id="av-to" form={formId} type="date" className={INPUT} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} required />
            </div>
            {links.length > 0 ? (
              <div className="sm:col-span-2 -mt-2">
                <ListingLinks links={links} label={from && to && from < to ? "Check these dates on" : "Put in the dates, then check on"} />
              </div>
            ) : null}
            <fieldset className="sm:col-span-2">
              <legend className={LABEL}>What the owner said</legend>
              <div className="mt-1 flex gap-4">
                {(["booked", "free"] as const).map((option) => (
                  <label key={option} className="inline-flex items-center gap-2 text-text">
                    <input
                      form={formId}
                      type="radio"
                      name="av-state"
                      value={option}
                      checked={state === option}
                      onChange={() => setState(option)}
                    />
                    {option === "booked" ? "Booked, not free" : "Free"}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="av-told" className={LABEL}>
                Told on
              </label>
              <input id="av-told" form={formId} type="date" className={INPUT} value={toldOn} max={today} onChange={(e) => setToldOn(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="av-channel" className={LABEL}>
                Channel
              </label>
              <select id="av-channel" form={formId} className={INPUT} value={channel} onChange={(e) => setChannel(e.target.value)}>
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
              <select id="av-source" form={formId} className={INPUT} value={source} onChange={(e) => setSource(e.target.value)}>
                {AVAILABILITY_SOURCES.map((option) => (
                  <option key={option} value={option}>
                    {option === "owner" ? "The owner" : "The listing's calendar"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="av-note" className={LABEL}>
                Note
              </label>
              <input
                form={formId}
                id="av-note"
                className={INPUT}
                placeholder="Their words, or where the screenshot is"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              form={formId}
              disabled={busy || !from || !to || !toldOn}
              className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Saving" : "Save answer"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-hairline px-4 py-2 text-sm text-text"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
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
