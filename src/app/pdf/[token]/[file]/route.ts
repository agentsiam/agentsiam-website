import { currentSession } from "@/lib/admin/guard";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { readProperties } from "@/lib/admin/store";
import { sheetFileName } from "@/lib/pdf/sheet";
import { PDF_TOKEN, rowOfToken } from "@/lib/pdf/link";
import { buildPropertyPdf } from "@/lib/pdf/property-pdf";

export const runtime = "nodejs";
/** A home with fifty photos takes the longest. */
export const maxDuration = 120;

/** Never kept by a browser or a cache, so every opening is the CRM as it stands, and never in a
 * search result: the link is for the person it was sent to. */
const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

const say = (message: string, status: number) =>
  new Response(message, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  const { token } = await params;
  if (!PDF_TOKEN.test(token)) return say("There is no such page.", 404);
  try {
    const opened = rowOfToken(token, await readProperties());
    if (!opened) return say("There is no such page.", 404);
    const { row, priced } = opened;
    if (isClosedHouse(row)) {
      return (await currentSession())
        ? say(`${row.property_id} is closed, so its PDF does not open. Reopen it on its page in the admin first.`, 410)
        : say("This home is no longer offered. Write to hi@agentsiam.com and we will help you find another.", 410);
    }

    const site = async (path: string) => {
      const answer = await fetch(new URL(path, request.url), {
        headers: { cookie: request.headers.get("cookie") ?? "" },
        cache: "no-store",
      });
      return answer.ok ? Buffer.from(await answer.arrayBuffer()) : null;
    };
    const built = await buildPropertyPdf(row, priced, site);
    if ("missing" in built) {
      // What is missing is ours to know, so only a signed-in colleague is told.
      return (await currentSession())
        ? say(`This PDF cannot be built yet. Missing on ${row.property_id}:\n\n${built.missing.map((one) => `- ${one}`).join("\n")}`, 422)
        : say("This page is not available right now. Write to hi@agentsiam.com and we will help you.", 404);
    }
    // Streamed, because Vercel refuses a whole answer over 4.5 MB and a house with many photos
    // comes close.
    const { pdf } = built;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let at = 0; at < pdf.length; at += 65536) controller.enqueue(pdf.subarray(at, at + 65536));
        controller.close();
      },
    });
    return new Response(body, {
      headers: { ...HEADERS, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${sheetFileName(row)}"` },
    });
  } catch (error) {
    console.error("property-pdf: could not be built.", error);
    return say("This page could not be opened just now. Please try again in a minute.", 503);
  }
}
