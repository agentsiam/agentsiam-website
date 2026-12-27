import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import type { PageChange } from "@/lib/admin/page-photos";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { changePagePhotos, readPageJson, RefusedError, StoreError } from "@/lib/admin/store";

export const runtime = "nodejs";

/**
 * Putting one saved photo on a house's page, taking one off, or making one the first.
 *
 * Only here, for a signed-in person: the agent API saves photos and has no way to publish one,
 * because the owner's yes to using a photo is a person's to judge.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: read.status });
  const { property_id: id, action, file, alt } = read.value as Record<string, unknown>;
  if (typeof id !== "string" || typeof file !== "string" || !file) {
    return NextResponse.json({ error: "property_id and file are needed." }, { status: 400 });
  }
  if (action !== "add" && action !== "remove" && action !== "first") {
    return NextResponse.json({ error: "action must be add, remove or first." }, { status: 400 });
  }
  const change: PageChange = action === "add" ? { action, file, alt: typeof alt === "string" ? alt : "" } : { action, file };

  try {
    // Photos are chosen before the page is shown, once someone has started it.
    if ((await readPageJson(id)) === null) {
      return NextResponse.json({ error: `${id} has no page yet. Save its words first, under Page on agentsiam.com.` }, { status: 400 });
    }
    await changePagePhotos(id, change, session.who);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RefusedError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof StoreError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}
