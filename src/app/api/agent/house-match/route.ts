import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { CsvError } from "@/lib/admin/csv";
import { matchesForLead } from "@/lib/admin/lead-matches";
import { isWorked } from "@/lib/admin/readiness";
import { LEAD_ID, readLead, RefusedError, storeProblem, StoreError } from "@/lib/admin/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Which pool houses fit one guest lead, for agents, with the same key as /api/agent/leads. It is
 * the list the lead's page shows, by the same functions, and it only reads.
 *
 * GET ?lead=G-0023   { need, next_step, confirmed, ask_now, asked, next_in_line, has_problem,
 *                    if_guest_moves, left_out }
 */

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(request: Request) {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  if (!agentOf(request)) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  const leadId = (new URL(request.url).searchParams.get("lead") ?? "").trim();
  if (!LEAD_ID.test(leadId)) return refuse("lead must be a guest lead ID, such as G-0022.", 400);
  try {
    const lead = await readLead(leadId);
    if (!lead) return refuse(`${leadId} is not in the guest leads.`, 404);
    if (!isWorked(lead)) return refuse(`${leadId} is closed (${lead.stage}), so no houses are matched to it.`, 400);
    const { need, matches } = await matchesForLead(lead);
    const { areas, budget, ...rest } = need;
    return NextResponse.json({
      lead_id: leadId,
      need: {
        ...rest,
        budget_for_stay_thb: budget.total,
        areas: Array.isArray(areas) ? areas.map((area) => area.name) : areas,
      },
      ...matches,
    });
  } catch (error) {
    if (error instanceof RefusedError || error instanceof CsvError) return refuse(error.message, 400);
    if (error instanceof StoreError) return refuse(error.message, 409);
    throw error;
  }
}
