import { NextResponse } from "next/server";
import { syncCancelled, unseen } from "@/lib/cleaning/cancelled";
import { knownPeople } from "@/lib/cleaning/devices";

export const runtime = "nodejs";

/**
 * Writes down each person's cancelled cleans every evening in Chiang Mai.
 *
 * Her screens do it whenever she opens the app. This is for the person who does not: once the day
 * of a cancelled clean has passed it cannot be told from one that was done, so it has to be on
 * record before then. Authenticated the way the other crons are.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  let waiting = 0;
  const failed: string[] = [];
  let people: string[];
  try {
    people = await knownPeople();
  } catch {
    return NextResponse.json({ error: "The store did not answer." }, { status: 500 });
  }
  for (const person of people) {
    try {
      waiting += unseen(await syncCancelled(person)).length;
    } catch {
      failed.push(person);
    }
  }
  console.log(`[cron/cleaning-cancelled] ${waiting} not acknowledged, ${failed.length} people not read`);
  return NextResponse.json({ ok: failed.length === 0, waiting, failed }, { status: failed.length ? 500 : 200 });
}
