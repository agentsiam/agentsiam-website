import { NextResponse } from "next/server";
import { acknowledge } from "@/lib/cleaning/cancelled";
import { VISIT_SLUG } from "@/lib/cleaning/comment-shape";
import { holderForRoute, pinGiven, storeUnavailable } from "@/lib/cleaning/guard";

export const runtime = "nodejs";

/** She acknowledges one cancelled clean. The same gates as her answer to a new one, and the slug
 * has to be in her own record, so a guessed one writes nothing. */
export async function POST(request: Request) {
  const holder = await holderForRoute();
  if (holder === "unavailable") return storeUnavailable();
  if (!holder) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await pinGiven(holder))) return NextResponse.json({ ok: false }, { status: 403 });

  const sent = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const slug = typeof sent?.slug === "string" ? sent.slug : "";
  if (!VISIT_SLUG.test(slug)) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    if (!(await acknowledge(holder.person, slug))) return NextResponse.json({ ok: false }, { status: 404 });
  } catch {
    return storeUnavailable();
  }
  return NextResponse.json({ ok: true });
}
