"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { recount } from "@/components/admin/admin-nav";
import { INPUT } from "@/components/admin/fields";
import { ANSWERED_ON } from "@/lib/admin/enquiry-match";
import { ADMIN_OWNERS, ADMIN_PARTNERS, ADMIN_ROOT, NEW_RECORD } from "@/lib/admin/routes";

/** The presses on an enquiry and on a lead waiting for a reply. Every rule is the route's. */

const BUTTON =
  "inline-flex min-h-11 items-center rounded-full border border-hairline bg-bg px-3 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-2 disabled:opacity-50 sm:min-h-8";

function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        recount();
        router.refresh();
      } else {
        const answer = (await response.json().catch(() => ({}))) as { error?: string };
        setError(answer.error ?? "It did not save.");
      }
    } catch {
      setError("It could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }
  return { busy, error, send };
}

function Refusal({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="basis-full text-xs text-deep-red">
      {error}
    </p>
  ) : null;
}

export type RecordChoice = { id: string; label: string };

export function EnquiryActions({ chat, who, records, suggested }: { chat: string; who: string; records: RecordChoice[]; suggested?: string }) {
  const { busy, error, send } = useSend();
  const [open, setOpen] = useState<"" | "join" | "aside">(suggested ? "join" : "");
  const [record, setRecord] = useState(suggested ?? "");
  const from = `?enquiry=${chat}`;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`Sort ${who}`}>
      <Link className={BUTTON} href={`${ADMIN_ROOT}/leads/${NEW_RECORD}${from}`}>
        Renter lead
      </Link>
      <Link className={BUTTON} href={`${ADMIN_OWNERS}/${NEW_RECORD}${from}`}>
        Owner lead
      </Link>
      <Link className={BUTTON} href={`${ADMIN_PARTNERS}/${NEW_RECORD}${from}`}>
        Partner
      </Link>
      <button type="button" className={BUTTON} aria-expanded={open === "join"} onClick={() => setOpen(open === "join" ? "" : "join")}>
        Already in the CRM
      </button>
      <button type="button" className={BUTTON} aria-expanded={open === "aside"} onClick={() => setOpen(open === "aside" ? "" : "aside")}>
        Not a lead
      </button>
      {open === "join" ? (
        <div className="flex basis-full flex-wrap items-center gap-2">
          <select aria-label="Which record" className={`${INPUT} max-w-md`} value={record} onChange={(event) => setRecord(event.target.value)}>
            <option value="">Which record?</option>
            {records.map((one) => (
              <option key={one.id} value={one.id}>
                {one.label}
              </option>
            ))}
          </select>
          <button type="button" className={BUTTON} disabled={busy || !record} onClick={() => send({ do: "join", chat, recordId: record })}>
            Join
          </button>
        </div>
      ) : null}
      {open === "aside" ? (
        <div className="flex basis-full flex-wrap items-center gap-2">
          {(
            [
              ["guest", "Guest"],
              ["supplier", "Supplier"],
              ["other", "Other"],
            ] as const
          ).map(([as, label]) => (
            <button key={as} type="button" className={BUTTON} disabled={busy} onClick={() => send({ do: "set-aside", chat, as })}>
              {label}
            </button>
          ))}
          <span className="text-xs text-muted">A supplier stays off the list. A guest or other comes back if they write after 30 days.</span>
        </div>
      ) : null}
      <Refusal error={error} />
    </div>
  );
}

export function UndoButton({ chat, who }: { chat: string; who: string }) {
  const { busy, error, send } = useSend();
  return (
    <>
      <button type="button" className={BUTTON} disabled={busy} aria-label={`Put ${who} back on the list`} onClick={() => send({ do: "undo", chat })}>
        Undo
      </button>
      <Refusal error={error} />
    </>
  );
}

export function AnsweredButton({ chat, until, recordId }: { chat: string; until: number; recordId: string }) {
  const { busy, error, send } = useSend();
  const [open, setOpen] = useState(false);
  const answered = (on: string) => send({ do: "answered", chat, until, recordId, on });
  return (
    <div className="flex flex-wrap items-center gap-2 sm:max-w-sm sm:justify-end">
      <button type="button" className={BUTTON} disabled={busy} aria-expanded={open} aria-label={`${recordId} was answered`} onClick={() => setOpen(!open)}>
        Answered
      </button>
      {open ? (
        <>
          {ANSWERED_ON.map((on) => (
            <button key={on} type="button" className={BUTTON} disabled={busy} onClick={() => answered(on)}>
              {on.charAt(0).toUpperCase() + on.slice(1)}
            </button>
          ))}
          <button type="button" className={BUTTON} disabled={busy} onClick={() => answered("none")}>
            No answer needed
          </button>
        </>
      ) : null}
      <Refusal error={error} />
    </div>
  );
}
