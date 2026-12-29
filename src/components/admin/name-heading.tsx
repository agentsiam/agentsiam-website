"use client";

import { useState } from "react";
import { nameMissing, shownName } from "@/lib/admin/names";
import { nothingChanged, SAVED_PARAM } from "@/lib/admin/saved";

/**
 * A saved person's heading, and the one obvious place to correct it: the name and the nickname,
 * edited where they are read. It saves through the same route as the form below, which carries
 * the change to the person's other records.
 */
export function NameHeading({
  kind,
  id,
  name,
  nickname = "",
  showId = true,
}: {
  kind: "renter" | "owner" | "partner" | "contact";
  id: string;
  name: string;
  nickname?: string;
  showId?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(name);
  const [nick, setNick] = useState(nickname);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const missing = nameMissing(name);

  function start() {
    // A stand-in is not a name to correct, so the box opens empty for the real one.
    setFull(missing ? "" : name);
    setNick(nickname);
    setError("");
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const changes: Record<string, string> = {};
    // Left empty over a stand-in, the stand-in stays: a nickname alone can be saved.
    const nextName = full.trim() || (missing ? name : "");
    if (!nextName) {
      setError("Write the name.");
      return;
    }
    if (nextName !== name) changes.name = nextName;
    if (nick.trim() !== nickname) changes.nickname = nick.trim();
    if (Object.keys(changes).length === 0) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError("");
    const opened: Record<string, string> = { name, nickname };
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          id,
          changes,
          expect: Object.fromEntries(Object.keys(changes).map((key) => [key, opened[key]])),
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok || nothingChanged(response.status, body)) {
        // A full load, so the form below opens on the new name too.
        const url = new URL(window.location.href);
        url.hash = "";
        url.searchParams.set(SAVED_PARAM, id);
        window.location.assign(url.toString());
        setBusy(false);
        return;
      }
      setError(body.error ?? "The save did not land.");
    } catch {
      setError("The save could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  const box = "mt-1 w-full rounded-box border border-hairline bg-bg px-3 py-2 text-sm text-text";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1>
          {showId ? `${id} ` : ""}
          {shownName({ name, nickname }) || "No name"}
        </h1>
        {open ? null : (
          <button
            type="button"
            onClick={start}
            className="shrink-0 rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
          >
            {missing ? "Add name" : "Edit name"}
          </button>
        )}
      </div>
      {open ? (
        <form onSubmit={save} autoComplete="off" className="mt-3 rounded-panel border border-hairline bg-bg p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-muted">
              Name
              <input autoFocus value={full} onChange={(event) => setFull(event.target.value)} className={box} />
            </label>
            <label className="text-xs font-semibold text-muted">
              Nickname
              <input value={nick} onChange={(event) => setNick(event.target.value)} className={box} />
            </label>
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-deep-red">
              {error}
            </p>
          ) : null}
          <div className="mt-4 flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Saving" : "Save name"}
            </button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="px-2 py-1.5 text-sm text-muted hover:text-text">
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
