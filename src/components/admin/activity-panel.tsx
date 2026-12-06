import type { Activity } from "@/lib/admin/store";

/**
 * Every recorded change to a record, newest first, from the document store's own history:
 * who saved it from the admin and, since 06/12/2026, what the save changed. The history cell
 * above is what people said; this is what was done to the row.
 */

const SHOWN = 15;

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** The commit's first line without the record's own name at the front, which the page says. */
function said(subject: string, id: string): string {
  const at = subject.indexOf(id);
  const rest = at >= 0 && at < 30 ? subject.slice(at + id.length).replace(/^[\s,]+/, "") : subject;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

export function ActivityPanel({
  id,
  entries,
  problem,
}: {
  id: string;
  entries: Activity[];
  problem: string | null;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-text">
        Changes{entries.length > 0 ? ` (${entries.length})` : ""}
      </h2>
      {problem ? (
        <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">{problem}</p>
      ) : entries.length === 0 ? (
        <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">
          No commit in the document store names {id} yet.
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-hairline rounded-panel border border-hairline bg-bg text-sm">
          {entries.slice(0, SHOWN).map((entry) => (
            <li key={entry.sha} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5">
              <span className="w-36 shrink-0 text-xs text-muted">{when(entry.when)}</span>
              <span className="min-w-0 flex-1 text-text wrap-anywhere">
                {entry.url ? (
                  <a href={entry.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {said(entry.subject, id)}
                  </a>
                ) : (
                  said(entry.subject, id)
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-2 text-xs text-muted">
        The commits to the record&apos;s file that name {id}, newest first
        {entries.length > SHOWN ? `, the latest ${SHOWN} of ${entries.length}` : ""}. A change made by hand without
        naming it is in the file&apos;s history but not here.
      </p>
    </section>
  );
}
