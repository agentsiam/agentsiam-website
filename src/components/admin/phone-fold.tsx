"use client";

import { useState, type ReactNode } from "react";

/**
 * Something a phone shows behind a button and a wider screen always shows: a list's filters
 * put six drop-downs above its first record on a phone. Open from the start when `open` is
 * set, so a filtered list shows what it is filtered by. With `always`, a wide screen folds it
 * too: for a list with more filters than fit beside each other.
 */
export function PhoneFold({ label, open: initial = false, always = false, children }: { label: string; open?: boolean; always?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`rounded-full border border-hairline bg-bg px-4 text-sm font-semibold text-text ${always ? "sm:py-1.5" : "sm:hidden"}`}
      >
        {open ? `Hide ${label.toLowerCase()}` : label}
      </button>
      <div className={`${open ? "block" : "hidden"} ${always ? "sm:mt-3" : "sm:block"}`}>{children}</div>
    </div>
  );
}
