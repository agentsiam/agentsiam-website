import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { availabilityInput } from "@/lib/admin/availability";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { addAvailability, RefusedError, StoreError } from "@/lib/admin/store";
import { CsvError } from "@/lib/admin/csv";

export const runtime = "nodejs";

/**
 * Adding one answer about when a pool house is booked or free, from the house's page.
 *
 * Only ever an addition. A wrong answer is put right by adding the right one, which is read
 * over it for the same nights, so the file keeps what was said and when. The rules are in
 * src/lib/admin/availability.ts and the store checks them again inside the write.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: read.status });

  try {
    const id = await addAvailability(availabilityInput(read.value), session.who);
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof RefusedError || error instanceof CsvError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof StoreError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}
