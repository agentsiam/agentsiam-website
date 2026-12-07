"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recount } from "@/components/admin/admin-nav";
import { Caption, INPUT, Label } from "@/components/admin/fields";
import { MultiSelect } from "@/components/admin/row-form";
import { DateChips } from "@/components/admin/reschedule";
import { nothingChanged } from "@/lib/admin/saved";

/**
 * A renter lead's next step, edited where it is read: stage, who owns it, the next action and
 * its date, and the lost reason. Before this the lead page showed them as text and changing one
 * meant the whole edit form on another page.
 *
 * Saves only what changed, through the same route and the same stage rule as the edit form,
 * with what the page was drawn from sent as `expect`, so a page left open cannot overwrite a
 * change someone else has saved since.
 */

type Values = { stage: string; owner: string; next_action: string; next_action_date: string; lost_reason: string };

const KEYS: (keyof Values)[] = ["stage", "owner", "next_action", "next_action_date", "lost_reason"];

/** A date input takes ISO only; a cell written 05/12/2026 is shown that way and kept unless changed. */
function asIso(value: string): string {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  return dmy ? `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}` : "";
}

export function NextStepEditor({
  id,
  saved,
  stages,
  people,
  lostReasons,
}: {
  id: string;
  /** The five cells as the file holds them, when the page was drawn. */
  saved: Values;
  stages: readonly string[];
  people: readonly string[];
  /** The lost reasons a renter lead takes, from the CRM README's list. */
  lostReasons: readonly string[];
}) {
  const router = useRouter();
  const drawn: Values = { ...saved, next_action_date: asIso(saved.next_action_date) || saved.next_action_date };
  // What the file holds as far as this form knows: the page's values, then each save it makes,
  // so a second save before the page has refreshed is checked against the first, not refused.
  const [stored, setStored] = useState<Values>(saved);
  const [start, setStart] = useState<Values>(drawn);
  const [form, setForm] = useState<Values>(drawn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const changes = Object.fromEntries(KEYS.filter((key) => form[key] !== start[key]).map((key) => [key, form[key]]));
  const dirty = Object.keys(changes).length > 0;
  const set = (key: keyof Values) => (value: string) => {
    setDone("");
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty) return;
    setBusy(true);
    setError("");
    try {
      const expect = Object.fromEntries(Object.keys(changes).map((key) => [key, stored[key as keyof Values]]));
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "renter", id, changes, expect }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok || nothingChanged(response.status, body)) {
        setStored((current) => ({ ...current, ...changes }));
        setStart(form);
        setDone("Saved.");
        recount();
        router.refresh();
      } else if (response.status === 409) {
        setError(`Not saved: someone changed ${id} after this page was opened. Reload to see it as it is now.`);
      } else {
        setError(body.error ?? "The next step did not save.");
      }
    } catch {
      setError("The next step could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-4">
      <div>
        <Label htmlFor="ns-action" label="Next action" />
        <textarea
          id="ns-action"
          className={INPUT}
          rows={2}
          value={form.next_action}
          onChange={(event) => set("next_action")(event.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="ns-date" label="Next action date" />
          <input
            id="ns-date"
            type="date"
            className={INPUT}
            value={asIso(form.next_action_date)}
            onChange={(event) => set("next_action_date")(event.target.value)}
          />
          <DateChips onPick={set("next_action_date")} />
        </div>
        <div>
          <Label htmlFor="ns-stage" label="Stage" />
          <select id="ns-stage" className={INPUT} value={form.stage} onChange={(event) => set("stage")(event.target.value)}>
            {stages.includes(form.stage) ? null : <option value={form.stage}>{form.stage || "not set"}</option>}
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="ns-owner" label="Owned by" />
          <select id="ns-owner" className={INPUT} value={form.owner} onChange={(event) => set("owner")(event.target.value)}>
            <option value="">not set</option>
            {people.includes(form.owner) || !form.owner ? null : <option value={form.owner}>{form.owner}</option>}
            {people.map((person) => (
              <option key={person} value={person}>
                {person}
              </option>
            ))}
          </select>
        </div>
      </div>
      {form.stage === "lost" || form.lost_reason ? (
        <fieldset>
          <Caption as="legend" label="Lost reason" hint="Required once the stage is lost. One or more; say what happened in the history" />
          <MultiSelect field={{ options: lostReasons }} value={form.lost_reason} onChange={set("lost_reason")} />
        </fieldset>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!dirty || busy}
          className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Saving" : "Save next step"}
        </button>
        {dirty && !busy ? (
          <button type="button" className="text-sm text-primary" onClick={() => setForm(start)}>
            Undo changes
          </button>
        ) : null}
        {done && !dirty ? <span role="status" className="text-sm text-deep-green">{done}</span> : null}
        {error ? (
          <span role="alert" className="text-sm text-deep-red">
            {error}
          </span>
        ) : null}
      </div>
    </form>
  );
}
