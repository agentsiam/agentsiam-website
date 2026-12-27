import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { pendingHouses, pendingPhotos } from "@/lib/admin/listing-state";
import { introductionFee } from "@/lib/admin/owner-delivery";
import { readPageFiles, readPagePhotos, readPriceBook, readProperties, storeProblem } from "@/lib/admin/store";
import { notificationBody, sendMail } from "@/lib/mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every ten minutes, rebuilds the site when anything on a listed house's page changed in the CRM:
 * its public facts, its words, its photos, or whether it has a page at all. So the CRM stays the
 * only place they are kept (Paul, 24/12/2026: automatic; photos and words since 27/12/2026).
 *
 * It compares rather than listens, so a change is caught however it was made: in the admin, by an
 * agent or by a commit. The build reads the CRM itself (scripts/build-listed-houses.mjs and
 * fetch-house-photos.mjs); this only asks for one. A build costs money, so the same change is asked for at most three times, an
 * hour apart, and the second time the team is emailed. Without the store that counts, it does
 * not ask at all.
 *
 * Authenticated as the other crons are: `Authorization: Bearer <CRON_SECRET>`.
 */

const KV_URL = (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "").replace(/\/+$/, "");
const KV_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const ASKED = "admin:listing-facts:asked";
const AGAIN_AFTER_MS = 60 * 60 * 1000;
const MOST_ASKS = 3;

async function kv<T>(command: (string | number)[]): Promise<T> {
  const response = await fetch(KV_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${KV_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const json = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || json.error) throw new Error(`the store answered ${json.error ?? response.status}`);
  return json.result as T;
}

type Asked = { digest: string; at: number; times: number };

function refused(status: number, error: string) {
  console.error(`[cron/listing-facts] ${error}`);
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

  const [rows, priceBook, files] = await Promise.all([readProperties(), readPriceBook(), readPageFiles()]);
  // Without the fee every renter-paid price would read as blank and leave its page.
  const fee = priceBook ? introductionFee(priceBook) : null;
  if (!fee) return refused(503, "the renter introduction fee could not be read from the price book");
  const houses = pendingHouses(rows, files, fee.ratePct);
  const read = await Promise.all(
    houses.next.map(async (one) => [one.house.slug, await readPagePhotos(one.row)] as const),
  );
  const photos = pendingPhotos(houses.next, Object.fromEntries(read));
  if (photos.problems.length > 0) console.error(`[cron/listing-facts] photos not taken: ${photos.problems.join("; ")}`);
  const next = { houses: houses.next, photos: photos.next };
  const changes = [...houses.changes, ...photos.changes];
  if (changes.length === 0) return NextResponse.json({ ok: true, changes });

  const hook = process.env.LISTING_DEPLOY_HOOK_URL;
  if (!hook) return refused(503, `LISTING_DEPLOY_HOOK_URL is not set, so these wait for the next deploy: ${changes.join("; ")}`);
  if (!KV_URL || !KV_TOKEN) return refused(503, "the store that counts rebuilds is not configured");

  const digest = createHash("sha256").update(JSON.stringify(next)).digest("hex");
  const stored = await kv<string | null>(["GET", ASKED]);
  const last = stored ? (JSON.parse(stored) as Asked) : null;
  const same = last?.digest === digest ? last : null;
  if (same && (same.times >= MOST_ASKS || Date.now() - same.at < AGAIN_AFTER_MS)) {
    return NextResponse.json({ ok: true, waiting: true, changes });
  }

  // Counted before it is asked for: a build asked for and not counted could repeat for ever.
  const times = (same?.times ?? 0) + 1;
  await kv(["SET", ASKED, JSON.stringify({ digest, at: Date.now(), times } satisfies Asked), "EX", 30 * 24 * 60 * 60]);
  const response = await fetch(hook, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (times === 2) {
    const title = "A listing on agentsiam.com is not taking a CRM change";
    const { html, text } = notificationBody(
      title,
      changes.map((change): [string, string] => ["Changed in the CRM", change]),
      "The site was rebuilt for this an hour ago and the page still shows the old fact. Open the latest " +
        "production deployment in Vercel and read why its build failed.",
      "The page keeps the old fact until a build succeeds. It is tried twice more, then left.",
    );
    await sendMail({ subject: title, html, text });
  }
  if (!response?.ok) return refused(502, `the rebuild was refused (${response?.status ?? "no answer"}): ${changes.join("; ")}`);
  console.log(`[cron/listing-facts] rebuild asked for: ${changes.join("; ")}`);
  return NextResponse.json({ ok: true, rebuilding: true, changes });
}
