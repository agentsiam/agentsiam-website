"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { INPUT } from "@/components/admin/fields";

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
  const [message, setMessage] = useState("");
  const choice = choices.find((one) => one.id === picked);

  async function link() {
    if (!picked || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "property", id: picked, changes: { owner_lead_id: leadId } }),
      });
      const answer = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage(answer.error ?? "The link was not saved.");
      } else {
        setPicked("");
        router.refresh();
      }
    } catch {
      setMessage("The link could not be sent. Check the connection and try again.");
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
      {message ? <p className="mt-1 text-xs text-deep-red">{message}</p> : null}
    </div>
  );
}
