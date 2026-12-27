"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";

/** Adds the house, and answers what went wrong or an empty string. */
async function addHouse(leadId: string, propertyId: string): Promise<string> {
  try {
    const response = await fetch("/api/admin/owner-delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", leadId, propertyId }),
    });
    if (response.ok) return "";
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return body.error ?? "The house was not added.";
  } catch {
    return "The house could not be sent. Check the connection and try again.";
  }
}

/** The same add for one house in the list of those that fit. */
export function AddHouseButton({ leadId, propertyId, name }: { leadId: string; propertyId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="text-right">
      <button
        type="button"
        disabled={busy}
        aria-label={`Add ${name}`}
        onClick={async () => {
          setBusy(true);
          const problem = await addHouse(leadId, propertyId);
          setError(problem);
          if (!problem) router.refresh();
          setBusy(false);
        }}
        className="rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2 disabled:opacity-40"
      >
        {busy ? "Adding" : "Add"}
      </button>
      {error ? (
        <p role="alert" className="mt-1 max-w-56 text-xs text-deep-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Puts a house already in the property pool to this renter: it joins the houses offered, and
 * its pool row records the lead in `offered_to`. The same route and the same blocked check as
 * the button beside a house that fits, for one that is not in that list.
 */
export function AddPoolHouse({ leadId, houses }: { leadId: string; houses: { id: string; label: string }[] }) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (houses.length === 0) return null;

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!choice) return;
    setBusy(true);
    setError("");
    const problem = await addHouse(leadId, choice);
    if (problem) setError(problem);
    else {
      setChoice("");
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-64">
        <Label htmlFor="add-pool-house" label="Add a house from the pool" />
        <select
          id="add-pool-house"
          className={INPUT}
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
        >
          <option value="">Choose a house</option>
          {houses.map((house) => (
            <option key={house.id} value={house.id}>
              {house.label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={!choice || busy}
        className="rounded-full border border-hairline px-4 py-2 text-sm font-semibold text-text transition-colors duration-150 hover:bg-surface-2 disabled:opacity-40"
      >
        {busy ? "Adding" : "Add"}
      </button>
      {error ? (
        <p role="alert" className="basis-full text-sm text-deep-red">
          {error}
        </p>
      ) : null}
    </form>
  );
}
