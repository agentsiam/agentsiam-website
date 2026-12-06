"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";

/**
 * Puts a house already in the property pool to this renter: it joins the houses offered, and
 * its pool row records the lead in `offered_to`. The same route and the same blocked check as
 * the add the lead page has always had, chosen from a list instead of from ranked suggestions.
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
    try {
      const response = await fetch("/api/admin/owner-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", leadId, propertyId: choice }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) {
        setChoice("");
        router.refresh();
      } else {
        setError(body.error ?? "The house was not added.");
      }
    } catch {
      setError("The house could not be sent. Check the connection and try again.");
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
