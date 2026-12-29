import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { storeProblem } from "@/lib/cleaning/store";
import { cleanWaits, saveWaits } from "@/lib/guest-waiting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where Guest Service Agent leaves the list of what waits for a colleague. Never called by a browser.
 *
 * Behind the bridge's read secret, `WA_BRIDGE_SECRET`, like /api/drafts, because it sends nothing
 * and decides nothing. The admin's Today page shows the list. See `src/lib/guest-waiting.ts`.
 *
 * PUT { items: [{ booking?, job, what, urgent? }] }   the whole list, in the order to work it. It
 *                                                     replaces the last one; empty clears it.
 */

function authorised(request: Request): boolean {
  const secret = process.env.WA_BRIDGE_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function PUT(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (storeProblem()) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { items?: unknown } | null;
  const items = cleanWaits(body?.items);
  if (typeof items === "string") return NextResponse.json({ error: items }, { status: 400 });
  const saved = await saveWaits(items);
  return NextResponse.json({ ok: true, count: saved.items.length });
}
