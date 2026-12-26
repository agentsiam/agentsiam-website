import type { ReactNode } from "react";

/** Something on a record's page that is needed now and then, one line until it is opened. */
export function Fold({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <details id={id} className="scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <summary className="cursor-pointer font-semibold text-text">{title}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

/** Label and value rows, as an enquiry arrived. */
export function FactRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="min-w-0 text-text wrap-anywhere">{value || <span className="text-muted">none</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
