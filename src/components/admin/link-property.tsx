"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { INPUT } from "@/components/admin/fields";
import { nothingChanged } from "@/lib/admin/saved";

export type PoolChoice = { id: string; name: string; linkedTo: string };

/**
 * Links a property already in the pool to this lead, by writing the lead's ID into that
 * property's Owner lead field: the pool row is where the link is kept, so this changes the
 * property and not the lead.
 *
 * Drawn inside the lead's own form, so it is a button and not a form of its own.
 */
export function LinkProperty({ leadId, choices }: { leadId: string; choices: PoolChoice[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: "", failed: false });
  const choice = choices.find((one) => one.id === picked);

  async function link() {
    if (!picked || busy) return;
    setBusy(true);
    setMessage({ text: "", failed: false });
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // With the lead the list showed it linked to, so a property a colleague has linked
        // elsewhere since is not taken from that lead without a word.
        body: JSON.stringify({
          kind: "property",
          id: picked,
          changes: { owner_lead_id: leadId },
          expect: { owner_lead_id: choice?.linkedTo ?? "" },
        }),
      });
      const answer = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) {
        setPicked("");
        router.refresh();
      } else if (nothingChanged(response.status, answer)) {
        setMessage({ text: `${picked} was already linked to this lead.`, failed: false });
        setPicked("");
        router.refresh();
      } else {
        setMessage({ text: answer.error ?? "The link was not saved.", failed: true });
        // A 409 means the list is out of date: draw it again with where each property is now.
        if (response.status === 409) router.refresh();
      }
    } catch {
      setMessage({ text: "The link could not be sent. Check the connection and try again.", failed: true });
    }
    setBusy(false);
  }

  if (choices.length === 0) return null;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-xs text-muted" htmlFor="link-property">
          Add a property from the pool
          <select
            id="link-property"
            className={INPUT}
            value={picked}
            onChange={(event) => setPicked(event.target.value)}
          >
            <option value="">choose one</option>
            {choices.map((one) => (
              <option key={one.id} value={one.id}>
                {one.id} {one.name}
                {one.linkedTo ? ` (now linked to ${one.linkedTo})` : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={link}
          disabled={!picked || busy}
          className="rounded-box border border-hairline px-3 py-2 text-sm font-semibold text-text transition-colors duration-150 hover:bg-surface-2 disabled:opacity-50"
        >
          {busy ? "Linking" : "Link"}
        </button>
      </div>
      {choice?.linkedTo ? (
        <p className="mt-1 text-xs text-muted">
          Linking moves it from {choice.linkedTo} to this lead.
        </p>
      ) : null}
      <p role="status" className={`mt-1 text-xs ${message.failed ? "text-deep-red" : "text-text"}`}>
        {message.text}
      </p>
    </div>
  );
}
