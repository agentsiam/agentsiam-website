"use client";

import { Fragment, useState, type ReactNode } from "react";

/** One thing a PDF still needs: a field of the form, or with no `field` the photos. */
export type PdfNeed = {
  field?: string;
  label: string;
  /** The one value that settles it, for a field that is not simply filled in. */
  setTo?: string;
  /** Why a field that is filled in still does not do. */
  problem?: string;
};

const BUTTON = "inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold";

/** Opens the field in the form beside it: RowForm answers a link to `#field-<key>`. */
function NeedLink({ need }: { need: PdfNeed }) {
  return (
    <a href={need.field ? `#field-${need.field}` : "#photos"} className="font-semibold text-primary hover:underline">
      {need.label}
    </a>
  );
}

/** What to do, in one sentence: "To use this, fill in Beds and set Owner agreed the terms to Yes." */
function toDo(needs: PdfNeed[], purpose: string): ReactNode {
  const fill = needs.filter((need) => need.field && !need.setTo && !need.problem);
  const steps: ReactNode[] = [
    ...(fill.length > 0
      ? [
          <>
            fill in{" "}
            {fill.map((need, index) => (
              <Fragment key={need.field}>
                {index > 0 ? ", " : ""}
                <NeedLink need={need} />
              </Fragment>
            ))}
          </>,
        ]
      : []),
    ...needs
      .filter((need) => need.setTo || need.problem || !need.field)
      .map((need) =>
        need.setTo ? (
          <>
            set <NeedLink need={need} /> to {need.setTo}
          </>
        ) : need.problem ? (
          <>
            check <NeedLink need={need} /> ({need.problem})
          </>
        ) : (
          <>
            add photos: <NeedLink need={need} />
          </>
        ),
      ),
  ];
  return (
    <>
      {purpose}{" "}
      {steps.map((step, index) => (
        <Fragment key={index}>
          {index === 0 ? "" : index === steps.length - 1 ? " and " : "; "}
          {step}
        </Fragment>
      ))}
      .
    </>
  );
}

/**
 * Opens the property's PDF, with its price or without, built from the CRM at that moment, and copies
 * either link to send. Both are always drawn: one that cannot be opened yet is grey, and says under
 * it what to do, with a link to the field.
 */
export function PdfLink({
  priced,
  unpriced,
  factNeeds,
  priceNeeds,
  site,
}: {
  priced: string | null;
  unpriced: string | null;
  /** What both PDFs still need. */
  factNeeds: PdfNeed[];
  /** What the one with a price needs besides. */
  priceNeeds: PdfNeed[];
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

  const held = factNeeds.length > 0;
  const versions = [
    { id: "pdf-with-price", label: "PDF with price", path: priced, needs: priceNeeds },
    { id: "pdf-without-price", label: "PDF without price", path: unpriced, needs: [] },
  ];
  return (
    <section className="rounded-panel border border-hairline bg-bg p-5 text-sm">
      <h2>PDF to send</h2>
      {held ? (
        <p id="pdf-needs" className="mt-2 text-xs text-text">
          {toDo(factNeeds, "To use either PDF,")}
        </p>
      ) : null}
      <div className="mt-3 space-y-3">
        {versions.map(({ id, label, path, needs }) =>
          held || needs.length > 0 ? (
            <div key={id}>
              {/* Not `disabled`, which would take it out of the tab order and its reason with it. */}
              <button
                type="button"
                aria-disabled="true"
                aria-describedby={[held ? "pdf-needs" : "", needs.length > 0 ? `${id}-needs` : ""].filter(Boolean).join(" ")}
                className={`${BUTTON} cursor-not-allowed bg-surface-2 text-muted`}
              >
                {label}
              </button>
              {needs.length > 0 ? (
                <p id={`${id}-needs`} className="mt-1.5 text-xs text-text">
                  {toDo(needs, held ? "For the price, also" : "To use this,")}
                </p>
              ) : null}
            </div>
          ) : (
            <div key={id} className="flex items-center gap-2">
              <a
                href={path}
                target="_blank"
                rel="noreferrer"
                className={`${BUTTON} bg-primary text-white transition-opacity duration-150 hover:opacity-90`}
              >
                {label}
              </a>
              <button
                type="button"
                onClick={() => copy(path)}
                aria-label={`Copy the link of the ${label}`}
                className={`${BUTTON} border border-hairline bg-bg text-text transition-colors duration-150 hover:bg-surface-2`}
              >
                {copied?.ok && copied.path === path ? "Copied" : "Copy link"}
              </button>
            </div>
          ),
        )}
      </div>
      {held ? null : (
        <p className="mt-3 text-xs text-muted" aria-live="polite">
          {copied && !copied.ok
            ? `The link could not be copied. It is ${site}${copied.path}`
            : "Send the link, not a saved copy: it is built from this record each time it is opened."}
        </p>
      )}
    </section>
  );
}
