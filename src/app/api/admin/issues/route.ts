import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { Beds24Error, bookingWithInvoice } from "@/lib/beds24";
import { listComments, VISIT_SLUG } from "@/lib/cleaning/comments";
import { PERSON_KEY } from "@/lib/cleaning/session";
import { CleaningStoreError, storeProblem } from "@/lib/cleaning/store";
import { addIssue, changeIssue, claimSource, cleanIssue, listIssues } from "@/lib/issues/issues";
import { isIssuePhoto, keepThreadPhoto } from "@/lib/issues/photos";
import { MAX_ISSUE_PHOTOS } from "@/lib/issues/routes";
import { LOTUS_HOUSE } from "@/lib/property";

export const runtime = "nodejs";

/**
 * Log an issue, log one from a message the team wrote on a clean, or change one. There is no
 * delete: the log is kept for good.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const sent: unknown = await request.json().catch(() => null);
  if (typeof sent !== "object" || sent === null || Array.isArray(sent)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  const body = sent as Record<string, unknown>;
  const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

  try {
    if (body.action === "change") {
      const typed = cleanIssue(body);
      if (typeof typed === "string") return refuse(typed);
      const id = typeof body.id === "string" ? body.id : "";
      const changed = await changeIssue(id, typed, body.closed === true);
      return changed ? NextResponse.json({ ok: true }) : refuse("No such issue.", 404);
    }

    // The booking is read again rather than trusted, so an issue cannot hang off a stay that
    // does not exist. No booking is an issue at the house itself.
    const booking = body.booking === null || body.booking === undefined ? null : Number(body.booking);
    if (booking !== null && !(Number.isSafeInteger(booking) && (await bookingWithInvoice(booking)))) {
      return refuse("No such booking.", 404);
    }
    const base = { property: LOTUS_HOUSE.beds24.propertyId, booking, by: session.who };

    if (body.action === "add") {
      const typed = cleanIssue(body);
      if (typeof typed === "string") return refuse(typed);
      const photos = (Array.isArray(body.photos) ? body.photos : []).filter(isIssuePhoto).slice(0, MAX_ISSUE_PHOTOS);
      await addIssue({ ...base, ...typed, photos });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "from-message") {
      const { slug, person, comment } = body;
      if (typeof slug !== "string" || !VISIT_SLUG.test(slug) || typeof person !== "string" || !PERSON_KEY.test(person)) {
        return refuse("That is not a message.");
      }
      const message = (await listComments(slug, person)).find((one) => one.id === comment && one.by === "team");
      if (!message) return refuse("That message is no longer there.", 404);
      const source = `${slug}:${message.id}`;
      if (!(await claimSource(source)) || (await listIssues()).some((one) => one.source === source)) {
        return refuse("That message is already logged, or is being logged now. Reload the page.", 409);
      }
      const photos: string[] = [];
      for (const path of message.images) {
        const kept = await keepThreadPhoto(path);
        if (!kept) return refuse("A photo on that message could not be copied, so nothing was logged. Try again in a minute.", 503);
        photos.push(kept);
      }
      await addIssue({
        ...base, what: message.body || "Photo from the team", where: "", fixer: "", cost: null, photos, source,
      });
      return NextResponse.json({ ok: true });
    }
  } catch (error) {
    if (error instanceof CleaningStoreError) return refuse("The store did not answer. Reload the page to see what was saved.", 503);
    if (error instanceof Beds24Error) return refuse("The booking could not be read, so nothing was saved. Try again.", 503);
    return refuse("That did not work.", 500);
  }
  return refuse("Unknown action.");
}
