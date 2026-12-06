"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recount } from "@/components/admin/admin-nav";
import { bangkokToday, proseDate, RESCHEDULE_CHOICES } from "@/lib/admin/dates";
import { nothingChanged } from "@/lib/admin/saved";

/**
 * Moving a next action date, the commonest edit in the CRM, without opening the record.
 *
 * Two forms of the same four choices. `DateChips` fills a date input in a form that is saved
 * as a whole; `QuickReschedule` saves at once, one commit per click, through the same route
 * and the same stage rule as every other save. The dates are worked out on the click from the
 * day it is in Chiang Mai, so a page left open overnight still means tomorrow by "Tomorrow".
 */

const CHIP =
  "rounded-full border border-hairline bg-bg px-2.5 py-0.5 text-xs font-medium text-text transition-colors duration-150 hover:bg-surface-2 disabled:opacity-50";

export function DateChips({ onPick }: { onPick: (iso: string) => void }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Quick dates">
      {RESCHEDULE_CHOICES.map((choice) => (
        <button
          key={choice.label}
          type="button"
          className={`${CHIP} min-h-8`}
          onClick={() => onPick(choice.from(bangkokToday()))}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

export function QuickReschedule({
  kind,
  id,
  choices = 3,
  saved,
}: {
  kind: "renter" | "owner" | "partner";
  id: string;
  /** How many of the four choices to offer, from the nearest. */
  choices?: number;
  /** The next action date as stored when the page was drawn. Given, it is sent as `expect`,
   * so a page left open cannot put its choice over a date someone else has since set. */
  saved?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [moved, setMoved] = useState("");
  // On a phone the choices open from one button, so a row carries one thumb-sized target
  // instead of three small ones.
  const [open, setOpen] = useState(false);

  async function move(iso: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          id,
          changes: { next_action_date: iso },
          expect: saved === undefined ? undefined : { next_action_date: saved },
        }),
      });
      if (response.ok) {
        setMoved(`Moved to ${proseDate(iso)}`);
        recount();
        router.refresh();
      } else if (response.status === 409) {
        setError(`Not moved: someone changed ${id} after this page was opened. The page now shows it as it is.`);
        router.refresh();
      } else {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (nothingChanged(response.status, body)) {
          // The date was already the one picked, set since the page was drawn.
          setMoved(`Already on ${proseDate(iso)}`);
          router.refresh();
        } else {
          setError(body.error ?? "The date did not save.");
        }
      }
    } catch {
      setError("The date could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  const buttons = (size: string) =>
    RESCHEDULE_CHOICES.slice(0, choices).map((choice) => (
      <button
        key={choice.label}
        type="button"
        disabled={busy}
        className={`${CHIP} ${size}`}
        onClick={() => {
          setOpen(false);
          move(choice.from(bangkokToday()));
        }}
        aria-label={`Move ${id} to ${choice.label.toLowerCase()}`}
      >
        {choice.label}
      </button>
    ));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex flex-wrap items-center gap-2 sm:hidden">
        <button
          type="button"
          disabled={busy}
          className={`${CHIP} min-h-11 px-4`}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          Move date
        </button>
        {open ? buttons("min-h-11 px-4") : null}
      </div>
      <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
        <span className="text-xs text-muted">Move to</span>
        {buttons("min-h-8")}
      </div>
      {moved && !error ? (
        <span role="status" className="text-xs text-deep-green">
          {moved}
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="text-xs text-deep-red">
          {error}
        </span>
      ) : null}
    </div>
  );
}
