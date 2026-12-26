import { proseDates } from "@/lib/admin/dates";
import { Fold } from "@/components/admin/fold";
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

/** The kinds of record the admin's own commits name before the ID. Commits before 24/12/2026
 * say "Renter lead" and "Client", so both names are cut. */
const KIND = /^(Owner lead|Guest lead|Renter lead|Property|Partner|Registration|Owner client|Client)$/;

/**
 * The commit's first line without the record's kind and ID at the front, which the page
 * already says: "Owner lead L-0003 edited in the admin by Paul" reads "Edited in the admin by
 * Paul". A line that puts anything else before the ID is shown whole. Cutting every line at
 * the ID dropped the verb of one written by hand, "Chased L-0003: no reply", and left ": no
 * reply".
 */
function said(raw: string, id: string): string {
  const subject = proseDates(raw);
  const at = subject.indexOf(id);
  if (at < 0) return subject;
  const before = subject.slice(0, at).trim();
  if (before !== "" && !KIND.test(before)) return subject;
  const rest = subject.slice(at + id.length).replace(/^[\s,:;.-]+/, "");
  if (!rest) return subject;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

export function ActivityPanel({
  id,
  entries,
  problem,
  more = false,
  label,
  folded = false,
}: {
  id: string;
  /** How the footnote names the record, where its id means nothing to the reader, such as
   * "this contact" for a CT-####. Defaults to the id. */
  label?: string;
  entries: Activity[];
  problem: string | null;
  /** The file has older commits than were searched. */
  more?: boolean;
  /** One line until it is opened, where the page has nearer things to show. */
  folded?: boolean;
}) {
  if (folded) {
    return (
      <Fold title={`Changes${entries.length > 0 ? ` (${entries.length})` : ""}`}>
        <Changes id={id} label={label} entries={entries} problem={problem} more={more} />
      </Fold>
    );
  }
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-text">
        Changes{entries.length > 0 ? ` (${entries.length})` : ""}
      </h2>
      <Changes id={id} label={label} entries={entries} problem={problem} more={more} />
    </section>
  );
}

function Changes({ id, label, entries, problem, more }: { id: string; label?: string; entries: Activity[]; problem: string | null; more: boolean }) {
  return (
    <>
      {problem ? (
        <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">{problem}</p>
      ) : entries.length === 0 ? (
        <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">
          {more
            ? `None of the file's latest commits names ${label ?? id}. Older ones were not searched.`
            : `No commit in the document store names ${label ?? id} yet.`}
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
        The commits to the record&apos;s file that name {label ?? id}, newest first
        {entries.length > SHOWN ? `, the latest ${SHOWN} of ${entries.length}` : ""}.{" "}
        {more ? "Only the file's latest commits were searched, up to a thousand; older ones are in its own history. " : ""}
        A change made by hand without naming it is in the file&apos;s history but not here.
      </p>
    </>
  );
}
