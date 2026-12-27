"use client";

import { useId, useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";
import { CLOSE_REASONS, closedStatus, closedWords, closeProblem, reopenedStatus } from "@/lib/admin/pool-state";

/** Writes the house's status, which is the one place this is kept. The page is loaded again
 * after, so the form opens with the new status rather than the old one. */
async function writeStatus(propertyId: string, from: string, to: string): Promise<string | null> {
  try {
    const response = await fetch("/api/admin/rows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "property", id: propertyId, changes: { status: to }, expect: { status: from } }),
    });
    if (response.ok) {
      window.location.reload();
      return null;
    }
    const answer = (await response.json().catch(() => ({}))) as { error?: string };
    return answer.error ?? "The change was not saved.";
  } catch {
    return "The change could not be sent. Check the connection and try again.";
  }
}

/**
 * Close property: folded, because it is rare. On the house's page it sits at the foot, and on a
 * lost owner lead's page once for each house of theirs still open.
 */
export function CloseProperty({
  propertyId,
  name,
  status,
  page,
  today,
}: {
  propertyId: string;
  /** Given on an owner lead's page, where the button has to say which house. */
  name?: string;
  status: string;
  /** The path of its page on agentsiam.com, when it has one. */
  page: string | null;
  today: string;
}) {
  const field = useId();
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const asks = CLOSE_REASONS.find((one) => one.code === code)?.asks;
  const problem = closeProblem(code, note);

  async function close() {
    if (busy || problem) return;
    setBusy(true);
    setError("");
    const refused = await writeStatus(propertyId, status, closedStatus(code, note, today));
    if (refused) {
      setError(refused);
      setBusy(false);
    }
  }

  return (
    <details className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <summary className="cursor-pointer font-semibold text-text">
        Close property{name ? `: ${propertyId} ${name}` : ""}
      </summary>
      <p className="mt-2 text-muted">
        For a house we will not offer again. It leaves the pool list, cannot be added to a guest lead, and its PDF links
        stop opening. The record is kept and you can reopen it.
      </p>
      <p className="mt-2 text-muted">
        Only taken for some dates? Record that under{" "}
        <a href={name ? `/admin/properties/${propertyId}#availability` : "#availability"} className="text-primary hover:underline">
          Availability
        </a>{" "}
        instead.
      </p>
      {page ? (
        <p className="mt-2 font-semibold text-deep-red">
          Its page on agentsiam.com, {page}, stays up. Switch it off under Page on agentsiam.com, the same day if
          the owner withdrew.
        </p>
      ) : null}
      <div className="mt-3 max-w-md space-y-3">
        <div>
          <Label htmlFor={`${field}-reason`} label="Reason" />
          <select id={`${field}-reason`} className={INPUT} value={code} disabled={busy} onChange={(event) => setCode(event.target.value)}>
            <option value="">Pick a reason</option>
            {CLOSE_REASONS.map((one) => (
              <option key={one.code} value={one.code}>
                {one.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor={`${field}-note`} label={asks ?? "Note, if it helps the next person"} />
          <input id={`${field}-note`} className={INPUT} value={note} maxLength={300} disabled={busy} onChange={(event) => setNote(event.target.value)} />
        </div>
        <button
          type="button"
          onClick={close}
          disabled={busy || Boolean(problem)}
          className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Closing" : "Close property"}
        </button>
        <p className="text-xs text-muted">Save any other edits on this page first: closing reloads it.</p>
      </div>
      <p role="alert" className="mt-2 text-xs text-deep-red">
        {error}
      </p>
    </details>
  );
}

/** Said at the top of a closed house's page, with the way back. */
export function ClosedNotice({ propertyId, status, page }: { propertyId: string; status: string; page: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function reopen() {
    setBusy(true);
    setError("");
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
    const refused = await writeStatus(propertyId, status, reopenedStatus(day));
    if (refused) {
      setError(refused);
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
      <div className="min-w-0">
        <p className="font-semibold">Closed: do not offer this house</p>
        <p className="mt-1 wrap-anywhere">{closedWords(status)}</p>
        {page ? <p className="mt-1 font-semibold">Its page is still on agentsiam.com at {page}. Switch it off below, under Page on agentsiam.com.</p> : null}
        <p role="alert" className="mt-1 text-xs">
          {error}
        </p>
      </div>
      <button
        type="button"
        onClick={reopen}
        disabled={busy}
        className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
      >
        {busy ? "Reopening" : "Reopen"}
      </button>
    </section>
  );
}
