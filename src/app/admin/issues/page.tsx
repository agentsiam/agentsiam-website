import { NewIssue } from "@/components/admin/issue-forms";
import { IssueList } from "@/components/admin/issue-list";
import { Problem } from "@/components/admin/problem";
import { requireSession } from "@/lib/admin/guard";
import { storeProblem } from "@/lib/cleaning/store";
import { listIssues } from "@/lib/issues/issues";
import { ADMIN_ISSUES } from "@/lib/issues/routes";

export const dynamic = "force-dynamic";

/** Every issue, open ones first. The form here is for one with no stay behind it. */
export default async function AdminIssuesPage() {
  await requireSession(ADMIN_ISSUES);
  const problem = storeProblem();
  const issues = problem ? null : await listIssues().catch(() => null);
  return (
    <div>
      <h1>Issues</h1>
      <p className="mt-2 max-w-[60ch] text-sm text-muted">
        Open ones first. Kept for good, and only the admin sees them. An issue during a stay is
        logged on that booking&rsquo;s page; the form here is for the house itself.
      </p>
      {issues ? (
        <>
          <NewIssue booking={null} />
          {issues.length === 0 ? <p className="mt-4 text-sm text-muted">No issues logged.</p> : null}
          <IssueList issues={issues} showBooking />
        </>
      ) : (
        <div className="mt-4">
          <Problem>{problem ?? "The issue log could not be read. Reload the page."}</Problem>
        </div>
      )}
    </div>
  );
}
