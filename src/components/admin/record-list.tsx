import Link from "next/link";
import type { ReactNode } from "react";
import { proseDates } from "@/lib/admin/dates";
import { NEW_RECORD } from "@/lib/admin/routes";
import type { RecordSpec } from "@/lib/admin/records";
import { PhoneFold } from "./phone-fold";
import { StagePill } from "./stage-pill";

/** A row's value in a filtered column as the list shows it. Filtering on `icp` matches the
 * suggestion too while nobody has confirmed one, because that is what the column shows. */
function shownValue(spec: RecordSpec, row: Record<string, string>, key: string): string {
  const column = spec.listColumns.find((item) => item.key === key);
  return row[key] || (column?.fallback ? row[column.fallback] ?? "" : "");
}

/** More filters than this are folded on every screen, so the list starts near the top. */
const MANY_FILTERS = 4;

/** Whether a row passes the filters in the URL. Exported so a page counting its view tabs
 * counts the rows the list will show, not every row in the file. */
export function matchesFilters(spec: RecordSpec, row: Record<string, string>, active: Record<string, string>): boolean {
  return (spec.filters ?? []).every(({ key }) => !active[key] || shownValue(spec, row, key) === active[key]);
}

/**
 * A list of CRM rows, driven by the record's `listColumns`.
 *
 * One component for owner leads and pool properties, because the two lists differ only in
 * which columns they show. The guest lead list is its own page: it carries shortlist
 * counts beside each lead, which come from a different file entirely.
 */
export function RecordList({
  spec,
  rows: allRows,
  pathFor,
  blurb,
  active = {},
  extraColumns = [],
  total,
  tabs,
  headerLinks,
  keep = {},
  switcher,
  rowView,
  layout,
  cellFor = {},
  optionLabel = (_key, value) => value,
  hideId = false,
  title,
}: {
  spec: RecordSpec;
  rows: Record<string, string>[];
  pathFor: (id: string) => string;
  blurb: string;
  /** The filters in the URL, by column. A plain GET form sets them, so a filtered list is a
   * link that can be sent to someone. */
  active?: Record<string, string>;
  /** Columns computed from the row rather than read from it, drawn after the spec's own.
   * `head` is drawn in place of the label when a heading needs more than words. */
  extraColumns?: { label: string; head?: ReactNode; render: (row: Record<string, string>) => ReactNode }[];
  /** How many rows the file holds, when `rows` is already a view of them. */
  total?: number;
  /** Drawn under the count line, above the filters: the list's view tabs. */
  tabs?: ReactNode;
  /** Drawn beside the "Add" button: another way to see the same rows. */
  headerLinks?: ReactNode;
  /** Query parameters the filter form must carry, so filtering keeps the view. */
  keep?: Record<string, string>;
  /** Drawn under the tabs: who the list is narrowed to. */
  switcher?: ReactNode;
  /** One row as a work list item. Given, the list is drawn as rows, with the table a toggle
   * away: a wide table pushed its last columns off the screen. */
  rowView?: (row: Record<string, string>) => ReactNode;
  /** Whether the table is asked for, and the links that switch between the two. */
  layout?: { table: boolean; rowsHref: string; tableHref: string };
  /** A column drawn its own way instead of as its text, by key. */
  cellFor?: Record<string, (row: Record<string, string>) => ReactNode>;
  /** How a filter's value is offered, when the stored value is a code, such as an area slug. */
  optionLabel?: (key: string, value: string) => string;
  /** Leave the id column out and link the first column instead, for a record whose id means
   * nothing to the person reading, such as a contact's CT-####. */
  hideId?: boolean;
  /** The heading, where the menu calls the list something other than the record's plural. */
  title?: string;
}) {
  const heading = title ?? spec.many.charAt(0).toUpperCase() + spec.many.slice(1);
  // A column or filter nothing in the file has a value for is not drawn. It appears by itself
  // with the first value.
  const used = (key: string) => allRows.length === 0 || allRows.some((row) => shownValue(spec, row, key).trim() !== "");
  const filters = (spec.filters ?? []).filter(({ key }) => used(key) || active[key]);
  const columns = spec.listColumns.filter(({ key }) => used(key) || cellFor[key]);

  const rows = allRows.filter((row) => matchesFilters(spec, row, active));
  const filtering = filters.some(({ key }) => active[key]);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1
          className="text-xl font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          {heading}
        </h1>
        <div className="flex items-center gap-3">
          {headerLinks}
          <Link
            href={pathFor(NEW_RECORD)}
            className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-3 py-1.5 text-sm font-semibold text-bg"
          >
            Add {/^[aeiou]/i.test(spec.one) ? "an" : "a"} {spec.one}
          </Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">
        {rows.length !== (total ?? allRows.length) ? `${rows.length} of ${total ?? allRows.length}` : rows.length}. {blurb}
      </p>
      <div className="flex flex-wrap items-center gap-x-6">
        {switcher}
        {tabs}
      </div>

      {filters.length > 0 ? (
        <PhoneFold label={filtering ? "Filters, in use" : "Filters"} open={filtering} always={filters.length > MANY_FILTERS}>
          <form method="get" className="mt-3 flex flex-wrap items-end gap-3 text-sm sm:mt-0">
            {Object.entries(keep).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            {filters.map(({ key, label }) => {
              // The value in force is always offered. Taken only from the rows in this view, it
              // could be missing, and the select then read "Any" while the list was filtered.
              const values = Array.from(
                new Set([...allRows.map((row) => shownValue(spec, row, key)), active[key] ?? ""].filter((value) => value !== "")),
              ).sort();
              return (
                <label key={key} className="flex flex-col gap-1 text-xs font-semibold text-muted">
                  {label}
                  <select
                    name={key}
                    defaultValue={active[key] ?? ""}
                    className="rounded-box border border-hairline bg-bg px-2 py-1.5 text-sm font-normal text-text"
                  >
                    <option value="">Any</option>
                    {values.map((value) => (
                      <option key={value} value={value}>
                        {optionLabel(key, value)}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <button
              type="submit"
              className="rounded-full border border-hairline bg-bg px-4 py-1.5 font-semibold transition-colors duration-150 hover:bg-surface-2"
            >
              Filter
            </button>
            {filtering ? (
              <Link
                href={`?${new URLSearchParams(keep).toString()}`}
                className="py-1.5 text-primary hover:underline"
              >
                Clear
              </Link>
            ) : null}
          </form>
        </PhoneFold>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          {filtering || rows.length !== (total ?? allRows.length)
            ? "Nothing matches this view."
            : "Nothing in that file yet."}
        </p>
      ) : rowView && layout && !layout.table ? (
        <>
          <ul className="mt-6 rounded-panel border border-hairline bg-bg">
            {rows.map((row) => (
              <li key={row[spec.idColumn]} className="border-b border-hairline px-4 py-3 last:border-0">
                {rowView(row)}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            <Link href={layout.tableHref} className="text-primary hover:underline">
              See as a table
            </Link>
          </p>
        </>
      ) : (
        <>
          {layout ? (
            <p className="mt-6 text-xs text-muted">
              <Link href={layout.rowsHref} className="text-primary hover:underline">
                Back to the work list
              </Link>
            </p>
          ) : null}
          <div className={`${layout ? "mt-2" : "mt-6"} overflow-x-auto overscroll-x-contain rounded-panel border border-hairline bg-bg`}>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-hairline text-left text-xs font-semibold text-muted">
                  {hideId ? null : <th className="px-3 py-2">ID</th>}
                  {columns.map((column) => (
                    <th key={column.key} className="px-3 py-2">
                      {column.label}
                    </th>
                  ))}
                  {extraColumns.map((column) => (
                    <th key={column.label} className="px-3 py-2">
                      {column.head ?? column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row[spec.idColumn]} className="border-b border-hairline last:border-0">
                    {hideId ? null : (
                      <td className="whitespace-nowrap px-3 py-3 align-top">
                        <Link
                          href={pathFor(row[spec.idColumn])}
                          className="font-semibold text-primary hover:underline"
                        >
                          {row[spec.idColumn]}
                        </Link>
                      </td>
                    )}
                    {columns.map((column, index) => (
                      <td key={column.key} className="px-3 py-3 align-top">
                        {hideId && index === 0 ? (
                          <Link
                            href={pathFor(row[spec.idColumn])}
                            className="font-semibold text-primary hover:underline"
                          >
                            {row[column.key] || row[spec.idColumn]}
                          </Link>
                        ) : cellFor[column.key] ? (
                          cellFor[column.key](row)
                        ) : column.key === "stage" ? (
                          <StagePill stage={row[column.key]} />
                        ) : row[column.key] ? (
                          proseDates(row[column.key])
                        ) : column.fallback && row[column.fallback] ? (
                          <span className="text-muted" title="Suggested by the form, not yet confirmed">
                            {row[column.fallback]} (suggested)
                          </span>
                        ) : (
                          <span className="sr-only">not set</span>
                        )}
                      </td>
                    ))}
                    {extraColumns.map((column) => (
                      <td key={column.label} className="px-3 py-3 align-top">
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
