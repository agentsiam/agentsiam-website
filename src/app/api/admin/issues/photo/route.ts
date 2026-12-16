import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { storeIssuePhoto } from "@/lib/issues/photos";

export const runtime = "nodejs";

/** Store one photograph for an issue and answer with its pathname. */
export async function POST(request: Request) {
  if (!(await currentSession())) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const path = await storeIssuePhoto(await request.blob());
  if (!path) return NextResponse.json({ error: "The photo was not stored." }, { status: 503 });
  return NextResponse.json({ ok: true, path });
}
