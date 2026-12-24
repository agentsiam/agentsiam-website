"use client";

import { useState } from "react";

/**
 * Opens the property's PDF, with its price or without, built from the CRM at that moment, and copies
 * either link to send. When a fact is missing it is named in the button's place.
 */
export function PdfLink({
  priced,
  unpriced,
  priceGap,
  site,
  missing,
  toCheck,
}: {
  priced: string | null;
  unpriced: string | null;
  priceGap: string | null;
  site: string;
  missing: string[];
  toCheck: string[];
}) {
  const [copied, setCopied] = useState<{ path: string; ok: boolean } | null>(null);
  if (!priced || !unpriced) return null;

  async function copy(path: string) {
    try {
      await navigator.clipboard.writeText(`${site}${path}`);
      setCopied({ path, ok: true });
    } catch {
      setCopied({ path, ok: false });
    }
  }

  if (missing.length > 0) {
    return (
      <p className="mt-4 text-sm text-muted">
        <span className="font-semibold text-text">The PDF needs:</span> {missing.join("; ")}.
      </p>
    );
  }
  const versions = [
    { label: "PDF with price", path: priced, gap: priceGap },
    { label: "PDF without price", path: unpriced, gap: null },
  ];
  return (
    <div className="mt-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {versions.map(({ label, path, gap }) =>
          gap ? (
            <p key={label} className="text-muted">
              <span className="font-semibold text-text">{label} needs:</span> {gap}.
            </p>
          ) : (
            <div key={label} className="flex items-center gap-2">
              <a
                href={path}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white transition-opacity duration-150 hover:opacity-90"
              >
                {label}
              </a>
              <button
                type="button"
                onClick={() => copy(path)}
                aria-label={`Copy the link of the ${label}`}
                className="inline-flex min-h-11 items-center rounded-full border border-hairline bg-bg px-5 font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
              >
                {copied?.ok && copied.path === path ? "Copied" : "Copy link"}
              </button>
            </div>
          ),
        )}
      </div>
      <p className="mt-2 text-muted" aria-live="polite">
        {copied && !copied.ok
          ? `The link could not be copied. It is ${site}${copied.path}`
          : "Built from this record each time it is opened, which takes a few seconds. Send the link rather than a saved copy, so it stays up to date."}
      </p>
      {toCheck.length > 0 ? <p className="mt-1 text-muted">Look at it before sending: {toCheck.join("; ")}.</p> : null}
    </div>
  );
}
