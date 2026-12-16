"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_API_TRANSFERS } from "@/lib/cleaning/routes";
import type { Details } from "@/lib/transfers/details";

const FIELD = "mt-1 block w-full rounded-box border border-hairline bg-bg px-2 py-1.5 text-sm text-text";

/** The flight, the car and the driver of one transfer, saved together. The way and the day are
 * asked for only where the invoice line does not say them. */
export function TransferForm({
  id,
  details,
  askWay,
  timeLabel,
}: {
  id: number;
  details: Details;
  askWay: boolean;
  timeLabel: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setMessage("");
    let error = "";
    try {
      const response = await fetch(ADMIN_API_TRANSFERS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, id }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) error = body.error ?? "That did not work.";
    } catch {
      error = "The request could not be sent.";
    }
    setBusy(false);
    setFailed(error !== "");
    setMessage(error || "Saved.");
    if (!error) router.refresh();
  }

  return (
    <form onSubmit={save} className="mt-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {askWay ? (
          <>
            <label className="text-xs text-muted">
              Pickup or drop-off
              <select name="way" defaultValue={details.way} className={FIELD}>
                <option value="">Not known yet</option>
                <option value="pickup">Pickup</option>
                <option value="drop-off">Drop-off</option>
              </select>
            </label>
            <label className="text-xs text-muted">
              Date
              <input name="date" type="date" defaultValue={details.date} className={FIELD} />
            </label>
          </>
        ) : null}
        <label className="text-xs text-muted">
          Flight number
          <input name="flight" defaultValue={details.flight} autoComplete="off" className={FIELD} />
        </label>
        <label className="text-xs text-muted">
          {timeLabel}
          <input name="time" type="time" defaultValue={details.time} className={FIELD} />
        </label>
        <label className="text-xs text-muted">
          Car
          <select name="car" defaultValue={details.car} className={FIELD}>
            <option value="">Not chosen</option>
            <option value="sedan">Sedan</option>
            <option value="suv">SUV</option>
          </select>
        </label>
        <label className="text-xs text-muted">
          Driver
          <input name="driver" defaultValue={details.driver} autoComplete="off" className={FIELD} />
        </label>
        <label className="text-xs text-muted">
          Driver&rsquo;s phone
          <input name="phone" type="tel" defaultValue={details.phone} autoComplete="off" className={FIELD} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-bg disabled:opacity-40"
        >
          {busy ? "Saving" : "Save"}
        </button>
        <p role="status" className={`text-xs ${failed ? "text-deep-red" : "text-muted"}`}>
          {message}
        </p>
      </div>
    </form>
  );
}
