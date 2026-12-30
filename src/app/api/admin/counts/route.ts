import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { todayInBangkok } from "@/lib/cleaning/document";
import { storeProblem } from "@/lib/admin/store";
import { readWaits } from "@/lib/guest-waiting";
import { listIssues } from "@/lib/issues/issues";
import { readEnquiries } from "@/lib/admin/enquiries";
import { bucketsOf, readWaiting, readWorkItems } from "@/lib/admin/work-queue";

// Node runtime: the store reads the filesystem in local development.
export const runtime = "nodejs";

/**
 * The numbers beside the admin's tabs: what is overdue or due today across the lead files and
 * partners, and what is waiting to be decided. Read when the nav loads, never cached, and never
 * more than counts: the records themselves stay behind their own pages.
 *
 * A count is a number only when every file it is counted from was read. When one of the lead
 * files or partners.csv cannot be read, overdue, today and noStep are null and `problems` says
 * which, because a total missing a file reads as "less to do" and is the one wrong answer a
 * badge can give. The nav leaves a null count off and the Today page says what failed.
 */
export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const today = todayInBangkok();
  const [{ items, problems }, waiting, issues, guests] = await Promise.all([
    readWorkItems(today),
    readWaiting(),
    // Null when the log cannot be read, so no number is shown rather than a wrong one.
    listIssues().then((all) => all.filter((one) => !one.closedAt).length).catch(() => null),
    readWaits().then((list) => list?.items ?? []).catch(() => null),
  ]);
  const buckets = bucketsOf(items, today);
  // An S3 owner whose pitch is due has a group of its own on Today, and still counts by its date.
  const toPitch = (due: "overdue" | "today") => buckets.unpitched.filter((entry) => entry.due === due).length;
  const whole = problems.length === 0;
  // With a lead file missing, its people would read as strangers.
  const enquiries = whole
    ? await readEnquiries(items).then((read) => read.unsorted.length).catch(() => null)
    : null;

  return NextResponse.json(
    {
      fresh: whole ? buckets.fresh.length : null,
      overdue: whole ? buckets.overdue.length + buckets.stale.length + toPitch("overdue") : null,
      today: whole ? buckets.today.length + toPitch("today") : null,
      noStep: whole ? buckets.noStep.length + buckets.unpitched.filter((entry) => entry.noStep && entry.due !== "overdue" && entry.due !== "today").length : null,
      reviews: waiting.reviews,
      registrations: waiting.registrations,
      drafts: waiting.drafts,
      enquiries,
      issues,
      guests: guests?.length ?? null,
      guestsUrgent: guests?.some((one) => one.urgent) ?? false,
      problems,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
