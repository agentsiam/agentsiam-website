"use client";

import { useState } from "react";

/**
 * Opens the property's PDF, with its price or without, built from the CRM at that moment, and copies
 * either link to send. Not drawn while a fact is missing: the status names it.
 */
export function PdfLink({
  priced,
  unpriced,
  priceGap,
  site,
}: {
  priced: string | null;
  unpriced: string | null;
  priceGap: string | null;
  site: string;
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

  const versions = [
    { label: "PDF with price", path: priced, gap: priceGap },
    { label: "PDF without price", path: unpriced, gap: null },
  ];
  return (
    <section className="rounded-panel border border-hairline bg-bg p-5 text-sm">
      <h2>PDF to send</h2>
      <div className="mt-3 space-y-2">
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
                className="inline-flex min-h-9 items-center rounded-full bg-primary px-4 text-xs font-semibold text-white transition-opacity duration-150 hover:opacity-90"
              >
                {label}
              </a>
              <button
                type="button"
                onClick={() => copy(path)}
                aria-label={`Copy the link of the ${label}`}
                className="inline-flex min-h-9 items-center rounded-full border border-hairline bg-bg px-4 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
              >
                {copied?.ok && copied.path === path ? "Copied" : "Copy link"}
              </button>
            </div>
          ),
        )}
      </div>
      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {copied && !copied.ok
          ? `The link could not be copied. It is ${site}${copied.path}`
          : "Send the link, not a saved copy: it is built from this record each time it is opened."}
      </p>
    </section>
  );
}
