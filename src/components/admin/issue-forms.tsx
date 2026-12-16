"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { recount } from "@/components/admin/admin-nav";
import { shrinkPhoto } from "@/lib/cleaning/shrink";
import type { Issue } from "@/lib/issues/issues";
import { ADMIN_API_ISSUE_PHOTO, ADMIN_API_ISSUES, MAX_ISSUE_PHOTOS, MAX_ISSUE_TEXT } from "@/lib/issues/routes";

const FIELD = "mt-1 block w-full rounded-box border border-hairline bg-bg px-2 py-1.5 text-sm text-text";
const BUTTON = "rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-bg disabled:opacity-40";

async function post(payload: Record<string, unknown>): Promise<string> {
  try {
    const response = await fetch(ADMIN_API_ISSUES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return response.ok ? "" : (body.error ?? "That did not work.");
  } catch {
    return "The request could not be sent.";
  }
}

function Fields({ issue }: { issue?: Issue }) {
  return (
    <>
      <label className="block text-xs text-muted">
        What is wrong
        <textarea name="what" rows={2} required maxLength={MAX_ISSUE_TEXT} defaultValue={issue?.what} className={FIELD} />
      </label>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs text-muted">
          Where
          <input name="where" defaultValue={issue?.where} autoComplete="off" className={FIELD} />
        </label>
        <label className="text-xs text-muted">
          Who fixes it
          <input name="fixer" defaultValue={issue?.fixer} autoComplete="off" className={FIELD} />
        </label>
        <label className="text-xs text-muted">
          Cost, THB
          <input name="cost" inputMode="numeric" defaultValue={issue?.cost ?? ""} autoComplete="off" className={FIELD} />
        </label>
      </div>
    </>
  );
}

/** Log an issue on a booking, or at the house itself when `booking` is null. */
export function NewIssue({ booking }: { booking: number | null }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    const shrunk = await Promise.all(picked.map((file) => shrinkPhoto(file)));
    setPhotos((before) => [...before, ...shrunk].slice(0, MAX_ISSUE_PHOTOS));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setMessage("");
    const paths: string[] = [];
    for (const file of photos) {
      const answer = await fetch(ADMIN_API_ISSUE_PHOTO, {
        method: "POST", headers: { "Content-Type": file.type || "image/jpeg" }, body: file,
      }).then((r) => r.json() as Promise<{ path?: string }>).catch(() => ({ path: undefined }));
      if (!answer.path) {
        setMessage("A photo did not upload, so nothing was logged. Try again, or remove the photos.");
        setBusy(false);
        return;
      }
      paths.push(answer.path);
    }
    const error = await post({ ...fields, action: "add", booking, photos: paths });
    setBusy(false);
    setMessage(error);
    if (error) return;
    form.current?.reset();
    setPhotos([]);
    recount();
    router.refresh();
  }

  return (
    <details className="mt-3 rounded-panel border border-hairline bg-bg p-4">
      <summary className="cursor-pointer text-sm font-semibold text-text">Log an issue</summary>
      <form ref={form} onSubmit={save} className="mt-3">
        <Fields />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="text-xs text-muted">
            Photos, up to {MAX_ISSUE_PHOTOS}
            <input type="file" accept="image/*" multiple onChange={choose} className="mt-1 block text-xs" />
          </label>
          {photos.length > 0 ? (
            <button type="button" onClick={() => setPhotos([])} className="text-xs font-semibold text-muted underline">
              Remove {photos.length} {photos.length === 1 ? "photo" : "photos"}
            </button>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className={BUTTON}>{busy ? "Saving" : "Log it"}</button>
          <p role="status" className="text-xs text-deep-red">{message}</p>
        </div>
      </form>
    </details>
  );
}

/** Change an issue, close it, or open it again. */
export function ChangeIssue({ issue }: { issue: Issue }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const pressed = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const closed = pressed?.value === "toggle" ? !issue.closedAt : Boolean(issue.closedAt);
    setBusy(true);
    const error = await post({ ...fields, action: "change", id: issue.id, closed });
    setBusy(false);
    setMessage(error || "Saved.");
    if (error) return;
    recount();
    router.refresh();
  }

  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs font-semibold text-muted">Change or {issue.closedAt ? "reopen" : "close"}</summary>
      <form onSubmit={save} className="mt-3">
        <Fields issue={issue} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" value="save" disabled={busy} className={BUTTON}>Save</button>
          <button
            type="submit" value="toggle" disabled={busy}
            className="rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-text disabled:opacity-40"
          >
            {issue.closedAt ? "Save and reopen" : "Save and close"}
          </button>
          <p role="status" className="text-xs text-muted">{message}</p>
        </div>
      </form>
    </details>
  );
}

/** Log what the team wrote on a clean as an issue, its photographs copied with it. */
export function LogMessage(props: { slug: string; person: string; comment: string; booking: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function log() {
    if (busy) return;
    setBusy(true);
    const error = await post({ action: "from-message", ...props });
    setBusy(false);
    setMessage(error);
    if (error) return;
    recount();
    router.refresh();
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <button
        type="button" onClick={log} disabled={busy}
        className="rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-text disabled:opacity-40"
      >
        {busy ? "Logging" : "Log as an issue"}
      </button>
      {message ? <p role="status" className="text-xs text-deep-red">{message}</p> : null}
    </div>
  );
}
