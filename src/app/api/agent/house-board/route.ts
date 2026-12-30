import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { CsvError } from "@/lib/admin/csv";
import { readHouseBoard } from "@/lib/admin/lead-matches";
import { RefusedError, storeProblem, StoreError } from "@/lib/admin/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Which house for whom: every open guest lead against every pool house, for agents, with the same
 * key as /api/agent/leads. It is the list /admin/matching shows, and it only reads.
 *
 * GET   { propose, check, if_guest_moves, guests }
 */

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(request: Request) {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  if (!agentOf(request)) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  try {
    return NextResponse.json(await readHouseBoard());
  } catch (error) {
    if (error instanceof RefusedError || error instanceof CsvError) return refuse(error.message, 400);
    if (error instanceof StoreError) return refuse(error.message, 409);
    throw error;
  }
}
