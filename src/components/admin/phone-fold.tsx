"use client";

import { useState, type ReactNode } from "react";

/**
 * Something a phone shows behind a button and a wider screen always shows: a list's filters
 * put six drop-downs above its first record on a phone. Open from the start when `open` is
 * set, so a filtered list shows what it is filtered by.
 */
export function PhoneFold({ label, open: initial = false, children }: { label: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border border-hairline bg-bg px-4 text-sm font-semibold text-text sm:hidden"
      >
        {open ? `Hide ${label.toLowerCase()}` : label}
      </button>
      <div className={`${open ? "block" : "hidden"} sm:block`}>{children}</div>
    </div>
  );
}
