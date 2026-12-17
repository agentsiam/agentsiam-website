import { get, put } from "@vercel/blob";
import { MAX_PHOTO_BYTES } from "@/lib/cleaning/comment-shape";
import { photosConfigured, readPhoto } from "@/lib/cleaning/photos";
import { ISSUE_PHOTO_PREFIX } from "./routes";

/**
 * An issue's photographs, in the same private store as the cleaning threads' and under their
 * own prefix, with no expiry: the monthly sweep lists `cleaning/` and never sees these.
 */

const PATH = /^issues\/\d{4}-\d{2}-\d{2}\/[A-Za-z0-9._-]{1,120}$/;

export const isIssuePhoto = (path: unknown): path is string =>
  typeof path === "string" && PATH.test(path);

export async function storeIssuePhoto(file: Blob): Promise<string | null> {
  if (!photosConfigured() || !file.type.startsWith("image/")) return null;
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) return null;
  try {
    const day = new Date().toISOString().slice(0, 10);
    const result = await put(`${ISSUE_PHOTO_PREFIX}${day}/photo`, file, {
      access: "private", addRandomSuffix: true, contentType: file.type,
    });
    return result.pathname;
  } catch {
    return null;
  }
}

/** Copy a photograph off a cleaning thread, where it would be deleted after a month. Null when it
 * could not be copied, which stops the issue being logged without it. */
export async function keepThreadPhoto(path: string): Promise<string | null> {
  const found = await readPhoto(path);
  if (!found.ok) return null;
  const bytes = await new Response(found.stream).arrayBuffer();
  return storeIssuePhoto(new Blob([bytes], { type: found.contentType }));
}

export async function readIssuePhoto(path: string) {
  if (!photosConfigured() || !isIssuePhoto(path)) return null;
  try {
    const found = await get(path, { access: "private" });
    return found && found.statusCode === 200 ? found : null;
  } catch {
    return null;
  }
}
