import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { bookingsWithInvoices } from "@/lib/beds24";
import { todayInBangkok } from "@/lib/cleaning/document";
import { CleaningStoreError, storeProblem } from "@/lib/cleaning/store";
import { cleanDetails, saveDetails } from "@/lib/transfers/details";
import { readTransfers } from "@/lib/transfers/lines";

export const runtime = "nodejs";

/**
 * Save the flight, the car and the driver of one transfer.
 *
 * The transfer is looked up on the invoices again rather than trusted from the form, so nothing
 * can be stored against a line that has gone, and the record's own expiry is set from the
 * booking and not from the request. It writes nothing to the booking.
 */
export async function POST(request: Request) {
  if (!(await currentSession())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  const sent: unknown = await request.json().catch(() => null);
  if (typeof sent !== "object" || sent === null || Array.isArray(sent)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  const body = sent as Record<string, unknown>;

  const today = todayInBangkok();
  let transfer;
  try {
    const { transfers } = readTransfers(await bookingsWithInvoices(today), today);
    transfer = transfers.find((one) => one.id === body.id);
  } catch {
    return NextResponse.json(
      { error: "The bookings could not be read, so nothing was saved. Try again." },
      { status: 503 },
    );
  }
  if (!transfer) {
    return NextResponse.json(
      { error: "That transfer is no longer on the invoice. Reload the page." },
      { status: 404 },
    );
  }
  const details = cleanDetails(body, transfer);
  if (typeof details === "string") return NextResponse.json({ error: details }, { status: 400 });
  try {
    await saveDetails(transfer, details, today);
  } catch (error) {
    const why = error instanceof CleaningStoreError ? "The store did not answer" : "That did not work";
    return NextResponse.json({ error: `${why}, so nothing was saved. Try again.` }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
