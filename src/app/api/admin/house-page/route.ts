import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { savePage, switchOff, switchOn, type PageInput } from "@/lib/admin/house-page";
import { LIVE_HOUSES } from "@/lib/admin/live-houses";
import { introductionFee } from "@/lib/admin/owner-delivery";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import {
  changeHousePage, PROPERTY_ID, readPageFiles, readPriceBook, readProperty, readPropertyEvidence, RefusedError, StoreError,
} from "@/lib/admin/store";
import { today } from "@/lib/admin/types";

export const runtime = "nodejs";

/**
 * A house's page on agentsiam.com: its words and details, and the switch that shows it.
 *
 * Only here, for a signed-in person. The agent API has no way to change a page or show one, because
 * the owner's yes, the public name and the map point are a person's to judge. The site follows by
 * itself within the hour (src/app/api/cron/listing-facts).
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: read.status });
  const { property_id: id, action, page, checked, seen, owner_yes: ownerYes } = read.value as Record<string, unknown>;
  if (typeof id !== "string" || !PROPERTY_ID.test(id)) return NextResponse.json({ error: "property_id is needed." }, { status: 400 });

  try {
    if (action === "off") {
      await changeHousePage(id, switchOff, "page on agentsiam.com switched off", session.who);
      return NextResponse.json({ ok: true });
    }
    const row = await readProperty(id);
    if (!row) return NextResponse.json({ error: `${id} is not in the property pool.` }, { status: 404 });
    if (action === "save" && page && typeof page === "object" && !Array.isArray(page) && typeof seen === "string") {
      await changeHousePage(id, (current) => savePage(current, page as PageInput, { row, checked: checked === true, seen }), "page words edited", session.who);
      return NextResponse.json({ ok: true });
    }
    if (action === "on") {
      const [evidence, files, priceBook] = await Promise.all([readPropertyEvidence(id), readPageFiles(), readPriceBook()]);
      const facts = {
        row,
        ratePct: priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null,
        closed: isClosedHouse(row),
        photos: evidence.page.length,
        ownerReplies: evidence.ownerReplies.length,
        taken: [
          ...LIVE_HOUSES.filter((one) => one.row !== id).map((one) => one.house.slug),
          ...Object.entries(files).flatMap(([other, file]) => {
            const { show, address } = (file && typeof file === "object" ? file : {}) as { show?: unknown; address?: unknown };
            return other !== id && show === true && typeof address === "string" ? [address] : [];
          }),
        ],
      };
      await changeHousePage(
        id,
        (current) => switchOn(current, facts, { ownerYes: ownerYes === true, who: session.who, today: today() }),
        "page on agentsiam.com switched on",
        session.who,
      );
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "action must be save, on or off." }, { status: 400 });
  } catch (error) {
    if (error instanceof RefusedError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof StoreError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}
