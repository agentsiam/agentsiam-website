"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DateChips } from "@/components/admin/reschedule";
import { proseDate } from "@/lib/admin/dates";

/**
 * Moving an owner lead to another stage from the board, without opening it.
 *
 * Pick the stage, then Move: never on the change of the list alone, because arrowing through
 * a closed select fires a change for every stage passed. Two stages ask for one thing more,
 * as the CRM README does: lost asks why, and nurture asks when to pick the lead up again,
 * offering the date the row already holds. The route checks both again, so a refusal from it
 * is shown here as it is written.
 */
export function StageMove({
  id,
  stage,
  stages,
  nextDate,
}: {
  id: string;
  stage: string;
  stages: readonly string[];
  nextDate: string;
}) {
  const router = useRouter();
  const field = useId();
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(nextDate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function move(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;
    const changes: Record<string, string> = { stage: target };
    if (target === "lost") changes.lost_reason = reason.trim();
    if (target === "nurture") changes.next_action_date = date;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "owner", id, changes }),
      });
      if (response.ok) {
        setTarget("");
        setReason("");
        router.refresh();
      } else {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "The move did not save.");
      }
    } catch {
      setError("The move could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  const control =
    "rounded-box border border-hairline bg-bg px-2 py-1 text-xs text-text disabled:opacity-50";

  return (
    <form onSubmit={move} className="mt-3 border-t border-hairline pt-3">
      <div className="flex items-center gap-2">
        <label htmlFor={field} className="sr-only">
          Move {id} to stage
        </label>
        <select
          id={field}
          value={target}
          disabled={busy}
          onChange={(event) => {
            setTarget(event.target.value);
            setError("");
          }}
          className={`${control} min-w-0 flex-1`}
        >
          <option value="">Move to</option>
          {stages
            .filter((option) => option !== stage)
            .map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
        </select>
        <button
          type="submit"
          disabled={busy || !target || (target === "lost" && !reason.trim()) || (target === "nurture" && !date)}
          className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Moving" : "Move"}
        </button>
      </div>
      {target === "lost" ? (
        <label className="mt-2 block text-xs font-semibold text-muted">
          Lost reason, in their words where you have them
          <input
            type="text"
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={`${control} mt-1 w-full font-normal`}
          />
        </label>
      ) : null}
      {target === "nurture" ? (
        <div className="mt-2 text-xs font-semibold text-muted">
          <label className="block">
            Pick it up again on
            <input
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={`${control} mt-1 w-full font-normal`}
            />
          </label>
          <DateChips onPick={setDate} />
          {date ? <p className="mt-1 font-normal">{proseDate(date)}</p> : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-deep-red">
          {error}
        </p>
      ) : null}
    </form>
  );
}
