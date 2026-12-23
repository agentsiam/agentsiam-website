"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Sends one test email of each head to our own mailbox, in the language on screen. */
export function EmailTest({ locale, language, to, ready }: { locale: string; language: string; to: string; ready: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setDone(null);
    setError(null);
    try {
      const response = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      if (response.ok) {
        setDone(`Three test emails are on their way to ${to}.`);
      } else {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "The test could not be sent.");
        router.refresh();
      }
    } catch {
      setError("No answer from the site. Look in the mailbox before sending again.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button
        type="button"
        disabled={busy || !ready}
        onClick={send}
        className="pill-primary py-2 text-[13px] disabled:opacity-40"
      >
        {busy ? "Sending…" : `Send three tests in ${language}`}
      </button>
      <span role="status" className={error ? "text-deep-red" : "text-muted"}>
        {error ?? done ?? (ready ? `They go to ${to} and nowhere else.` : "This deployment has no key for Resend, so it can show the emails and not send them.")}
      </span>
    </div>
  );
}
