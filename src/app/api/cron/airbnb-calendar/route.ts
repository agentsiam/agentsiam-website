import { NextResponse } from "next/server";
import { AirbnbCalendarError, airbnbListingId, fetchAirbnbCalendar, listingUrl } from "@/lib/admin/airbnb-calendar";
import { addDaysIso } from "@/lib/admin/dates";
import { readProperties, storeProblem } from "@/lib/admin/store";
import { today, type PoolProperty } from "@/lib/admin/types";
import { notificationBody, sendMail } from "@/lib/mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Once a day, reads one pool house's Airbnb calendar and emails the team inbox when it cannot
 * (Paul, 12/12/2026).
 *
 * The agents' listing check (/api/agent/availability/listing-check) depends on a query Airbnb
 * can change or refuse without notice, and an agent only finds out when a renter is waiting.
 * This finds out first. It tries up to MAX_TRIED houses with an Airbnb link, so one listing
 * taken down is not an alarm; it emails only when none of them can be read, and says what
 * Airbnb answered and what fixes it. Nothing is written to the CRM.
 *
 * Authenticated as the other crons are: `Authorization: Bearer <CRON_SECRET>`, which Vercel
 * attaches to the scheduled request.
 */

const MAX_TRIED = 3;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/airbnb-calendar] refused: CRON_SECRET is not set");
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  const problem = storeProblem();
  if (problem) {
    console.error("[cron/airbnb-calendar] refused:", problem);
    return NextResponse.json({ error: problem }, { status: 503 });
  }

  const listings = (await readProperties())
    .map((house) => ({ house, listingId: airbnbListingId(house) }))
    .filter((entry): entry is { house: PoolProperty; listingId: string } => entry.listingId !== null)
    .slice(0, MAX_TRIED);
  if (listings.length === 0) {
    console.log("[cron/airbnb-calendar] no pool house has an Airbnb link; nothing to check");
    return NextResponse.json({ ok: true, checked: 0 });
  }

  const from = today();
  const to = addDaysIso(from, 30);
  const failures: [string, string][] = [];
  for (const { house, listingId } of listings) {
    try {
      const days = await fetchAirbnbCalendar(listingId, from, to);
      console.log(`[cron/airbnb-calendar] ${house.property_id} read, ${days.length} days`);
      return NextResponse.json({ ok: true, read: house.property_id, days: days.length });
    } catch (error) {
      if (!(error instanceof AirbnbCalendarError)) throw error;
      failures.push([`${house.property_id} ${listingUrl(listingId)}`, `${error.kind}: ${error.message}`]);
    }
  }

  const changed = failures.some(([, said]) => said.startsWith("changed"));
  const { html, text } = notificationBody(
    "The Airbnb calendar check is failing",
    failures,
    changed
      ? "Airbnb has changed its calendar query. Open any Airbnb listing in a browser, find the " +
          "PdpAvailabilityCalendar request in the network tab, copy the hash in its address into " +
          "AIRBNB_CALENDAR_QUERY_HASH in Vercel, and redeploy. See src/lib/admin/airbnb-calendar.ts."
      : "Airbnb refused or did not answer agentsiam.com. If it lasts more than a day, it is " +
          "probably blocking Vercel's servers, and the check cannot run from there.",
    "Until it is fixed, Sales Support Agent's Airbnb check fails for every house, and it asks the " +
      "owners instead. Nothing is recorded as free.",
  );
  const sent = await sendMail({ subject: "The Airbnb calendar check is failing", html, text });
  console.error("[cron/airbnb-calendar] every check failed", failures, sent ? "(emailed)" : "(email failed)");
  return NextResponse.json({ ok: false, failures, emailed: sent }, { status: 502 });
}
