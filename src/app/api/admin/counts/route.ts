import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { todayInBangkok } from "@/lib/cleaning/document";
import { storeProblem } from "@/lib/admin/store";
import { bucketsOf, readWaiting, readWorkItems } from "@/lib/admin/work-queue";

// Node runtime: the store reads the filesystem in local development.
export const runtime = "nodejs";

/**
 * The numbers beside the admin's tabs: what is overdue or due today across the lead files and
 * partners, and what is waiting to be decided. Read when the nav loads, never cached, and never
 * more than counts: the records themselves stay behind their own pages.
 */
export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const today = todayInBangkok();
  const [{ items }, waiting] = await Promise.all([readWorkItems(today), readWaiting()]);
  const buckets = bucketsOf(items, today);

  return NextResponse.json(
    {
      overdue: buckets.overdue.length,
      today: buckets.today.length,
      noStep: buckets.noStep.length,
      reviews: waiting.reviews,
      registrations: waiting.registrations,
      drafts: waiting.drafts,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
