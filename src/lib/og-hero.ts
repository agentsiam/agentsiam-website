import { readFile } from "node:fs/promises";
import path from "node:path";
import { heroPhoto, pickPhoto } from "@/lib/photos";

/**
 * A photo set's hero frame, as a data URI, for use inside an opengraph-image route.
 *
 * Satori cannot resolve a Next static import or a relative path, so the bytes have to be
 * inlined. Shared between every opengraph-image.tsx under lotushouse/ so each route does not
 * repeat the same readFile-and-base64 block.
 */
export async function heroDataUri(slug: string, preference: string[] = []): Promise<string | undefined> {
  const hero = preference.map((fragment) => pickPhoto(slug, fragment)).find(Boolean) ?? heroPhoto(slug);
  if (!hero) return undefined;
  try {
    // The ignore comment keeps Vercel's file tracer from copying the whole src/photos folder into
    // every function (197 MB each, stored again per deployment, most of the December 2026 bill).
    // Share images are drawn at build time, when the folders are on disk. A pool house's photos
    // are fetched into src/house-photos by the build; every other set is in src/photos.
    const from = (folder: string) => path.join(/* turbopackIgnore: true */ process.cwd(), folder, slug, hero.file);
    const bytes = await readFile(from("src/house-photos")).catch(() => readFile(from("src/photos")));
    // Satori reads JPEG and PNG only, and a house's first photo can be any kind a page can show.
    const jpeg = /\.jpe?g$/i.test(hero.file) ? bytes : await (await import("sharp")).default(bytes).jpeg().toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    // A missing file must not fail the build. Falls back to the flat brand panel, the same
    // treatment the gallery uses when a photo set is empty.
    return undefined;
  }
}
