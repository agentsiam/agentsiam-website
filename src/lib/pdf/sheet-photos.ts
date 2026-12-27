import type { PhotoTag } from "@/lib/admin/property-status";
import { isLandscape, planPages, type SheetPhoto, type SheetPhotos } from "./sheet-html";
import type { SheetWords } from "./sheet";
import { SPACE_LABELS } from "./sheet-parts";

/**
 * Which photos a property's PDF shows: every usable one, because a client decides on the home from
 * them (Paul, 24/12/2026). Only a repeat and a photo tagged never to be used are left out. Pure:
 * `load` does the reading.
 *
 * All of them are in the house's one CRM folder. In order: the ones chosen in its wording file, the
 * tagged ones, and the ones on its agentsiam.com page that have no tag. Photos nobody has tagged or
 * put on the page are used only when those are too few. Missing rooms never hold the PDF.
 */
export type PhotoSource = { name: string; caption: string };
export type LoadPhoto = (source: PhotoSource) => Promise<SheetPhoto | null>;

/** The most telling space first, as select_photos.py in the property-presentation skill ranks them. */
const SPACE_RANK: Record<string, number> = {
  "private-pool": 10, view: 9, living: 8.5, exterior: 8, "private-outdoor": 7, "shared-pool": 7,
  bedroom: 6, kitchen: 6, dining: 5, bathroom: 5, workspace: 4, "shared-gym": 4, "shared-garden": 4,
  "shared-other": 3, entrance: 3, utility: 2, neighbourhood: 2, circulation: 1,
};

export function captionOf(tag: PhotoTag | undefined): string {
  if (!tag) return "";
  if (tag.label) return tag.label;
  const room = tag.room ?? "";
  const space = tag.space ?? "";
  // A room may be a short name ("bedroom 2") or a name and a description ("living room: grey
  // sofa"); the caption takes only the name.
  const name = room.split(":")[0].trim();
  const named = name.charAt(0).toUpperCase() + name.slice(1);
  if (name && name.length <= 28) {
    if (room.includes(":")) return named;
    if (["bedroom", "bathroom", "private-outdoor", "exterior", "neighbourhood"].includes(space) && name !== space) {
      return { Front: "Front of the house", Street: "The street" }[named] ?? named;
    }
  }
  return SPACE_LABELS[space] ?? "";
}

const REFRAMED = /-(?:landscape|portrait)(\.\w+)$/;

/** A reframed copy ("kitchen-landscape.jpg") takes the tag of the photo it was cut from. */
const tagOf = (tags: Record<string, PhotoTag> | null, name: string) =>
  tags?.[name] ?? tags?.[name.replace(REFRAMED, "$1")];

/** Tagged photos, best first and one of each room before a second of any. */
function tagged(names: string[], tags: Record<string, PhotoTag> | null): string[] {
  const usable = names.filter((name) => tags?.[name] && !tags[name].exclude && !tags[name].same_as);
  const score = (name: string) => {
    const tag = tags![name];
    return Number(tag.quality ?? 3) * 10 + (SPACE_RANK[tag.space ?? ""] ?? 0);
  };
  const seen = new Map<string, number>();
  return usable
    .sort((a, b) => score(b) - score(a))
    .map((name) => {
      const room = tags![name].room ?? tags![name].space ?? "";
      const turn = seen.get(room) ?? 0;
      seen.set(room, turn + 1);
      return { name, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .map((one) => one.name);
}

/** The hero, then every other photo over as many pages as they fill, in the order given. Three wide
 * photos lead when there are three, unless `hero` was chosen. */
function arrange(photos: SheetPhoto[], chosen: SheetPhoto[] = []): SheetPhotos | null {
  const wide = photos.filter(isLandscape);
  const hero = chosen.length === 3 ? chosen : (wide.length >= 3 ? wide : photos).slice(0, 3);
  const rest = photos.filter((photo) => !hero.includes(photo));
  const left = { wide: rest.filter(isLandscape), tall: rest.filter((photo) => !isLandscape(photo)) };
  const plan = planPages(left.wide.length, left.tall.length);
  if (hero.length !== 3 || !plan) return null;
  const take = ([l, p]: [number, number]) => [...left.wide.splice(0, l), ...left.tall.splice(0, p)];
  return { hero, full: plan.full.map(take), gallery: take(plan.last) };
}

/** The photo a reframed copy or a near-identical shot shows, so that neither is shown beside it. */
const shotOf = (tags: Record<string, PhotoTag> | null, name: string) => {
  const original = name.replace(REFRAMED, "$1");
  return tags?.[name]?.same_as ?? tags?.[original]?.same_as ?? (tags?.[original] ? original : name);
};

export async function choosePhotos(
  words: SheetWords,
  crm: { photos: string[]; page: string[]; tags: Record<string, PhotoTag> | null },
  load: LoadPhoto,
): Promise<SheetPhotos | null> {
  const ofCrm = (name: string): PhotoSource => ({ name, caption: captionOf(tagOf(crm.tags, name)) });
  const all = async (sources: PhotoSource[]) => (await Promise.all(sources.map(load))).filter((one) => one !== null);

  const listed = (paths: string[] | undefined) => (paths ?? []).map((one) => one.split("/").pop() ?? "");
  const [hero, gallery, full] = [listed(words.hero), listed(words.gallery), listed(words.gallery_full)];
  const chosen = [...hero, ...gallery, ...full];
  const looked = tagged(crm.photos, crm.tags);
  const seen = new Set(looked.map((name) => shotOf(crm.tags, name)));
  looked.push(...crm.page.filter((name) => !crm.tags?.[name] && !seen.has(shotOf(crm.tags, name))));
  const shown = new Set(chosen.map((name) => shotOf(crm.tags, name)));
  // The chosen photos lead, and every other usable one follows them. A choice that names a photo no
  // longer in the folder is out of date, so the photos are put in order again.
  if (hero.length === 3 && chosen.every((name) => crm.photos.includes(name))) {
    const others = looked.filter((name) => !shown.has(shotOf(crm.tags, name)));
    const [first, rest] = await Promise.all([all(hero.map(ofCrm)), all([...gallery, ...full, ...others].map(ofCrm))]);
    const arranged = first.length === 3 ? arrange([...first, ...rest], first) : null;
    if (arranged) return arranged;
  }

  const first = await all(looked.map(ofCrm));
  const arranged = arrange(first);
  if (arranged) return arranged;
  const rest = crm.photos.filter((name) => !crm.tags?.[name] && !crm.page.includes(name));
  return arrange([...first, ...(await all(rest.map(ofCrm)))]);
}
