import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { readIssuePhoto } from "@/lib/issues/photos";
import { ISSUE_PHOTO_PREFIX } from "@/lib/issues/routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The only way to see an issue's photograph: the admin session, and nothing the team holds. */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await currentSession())) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { path } = await params;
  const photo = await readIssuePhoto(`${ISSUE_PHOTO_PREFIX}${(path ?? []).join("/")}`);
  if (!photo) return NextResponse.json({ error: "No such photo." }, { status: 404 });
  return new Response(photo.stream, {
    headers: {
      "Content-Type": photo.blob.contentType,
      "Content-Length": String(photo.blob.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
