import Link from "next/link";
import { ChangeIssue } from "@/components/admin/issue-forms";
import { PhotoTiles } from "@/components/cleaning/photo-tiles";
import type { Issue } from "@/lib/issues/issues";
import { adminBookingPath } from "@/lib/issues/routes";

const day = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Bangkok",
});

/** Issues as cards. `showBooking` on the log of all of them, where the stay is not the page. */
export function IssueList({ issues, showBooking = false }: { issues: Issue[]; showBooking?: boolean }) {
  return (
    <ul className="mt-3 space-y-3">
      {issues.map((issue) => (
        <li key={issue.id} className="rounded-panel border border-hairline bg-bg p-4">
          <p className="whitespace-pre-wrap text-sm font-semibold text-text">{issue.what}</p>
          <p className="mt-1 text-xs text-muted">
            <span className={issue.closedAt ? "text-deep-green" : "font-semibold text-deep-red"}>
              {issue.closedAt ? `Closed ${day.format(Date.parse(issue.closedAt))}` : "Open"}
            </span>
            {`, logged ${day.format(Date.parse(issue.at))} by `}
            <span className="capitalize">{issue.by}</span>
            {showBooking ? (
              issue.booking ? (
                <>
                  {", "}
                  <Link href={adminBookingPath(issue.booking)} className="font-semibold text-primary hover:underline">
                    booking {issue.booking}
                  </Link>
                </>
              ) : ", no booking"
            ) : null}
          </p>
          <p className="mt-1 text-xs text-muted">
            {[
              issue.where && `Where: ${issue.where}`,
              issue.fixer
                ? `${issue.closedAt ? "Fixed by" : "Fixing it"}: ${issue.fixer}`
                : !issue.closedAt && "Nobody is fixing it yet",
              issue.cost !== null && `${issue.cost.toLocaleString("en-GB")} THB`,
            ].filter(Boolean).join(". ")}
          </p>
          {issue.photos.length > 0 ? (
            <div className="max-w-[18rem]"><PhotoTiles paths={issue.photos} /></div>
          ) : null}
          <ChangeIssue key={`${issue.id}-${issue.closedAt ?? ""}`} issue={issue} />
        </li>
      ))}
    </ul>
  );
}
