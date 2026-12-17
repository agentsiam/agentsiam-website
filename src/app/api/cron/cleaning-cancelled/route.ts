import { NextResponse } from "next/server";
import { knownPeople } from "@/lib/cleaning/devices";
import { tellCancelled, tellNew, type Told } from "@/lib/cleaning/line";
import { CLEANING_SCHEDULE } from "@/lib/cleaning/routes";
import { SITE_URL } from "@/lib/site";

export const runtime = "nodejs";

/**
 * Writes down each person's cancelled cleans, and tells her on LINE, once a day at 09.00 in Chiang
 * Mai. Paul, 17/12/2026: once a day is enough. In the morning, so that a clean cancelled the evening
 * before still reaches her ahead of a noon start.
 *
 * Her screens write them down too whenever she opens the app. This is for the person who does not:
 * once the day of a cancelled clean has passed it cannot be told from one that was done, so it has
 * to be on record before then. A failed send is tried again the next day.
 *
 * Then it tells her about new cleans waiting for her answer, and reminds her once after a day.
 * Cancellations first, because they are the ones she would otherwise travel for. The address keeps
 * the name it had when they were all it did.
 *
 * Authenticated the way the other crons are.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  const none = (): Record<Told, number> => ({ nothing: 0, told: 0, unlinked: 0, failed: 0 });
  const cancelled = none();
  const fresh = none();
  const app = `${SITE_URL}${CLEANING_SCHEDULE}`;
  const failed: string[] = [];
  let people: string[];
  try {
    people = await knownPeople();
  } catch {
    return NextResponse.json({ error: "The store did not answer." }, { status: 500 });
  }
  for (const person of people) {
    // Apart, so that one failing does not cost her the other.
    try {
      cancelled[await tellCancelled(person, app)] += 1;
    } catch {
      failed.push(`${person}, cancelled`);
    }
    try {
      fresh[await tellNew(person, app)] += 1;
    } catch {
      failed.push(`${person}, new`);
    }
  }
  console.log(`[cron/cleaning-cancelled] ${JSON.stringify({ cancelled, new: fresh })}, ${failed.length} not read`);
  return NextResponse.json({ ok: failed.length === 0, cancelled, new: fresh, unread: failed }, { status: failed.length ? 500 : 200 });
}
