import { NextResponse } from "next/server";
import { measureLandmarks, routerPause, wantsLandmarks } from "@/lib/admin/landmarks";
import { readProperties, StaleError, storeProblem, updateProperty } from "@/lib/admin/store";
import { today } from "@/lib/admin/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Every ten minutes, fills the landmarks of each pool house that has a public point and none
 * (Paul, 27/12/2026: automatic). It looks at the record rather than at a save, so a house is
 * filled however its point was written: in the admin, by an agent or by a commit. The save is
 * refused if anyone changed either field meanwhile, so a person's words are never replaced.
 *
 * Authenticated as the other crons are: `Authorization: Bearer <CRON_SECRET>`.
 */

/** Few at a time: the router is a shared, free service. The rest wait for the next run. */
const MOST_AT_ONCE = 2;

function refused(status: number, error: string) {
  console.error(`[cron/landmarks] ${error}`);
  return NextResponse.json({ error }, { status });
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return refused(503, "CRON_SECRET is not set");
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  const problem = storeProblem();
  if (problem) return refused(503, problem);

  const waiting = (await readProperties()).flatMap((row) => {
    const point = wantsLandmarks(row);
    return point ? [{ row, point }] : [];
  });
  const filled: string[] = [];
  const failed: string[] = [];
  // A different pair each run, so houses that keep failing cannot hold up the rest.
  const turn = Math.floor(Date.now() / 600_000) * MOST_AT_ONCE;
  const batch = waiting.length <= MOST_AT_ONCE
    ? waiting
    : Array.from({ length: MOST_AT_ONCE }, (_, at) => waiting[(turn + at) % waiting.length]);
  for (const [at, { row, point }] of batch.entries()) {
    if (at > 0) await routerPause();
    try {
      const landmarks = await measureLandmarks(point, today());
      await updateProperty(row.property_id, { landmarks }, "the site, measured from the public point", {
        expect: { landmarks: row.landmarks ?? "", public_point: row.public_point ?? "" },
      });
      filled.push(row.property_id);
    } catch (error) {
      if (error instanceof StaleError) continue;
      failed.push(`${row.property_id}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  if (failed.length > 0) return refused(502, failed.join("; "));
  if (filled.length > 0) console.log(`[cron/landmarks] filled ${filled.join(", ")}`);
  return NextResponse.json({ ok: true, filled, waiting: waiting.length - filled.length });
}
