"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { recount } from "@/components/admin/admin-nav";
import { DateChips } from "@/components/admin/reschedule";
import { MultiSelect } from "@/components/admin/row-form";
import { proseDate } from "@/lib/admin/dates";
import { nothingChanged } from "@/lib/admin/saved";

/** The cells a move can change, as the board read them when it was drawn. */
export type BoardCells = { stage: string; next_action_date: string; lost_reason: string };

// A move draws the board again, and the card is drawn in its new column as a new control, so
// the control that had focus is gone and focus would drop to the top of the page. The move is
// remembered here, and the card's control takes focus once it is drawn with the lead as it
// now is. It is forgotten after a while, so a later refresh cannot pull focus to it.
let refocus: { id: string; from: string; at: number } | null = null;
// A refusal said on a card that is then drawn in another column would leave with the old
// control; it is carried to the new one.
const carried = new Map<string, string>();
const announcers = new Set<(text: string) => void>();

function cellsKey(cells: BoardCells): string {
  return [cells.stage, cells.next_action_date, cells.lost_reason].join("\n");
}

function announce(text: string) {
  announcers.forEach((listener) => listener(text));
}

/**
 * The board's own live region: what a move did, said for a screen reader and shown for a few
 * seconds. It sits on the board rather than on a card, because the card a move was made on is
 * drawn again in another column and anything it was saying goes with it.
 */
export function BoardNotice() {
  const [text, setText] = useState("");
  useEffect(() => {
    let timer = 0;
    const listener = (next: string) => {
      setText(next);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setText(""), 6000);
    };
    announcers.add(listener);
    return () => {
      announcers.delete(listener);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
      {text ? <p className="max-w-md rounded-box bg-ink px-4 py-2 text-center text-sm font-semibold text-bg shadow-lg">{text}</p> : null}
    </div>
  );
}

/**
 * Moving an owner or guest lead to another stage from its board, without opening it.
 *
 * Pick the stage, then Move: never on the change of the list alone, because arrowing through
 * a closed select fires a change for every stage passed. Two stages ask for one thing more,
 * as the CRM README does: lost asks why, and nurture asks when to pick the lead up again,
 * offering the date the row already holds. The route checks both again, so a refusal from it
 * is shown here as it is written.
 *
 * Each move is sent with what the card showed for the cells it changes, as `expect`. A board
 * is drawn once and can sit open for an hour: without it a move from a stale board wrote over
 * a lead a colleague had since marked lost, or put the board's old date over a newer one. The
 * route refuses such a move with 409, and the board is drawn again to show the lead as it is.
 */
export function StageMove({
  kind,
  id,
  stage,
  stages,
  nextDate,
  cells,
  lostReasons,
  houses = [],
}: {
  kind: "owner" | "renter";
  id: string;
  stage: string;
  stages: readonly string[];
  /** The codes `lost` takes, from the CRM README's list. */
  lostReasons: readonly string[];
  /** The IDs of an owner's pool houses that are still open. */
  houses?: string[];
  nextDate: string;
  /** The row's cells as stored, untrimmed, for `expect`. */
  cells: BoardCells;
}) {
  const router = useRouter();
  const field = useId();
  const select = useRef<HTMLSelectElement>(null);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(nextDate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => carried.get(id) ?? "");
  // A refusal is announced by the board's notice, so the card does not say it twice.
  const [quiet, setQuiet] = useState(() => carried.has(id));
  const key = cellsKey(cells);

  useEffect(() => {
    carried.delete(id);
    if (!refocus || refocus.id !== id) return;
    if (Date.now() - refocus.at > 15000) {
      refocus = null;
      return;
    }
    if (refocus.from === key) return;
    refocus = null;
    select.current?.focus();
  }, [id, key]);

  async function move(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;
    const changes: Record<string, string> = { stage: target };
    if (target === "lost") changes.lost_reason = reason.trim();
    if (target === "nurture") changes.next_action_date = date;
    const expect: Record<string, string> = {};
    for (const column of Object.keys(changes)) expect[column] = cells[column as keyof BoardCells];
    setBusy(true);
    setError("");
    setQuiet(false);
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, changes, expect }),
      });
      if (response.ok) {
        setTarget("");
        setReason("");
        refocus = { id, from: key, at: Date.now() };
        announce(
          target === "nurture"
            ? `Moved ${id} to nurture, to pick up again on ${proseDate(date)}.`
            : `Moved ${id} to ${target}.`,
        );
        recount();
        router.refresh();
      } else if (response.status === 409) {
        const text = `${id} was not moved: someone changed it after this board was opened. The board now shows it as it is.`;
        setTarget("");
        setError(text);
        setQuiet(true);
        carried.set(id, text);
        refocus = { id, from: key, at: Date.now() };
        announce(text);
        recount();
        router.refresh();
      } else {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (nothingChanged(response.status, body)) {
          // The file already held this move, made since the board was drawn: not a failure.
          setTarget("");
          setReason("");
          refocus = { id, from: key, at: Date.now() };
          announce(`Nothing to save: ${id} was already at ${target}. The board now shows it as it is.`);
          router.refresh();
        } else {
          setError(body.error ?? "The move did not save.");
        }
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
          ref={select}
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
          {/* Named for its lead: a board read by a screen reader is a list of buttons, and fifty
              all called "Move" cannot be told apart. */}
          <span className="sr-only"> {id}</span>
        </button>
      </div>
      {target === "lost" ? (
        <fieldset className="mt-2 text-xs">
          <legend className="font-semibold text-muted">Lost reason: what happened goes in the lead&apos;s history</legend>
          <MultiSelect field={{ options: lostReasons }} value={reason} onChange={setReason} />
          {houses.length > 0 ? (
            <p className="mt-2 text-muted">
              {houses.join(", ")} {houses.length === 1 ? "stays" : "stay"} in the pool. If we can no longer offer{" "}
              {houses.length === 1 ? "it" : "them"}, open the lead after this move to close {houses.length === 1 ? "it" : "them"}.
            </p>
          ) : null}
        </fieldset>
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
        <p role={quiet ? undefined : "alert"} className="mt-2 text-xs text-deep-red">
          {error}
        </p>
      ) : null}
    </form>
  );
}
