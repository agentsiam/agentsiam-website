"use client";

import { useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";
import type { EraseResult } from "@/lib/admin/erase";

/**
 * Erases a lead's personal data, for a person who asked us to delete it. Asks for the ID to be
 * typed, because nothing in the admin can bring it back. The answer stays on screen: it names
 * what somebody still has to remove by hand.
 */
export function EraseLead({ id, refusal }: { id: string; refusal: string | null }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<EraseResult | null>(null);

  async function erase() {
    if (busy || typed.trim() !== id) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/erase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, confirm: typed.trim() }),
      });
      const answer = (await response.json().catch(() => ({}))) as EraseResult & { error?: string };
      if (response.ok) setDone(answer);
      else setError(answer.error ?? "Nothing was erased.");
    } catch {
      setError("The request got no answer. Reload the page to see whether the lead was erased.");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <section role="status" className="mt-8 rounded-panel border border-hairline bg-wash-gold p-5 text-sm text-deep-gold">
        <h2 className="text-base font-semibold">{id} is erased. Copy this list before you leave the page</h2>
        <List title="Removed" lines={done.erased} />
        {done.mentioned.length > 0 ? <List title="May still name them, so read and clean these" lines={done.mentioned} /> : null}
        <List title="Remove by hand" lines={done.byHand} />
        <button type="button" onClick={() => window.location.reload()} className="mt-4 font-semibold underline">
          Reload the lead
        </button>
      </section>
    );
  }

  return (
    <details className="mt-8 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <summary className="cursor-pointer font-semibold text-text">Erase personal data</summary>
      <p className="mt-2 text-muted">
        For a person who asked us to delete what we hold about them. To stop working a lead, set its stage to lost instead.
      </p>
      <p className="mt-2 text-muted">
        This empties their name, contact details, notes and history, deletes their enquiry, shortlist and the LINE and
        WhatsApp messages kept on this site, and closes the lead. It cannot be undone here.
      </p>
      {refusal ? (
        <p className="mt-3 text-deep-red">{refusal}</p>
      ) : (
        <div className="mt-3 max-w-md">
          <Label htmlFor="erase-confirm" label={`Type ${id} to confirm`} />
          <input
            id="erase-confirm"
            className={INPUT}
            value={typed}
            autoComplete="off"
            onChange={(event) => setTyped(event.target.value)}
          />
          <button
            type="button"
            onClick={erase}
            disabled={busy || typed.trim() !== id}
            className="mt-3 rounded-full bg-deep-red px-4 py-2 text-sm font-semibold text-white transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
          >
            {busy ? "Erasing" : "Erase personal data"}
          </button>
        </div>
      )}
      <p role="alert" className="mt-2 text-xs text-deep-red">
        {error}
      </p>
    </details>
  );
}

function List({ title, lines }: { title: string; lines: string[] }) {
  return (
    <>
      <p className="mt-3 font-semibold">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {lines.map((line) => (
          <li key={line} className="wrap-anywhere">
            {line}
          </li>
        ))}
      </ul>
    </>
  );
}
