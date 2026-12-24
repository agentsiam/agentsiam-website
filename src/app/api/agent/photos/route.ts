import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { readBytes } from "@/lib/admin/request-body";
import { PROPERTY_ID, RefusedError, savePoolPhoto, storeProblem, StoreError } from "@/lib/admin/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One photo of a pool property, or one screenshot of its owner's reply, saved by an agent.
 *
 * POST ?property=P-0046&room=bedroom&kind=photo|owner-reply&dryRun=true, the picture itself as
 * the body. The same keys as /api/agent/leads. Answers the name it was saved under, and
 * `duplicate: true` with the existing name when the folder already holds the same file.
 *
 * Bytes rather than base64 in JSON, because Vercel refuses a request over 4.5 MB before it
 * reaches this code and base64 would spend a third of that. It only adds: nothing here replaces,
 * renames or deletes a photo.
 */
const LIMIT = 4 * 1024 * 1024;

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  const agent = agentOf(request);
  if (!agent) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);

  const { searchParams } = new URL(request.url);
  const property = (searchParams.get("property") ?? "").trim();
  const kind = searchParams.get("kind") ?? "photo";
  const dryRun = searchParams.get("dryRun") ?? "false";
  if (!PROPERTY_ID.test(property)) return refuse("property must be a pool property's ID, such as P-0046.", 400);
  if (kind !== "photo" && kind !== "owner-reply") return refuse("kind must be photo or owner-reply.", 400);
  if (dryRun !== "true" && dryRun !== "false") return refuse("dryRun must be true or false.", 400);

  const tooLarge = "The picture is over 4 MB, which is more than one request can carry, so it was not saved.";
  if (Number(request.headers.get("content-length") ?? "") > LIMIT) return refuse(tooLarge, 413);
  const bytes = await readBytes(request, LIMIT);
  if (bytes === null) return refuse(tooLarge, 413);

  try {
    const saved = await savePoolPhoto(
      property,
      { kind, room: searchParams.get("room") ?? "", bytes: Buffer.from(bytes), dryRun: dryRun === "true" },
      `${agent} through the agent API`,
    );
    return NextResponse.json({ property, kind, dryRun: dryRun === "true", ...saved });
  } catch (error) {
    if (error instanceof RefusedError) return refuse(error.message, 400);
    if (error instanceof StoreError) return refuse(error.message, 409);
    throw error;
  }
}
