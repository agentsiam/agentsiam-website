import sharp from "sharp";
import { currentSession } from "@/lib/admin/guard";
import { readPoolPhoto } from "@/lib/admin/store";

export const runtime = "nodejs";

/**
 * One pool photo, for the admin only, resized on the way out.
 *
 * The photos live in the document store, which is private, so they cannot be linked to
 * directly: this route reads one for a signed-in person and nobody else. It also shrinks it,
 * because the folders hold phone photos at full size, one house alone 85 megabytes, and a
 * gallery of thumbnails should not download every original.
 *
 * `?property=P-####&name=<file>&w=<width>`. The width is one of three sizes, so the cache
 * holds three copies of a photo at most rather than one per pixel someone asks for.
 */
const WIDTHS = [240, 640, 1600] as const;

export async function GET(request: Request) {
  if (!(await currentSession())) {
    return new Response("Not signed in.", { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const property = searchParams.get("property") ?? "";
  const name = searchParams.get("name") ?? "";
  const asked = Number(searchParams.get("w"));
  const width = WIDTHS.find((size) => size >= asked) ?? WIDTHS[WIDTHS.length - 1];

  const original = await readPoolPhoto(property, name).catch(() => null);
  if (!original) return new Response("No such photo.", { status: 404 });

  // rotate() first applies the phone's orientation flag, or a portrait shot lies on its side.
  const resized = await sharp(original)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(resized), {
    headers: {
      "Content-Type": "image/jpeg",
      // Private: only this browser keeps it, and only because it is signed in.
      "Cache-Control": "private, max-age=86400",
    },
  });
}
