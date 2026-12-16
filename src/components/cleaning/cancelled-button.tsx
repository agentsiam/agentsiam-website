"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryButton } from "@/components/cleaning/buttons";
import { CLEANING_API_CANCELLED } from "@/lib/cleaning/routes";
import { teamStrings, written, type TeamLang } from "@/lib/cleaning/strings";

/** One cancelled clean, acknowledged. One button each, so it is that clean she has read. */
export function CancelledButton({ slug, lang }: { slug: string; lang: TeamLang }) {
  const router = useRouter();
  const t = teamStrings(lang);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(CLEANING_API_CANCELLED, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      if (response.ok) router.refresh();
      else setFailed(true);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <>
      <button type="button" onClick={confirm} disabled={busy} className={`${primaryButton} mt-4 h-[52px] w-full px-4 text-[16px]`}>
        {written(t.cancelledButton)}
      </button>
      {failed ? <p role="alert" className="mt-2 text-[15px] text-deep-red">{written(t.cancelledFailed)}</p> : null}
    </>
  );
}
