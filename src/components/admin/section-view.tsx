"use client";

import { useState } from "react";
import { proseDate, proseDates } from "@/lib/admin/dates";
import type { FieldSpec } from "@/lib/admin/records";

/** Longer than this, a value is cut to a few lines with the rest one tap away. */
const LONG = 260;

function LongText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (text.length <= LONG) return <span className="whitespace-pre-line">{text}</span>;
  return (
    <>
      <span className={`whitespace-pre-line ${open ? "" : "line-clamp-5"}`}>{text}</span>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-1 block text-xs font-semibold text-primary hover:underline">
        {open ? "Show less" : "Show all"}
      </button>
    </>
  );
}

function shown(field: FieldSpec, value: string) {
  if (/^https?:\/\/\S+$/.test(value)) {
    return (
      <a href={value} target="_blank" rel="noreferrer" className="text-primary wrap-anywhere hover:underline">
        {value.replace(/^https?:\/\/(www\.)?/, "")}
      </a>
    );
  }
  if (field.kind === "date") return proseDate(value);
  if (field.kind === "select") return field.optionLabels?.[value] ?? value;
  return <LongText text={proseDates(value)} />;
}

/**
 * A form section as it is read: what is filled in, then one line naming what is not. The boxes
 * come with Edit, so a page opened to be read is not a wall of them.
 */
export function SectionView({
  fields,
  values,
  needs,
  idColumn,
  wide,
}: {
  fields: FieldSpec[];
  values: Record<string, string>;
  /** Why an empty field matters, by field. */
  needs: Record<string, string>;
  /** Already in the page's title, so not said again. */
  idColumn: string;
  /** In the wide column, where two facts fit side by side. */
  wide: boolean;
}) {
  const read = fields.filter((field) => field.key !== idColumn);
  const filled = read.filter((field) => (values[field.key] ?? "").trim() !== "");
  const empty = read.filter((field) => (values[field.key] ?? "").trim() === "");
  const needed = read.filter((field) => needs[field.key]);
  const quiet = empty.filter((field) => !needs[field.key]);
  return (
    <div className="text-sm">
      {filled.length > 0 ? (
        <dl className={`grid gap-x-6 gap-y-3 ${wide ? "sm:grid-cols-2" : ""}`}>
          {filled.map((field) => {
            const value = values[field.key].trim();
            return (
              <div key={field.key} className={`min-w-0 ${wide && (field.wide || value.length > 60) ? "sm:col-span-2" : ""}`}>
                <dt className="text-xs text-muted">{field.label}</dt>
                <dd className="text-text wrap-anywhere">{shown(field, value)}</dd>
              </div>
            );
          })}
        </dl>
      ) : null}
      {needed.length > 0 ? (
        <ul className={`${filled.length > 0 ? "mt-3" : ""} space-y-1 text-xs text-deep-gold`}>
          {needed.map((field) => (
            <li key={field.key}>
              <span className="font-semibold">{field.label}:</span> {needs[field.key]}
            </li>
          ))}
        </ul>
      ) : null}
      {quiet.length > 0 ? (
        <p className={`${filled.length + needed.length > 0 ? "mt-3" : ""} text-xs text-muted`}>
          Not filled in: {quiet.map((field) => field.label).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
