"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recount } from "@/components/admin/admin-nav";

/**
 * The draft as an editable box, with Send and Discard.
 *
 * Send asks once more before it goes, because it is the one button in the admin that
 * reaches a person outside the company and cannot be taken back. What is in the box is what
 * goes, so a word can be changed here rather than sending the draft back to the agent.
 */
export function DraftDecision({
  id,
  text,
  channel,
  blocked,
  mayDecide,
}: {
  id: string;
  text: string;
  channel: string;
  blocked: string | null;
  /** False for a colleague who can read drafts but is not one of DRAFT_APPROVERS. */
  mayDecide: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: "send" | "discard") {
    if (action === "send" && !window.confirm(`Send this on ${channel} now? It cannot be taken back.`)) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/admin/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, text: value }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Could not save.");
    }
    router.refresh();
    // The tab badges count what is waiting, and this changed it without leaving the page.
    recount();
  }

  const edited = value.trim() !== text.trim();
  return (
    <div className="mt-3">
      <label className="block text-xs font-medium text-muted" htmlFor={`draft-${id}`}>
        Message{edited ? " (changed from the draft)" : ""}
      </label>
      <textarea
        id={`draft-${id}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={rowsFor(value)}
        className="mt-1 w-full rounded-[10px] border border-hairline bg-bg p-3 text-[15px] leading-relaxed"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          disabled={busy || !mayDecide || Boolean(blocked) || value.trim() === ""}
          onClick={() => decide("send")}
          className="pill-primary py-2 text-[13px] disabled:opacity-40"
        >
          {busy ? "Working…" : `Send on ${channel}`}
        </button>
        <button
          type="button"
          disabled={busy || !mayDecide}
          onClick={() => decide("discard")}
          className="rounded-full border border-hairline px-4 py-2 text-[13px] font-semibold disabled:opacity-40"
        >
          Discard
        </button>
        {error ? <span className="text-deep-red">{error}</span> : null}
      </div>
    </div>
  );
}

/** Enough rows to show the whole draft on a phone without scrolling inside the box: each
 * line counted by how often it wraps at roughly thirty characters, not just by its breaks. */
function rowsFor(text: string): number {
  const rows = text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 30)), 0);
  return Math.min(16, Math.max(4, rows + 1));
}
