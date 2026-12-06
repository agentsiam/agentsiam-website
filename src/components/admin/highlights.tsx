import type { ReactNode } from "react";

/**
 * The few facts about a record that decide the next call, in one row under its name: what a
 * person wants to know before reading the form, and what the form shows furthest down. Read
 * only; each fact is edited where it lives in the form below.
 */
export function Highlights({
  items,
}: {
  /** A `wide` item takes a row of its own, so put it last. */
  items: { label: string; value: ReactNode; wide?: boolean }[];
}) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-hairline bg-hairline text-sm sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`bg-bg px-4 py-3 ${item.wide ? "col-span-2 sm:col-span-4" : ""}`}>
          <dt className="text-xs font-semibold text-muted">{item.label}</dt>
          <dd className="mt-0.5 text-text">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
