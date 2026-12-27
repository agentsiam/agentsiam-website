/**
 * Which photos of a pool house guests see on its agentsiam.com page, and in what order.
 *
 * Every photo of a house is saved once, in property-pool-photos/<P-id>/ in the document store. A
 * photo being there shows it to nobody. `page.json` in the same folder is the list of the ones on
 * the page, first to last, and a photo not on it is never published. The list is only acted on for
 * a house that has a page (site-house-rows.ts).
 *
 * Pure: the store reads and writes the file, and scripts/fetch-house-photos.mjs builds from it.
 */

export const PAGE_FILE = "page.json";

export type PagePhoto = {
  /** The file's name in the house's folder. */
  file: string;
  /** What the photo shows, in English: the alt text and the caption in the viewer. */
  alt: string;
  /** The file name guests get, where it is not the one publicName makes. */
  as?: string;
  /** Groups the viewer, such as "Floor Plan". */
  room?: string;
};

export type PageList = { photos: PagePhoto[] };

/** One photo as the page shows it. `sha` is git's for the file, so a replaced file is noticed. */
export type LivePhoto = PagePhoto & { sha: string };

const SHOWABLE = /\.(?:jpe?g|png|webp|avif)$/i;
export const ALT_MAX = 200;

/** The name guests get: a name from the CRM starts with the house's ID, its CRM name and the day
 * it was saved, and none of that is for them. */
export function publicName(photo: PagePhoto): string {
  if (photo.as) return photo.as;
  const bare = photo.file.replace(/^p-\d{4,}-(?:.*?-)?\d{4}-\d{2}-\d{2}-/i, "");
  return /^p-\d{4,}/i.test(bare) ? `photo${bare.slice(bare.lastIndexOf("."))}` : bare;
}

/** Where the photo sits inside its page's set, which is also how pages pick one out by name. */
export function setPath(photo: PagePhoto): string {
  return photo.room ? `${photo.room}/${publicName(photo)}` : publicName(photo);
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const plainName = (value: string) => value !== "" && !/[/\\\p{Cc}]/u.test(value) && !value.startsWith(".");

/** The file's own value as a list, or the reason it cannot be used. It is edited by hand too. */
export function readPageList(value: unknown): PageList | { problem: string } {
  const list = (value as { photos?: unknown } | null)?.photos;
  if (!Array.isArray(list)) return { problem: `${PAGE_FILE} has no photos list` };
  const photos: PagePhoto[] = [];
  for (const [index, one] of list.entries()) {
    const entry = (one ?? {}) as Record<string, unknown>;
    const photo: PagePhoto = { file: text(entry.file), alt: text(entry.alt) };
    if (text(entry.as)) photo.as = text(entry.as);
    if (text(entry.room)) photo.room = text(entry.room);
    const named = photo.file || `photo ${index + 1}`;
    if (!plainName(photo.file) || !SHOWABLE.test(photo.file)) return { problem: `${PAGE_FILE}: ${named} is not a photo a page can show` };
    if (!photo.alt) return { problem: `${PAGE_FILE}: ${named} has no description` };
    if (photo.as && (!plainName(photo.as) || !SHOWABLE.test(photo.as))) return { problem: `${PAGE_FILE}: ${named} has a public name that cannot be used` };
    if (photo.room && !plainName(photo.room)) return { problem: `${PAGE_FILE}: ${named} has a room that cannot be used` };
    photos.push(photo);
  }
  const twice = (values: string[]) => values.find((one, index) => values.indexOf(one) !== index);
  const repeated = twice(photos.map((one) => one.file)) ?? twice(photos.map((one) => setPath(one).toLowerCase()));
  return repeated ? { problem: `${PAGE_FILE} has ${repeated} twice` } : { photos };
}

export type PageChange =
  | { action: "add"; file: string; alt: string }
  | { action: "remove"; file: string }
  | { action: "first"; file: string };

/** The list after one change, or why it is refused. `folder` is what the house's folder holds. */
export function changePageList(
  list: PageList,
  change: PageChange,
  folder: string[],
  tags: Record<string, { exclude?: string }> | null,
): PageList | { problem: string } {
  const on = list.photos.find((one) => one.file === change.file);
  if (change.action === "add") {
    const alt = change.alt.replace(/\s+/g, " ").trim();
    if (on) return { problem: "That photo is already on the page." };
    if (!folder.includes(change.file)) return { problem: "That photo is not in the house's folder any more. Reload the page." };
    if (!SHOWABLE.test(change.file)) return { problem: "A browser cannot show that kind of file. Save the photo as a JPEG first." };
    if (tags?.[change.file]?.exclude) return { problem: `That photo is marked never to be used: ${tags[change.file].exclude}.` };
    if (alt.length < 5) return { problem: "Say what the photo shows, in a few words of English." };
    if (alt.length > ALT_MAX) return { problem: `Keep the description under ${ALT_MAX} characters.` };
    const photo: PagePhoto = { file: change.file, alt };
    const taken = new Set(list.photos.map((one) => setPath(one).toLowerCase()));
    const name = publicName(photo);
    const dot = name.lastIndexOf(".");
    for (let count = 2; taken.has(setPath(photo).toLowerCase()); count += 1) {
      photo.as = `${name.slice(0, dot)}-${count}${name.slice(dot)}`;
    }
    return { photos: [...list.photos, photo] };
  }
  if (!on) return { problem: "That photo is not on the page any more. Reload the page." };
  const others = list.photos.filter((one) => one !== on);
  if (change.action === "first") return { photos: [on, ...others] };
  if (!others.some((one) => folder.includes(one.file))) return { problem: "It is the page's only photo. Add another first." };
  return { photos: others };
}

/** What the next build changes in the page's photos, in words. Empty when they match. */
export function photosChanged(live: LivePhoto[], next: LivePhoto[]): string[] {
  const key = (one: LivePhoto) => JSON.stringify([setPath(one), one.sha, one.alt]);
  const before = new Set(live.map(key));
  const after = new Set(next.map(key));
  const added = next.filter((one) => !before.has(key(one))).length;
  const gone = live.filter((one) => !after.has(key(one))).length;
  if (added > 0 || gone > 0) return [`photos (${live.length} to ${next.length}${live.length === next.length ? ", changed" : ""})`];
  return next.some((one, index) => key(one) !== key(live[index])) ? ["photo order"] : [];
}
