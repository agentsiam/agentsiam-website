import { storeProblem } from "@/lib/cleaning/store";
import { listIssues } from "@/lib/issues/issues";
import { lastMonthsIssues } from "@/lib/issues/monthly";
import { propertyByKey } from "@/lib/property";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Starts the agents' checks in Buzz at the times in vercel.json.
 *
 * Buzz's own schedules do not fire on its hosted service (github.com/block/buzz/issues/8483), while
 * a webhook does. So this calls a Buzz workflow with a webhook trigger, which tags the agent. What the
 * agent then does is written in agentsiam-consulting and the CRM README, never here.
 *
 * No second try: Buzz may have started the check before the answer was lost, and the next one covers
 * everything since the last. Authenticated the way the other crons are.
 *
 * The inbox triage workflow in #general is the shared one: it tags the agent named in `agent`. A new
 * check needs a line here and a time in vercel.json, and no new URL or secret. A new agent needs its
 * step added to that workflow, because Buzz wakes an agent only for a tag written in the workflow
 * itself, never for one sent in `job`. Editing it keeps its URL and secret. Guest messages keep
 * their own, so guest details stay in #guest-service.
 *
 * The KPI count also carries last month's issues, because the issue log opens to the admin alone and
 * Ariya counts "homes ready" from it. A log that cannot be read is said so, and the count still starts.
 */
const SHARED = { url: "BUZZ_INBOX_TRIAGE_URL", secret: "BUZZ_INBOX_TRIAGE_SECRET" };

const CHECKS: Record<string, { url: string; secret: string; body?: { agent: string; job: string }; adds?: () => Promise<string> }> = {
  "guest-messages": { url: "BUZZ_GUEST_CHECK_URL", secret: "BUZZ_GUEST_CHECK_SECRET" },
  "inbox-triage": { ...SHARED, body: { agent: "sales-support", job: "inbox triage run" } },
  "kpi-count": {
    ...SHARED,
    body: { agent: "ariya", job: 'monthly KPI count. The rules are in decision-rights.md, "The monthly count".' },
    adds: issuesForTheCount,
  },
};

async function issuesForTheCount(): Promise<string> {
  try {
    const problem = storeProblem();
    if (problem) throw new Error(problem);
    return lastMonthsIssues(await listIssues(), new Date(), (id) =>
      propertyByKey(String(id))?.title ?? `house ${id}`);
  } catch {
    console.error("[cron/buzz] kpi-count: the issue log could not be read");
    return "The Issues page could not be read today, so homes ready cannot be counted from it.";
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ check: string }> }) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return Response.json({ error: "Not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Not authorised." }, { status: 401 });
  }
  const { check } = await params;
  if (!Object.hasOwn(CHECKS, check)) return Response.json({ error: "No such check." }, { status: 404 });

  const { body: fixed, adds } = CHECKS[check];
  const url = process.env[CHECKS[check].url]?.trim();
  const secret = process.env[CHECKS[check].secret]?.trim();
  if (!url?.startsWith("https://") || !secret) {
    console.error(`[cron/buzz] ${check}: ${CHECKS[check].url} or ${CHECKS[check].secret} is missing`);
    return Response.json({ error: "Not configured." }, { status: 503 });
  }
  const body = fixed && adds ? { ...fixed, job: `${fixed.job} ${await adds()}` } : fixed;
  try {
    const answer = await fetch(url, {
      method: "POST",
      headers: { "X-Webhook-Secret": secret, ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    // Never the address or the secret in the log.
    console.log(`[cron/buzz] ${check}: Buzz answered ${answer.status}`);
    return Response.json({ ok: answer.ok, status: answer.status }, { status: answer.ok ? 200 : 502 });
  } catch {
    console.error(`[cron/buzz] ${check}: Buzz did not answer`);
    return Response.json({ error: "Buzz did not answer." }, { status: 502 });
  }
}
