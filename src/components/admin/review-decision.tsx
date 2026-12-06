"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recount } from "@/components/admin/admin-nav";
import { DECLINE_REASONS } from "@/lib/guest-reviews/types";

/** Publish, or decline with a reason from the fixed list. */
export function ReviewDecision({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: "publish" | "decline") {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/admin/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Could not save.");
      return;
    }
    router.refresh();
    // The tab badges count what is waiting, and this changed it without leaving the page.
    recount();
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      {status !== "published" ? (
        <button type="button" disabled={busy} onClick={() => decide("publish")} className="pill-primary py-2 text-[13px]">
          Publish
        </button>
      ) : null}
      <select
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="rounded-[10px] border border-hairline bg-bg px-2 py-2 text-[13px]"
        aria-label="Reason to decline"
      >
        <option value="">Decline because…</option>
        {Object.entries(DECLINE_REASONS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy || !reason}
        onClick={() => decide("decline")}
        className="rounded-full border border-hairline px-4 py-2 text-[13px] font-semibold disabled:opacity-40"
      >
        Decline
      </button>
      {error ? <span className="text-deep-red">{error}</span> : null}
    </div>
  );
}
