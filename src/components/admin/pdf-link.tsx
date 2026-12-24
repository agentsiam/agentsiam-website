"use client";

import { useState } from "react";

/**
 * Opens the property's PDF, built from the CRM at that moment, and copies its link to send. When a
 * fact the PDF needs is missing, the button names it instead of opening an empty page.
 */
export function PdfLink({
  path,
  site,
  missing,
  toCheck,
}: {
  path: string | null;
  site: string;
  missing: string[];
  toCheck: string[];
}) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  if (!path) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${site}${path}`);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  if (missing.length > 0) {
    return (
      <p className="mt-4 text-sm text-muted">
        <span className="font-semibold text-text">The PDF needs:</span> {missing.join("; ")}.
      </p>
    );
  }
  return (
    <div className="mt-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={path}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white transition-opacity duration-150 hover:opacity-90"
        >
          Open PDF
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 items-center rounded-full border border-hairline bg-bg px-5 font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          {copied === "yes" ? "Link copied" : "Copy PDF link"}
        </button>
      </div>
      <p className="mt-2 text-muted" aria-live="polite">
        {copied === "no"
          ? `The link could not be copied. It is ${site}${path}`
          : "Built from this record each time it is opened, which takes a few seconds. Send the link rather than a saved copy, so it stays up to date."}
      </p>
      {toCheck.length > 0 ? <p className="mt-1 text-muted">Look at it before sending: {toCheck.join("; ")}.</p> : null}
    </div>
  );
}
