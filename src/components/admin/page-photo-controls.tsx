"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { INPUT, Label } from "@/components/admin/fields";
import { ALT_MAX, type PageChange } from "@/lib/admin/page-photos";

const BUTTON = "text-xs font-semibold text-primary hover:underline disabled:opacity-40";

/** What a person can do with one photo of a house that has a page, under its picture. */
export function PagePhotoControls({ propertyId, file, on, first }: { propertyId: string; file: string; on: boolean; first: boolean }) {
  const router = useRouter();
  const field = useId();
  const [asking, setAsking] = useState(false);
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(change: PageChange) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/page-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: propertyId, ...change }),
      });
      if (response.ok) {
        setAsking(false);
        setAlt("");
        // Only the photos are read again, so an edit not yet saved in the form stays as typed.
        router.refresh();
      } else {
        const answer = (await response.json().catch(() => ({}))) as { error?: string };
        setError(answer.error ?? "The change was not saved.");
      }
    } catch {
      setError("The change could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-1">
      {on ? (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {first ? (
            <span className="text-xs text-muted">First</span>
          ) : (
            <button type="button" className={BUTTON} disabled={busy} onClick={() => send({ action: "first", file })}>
              Make first
            </button>
          )}
          <button type="button" className={BUTTON} disabled={busy} onClick={() => send({ action: "remove", file })}>
            Take off
          </button>
        </span>
      ) : asking ? (
        <div className="space-y-2">
          <div>
            <Label htmlFor={field} label="What it shows, in English" />
            <input
              id={field}
              className={INPUT}
              value={alt}
              maxLength={ALT_MAX}
              disabled={busy}
              autoFocus
              onChange={(event) => setAlt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                void send({ action: "add", file, alt });
              }}
            />
          </div>
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <button type="button" className={BUTTON} disabled={busy || alt.trim().length < 5} onClick={() => send({ action: "add", file, alt })}>
              {busy ? "Adding" : "Add"}
            </button>
            <button type="button" className={BUTTON} disabled={busy} onClick={() => setAsking(false)}>
              Cancel
            </button>
          </span>
        </div>
      ) : (
        <button type="button" className={BUTTON} onClick={() => setAsking(true)}>
          Add to page
        </button>
      )}
      <p role="alert" className="text-xs text-deep-red">
        {error}
      </p>
    </div>
  );
}
