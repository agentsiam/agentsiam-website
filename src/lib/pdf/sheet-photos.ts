import type { PhotoTag } from "@/lib/admin/property-status";
import { isLandscape, pickLayout, type SheetPhoto, type SheetPhotos } from "./sheet-html";
import type { SheetWords } from "./sheet";
import { SPACE_LABELS } from "./sheet-parts";

/**
 * Which photos a property's PDF shows. Pure: `load` does the reading.
 *
 * In order: the ones chosen in its wording file, the tagged ones in its CRM folder, the ones on
 * its agentsiam.com page, and last its untagged CRM photos. Missing rooms never hold the PDF.
 */
export type PhotoSource = { from: "crm" | "site"; name: string; caption: string };
export type LoadPhoto = (source: PhotoSource) => Promise<SheetPhoto | null>;

/** Enough for a hero of three and the largest single gallery page. */
const MOST = 15;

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

/** A reframed copy ("kitchen-landscape.jpg") takes the tag of the photo it was cut from. */
const tagOf = (tags: Record<string, PhotoTag> | null, name: string) =>
  tags?.[name] ?? tags?.[name.replace(/-(?:landscape|portrait)(\.\w+)$/, "$1")];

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

/** Three wide photos lead when there are three, and the rest fill the gallery. */
function arrange(photos: SheetPhoto[]): SheetPhotos | null {
  const wide = photos.filter(isLandscape);
  const hero = (wide.length >= 3 ? wide : photos).slice(0, 3);
  const gallery = photos.filter((photo) => !hero.includes(photo));
  const fits = pickLayout(gallery.filter(isLandscape).length, gallery.filter((photo) => !isLandscape(photo)).length);
  return hero.length === 3 && fits ? { hero, gallery, full: [] } : null;
}

export async function choosePhotos(
  words: SheetWords,
  crm: { photos: string[]; tags: Record<string, PhotoTag> | null },
  site: { name: string; caption: string }[],
  load: LoadPhoto,
): Promise<SheetPhotos | null> {
  const ofCrm = (name: string): PhotoSource => ({ from: "crm", name, caption: captionOf(tagOf(crm.tags, name)) });
  const all = async (sources: PhotoSource[]) => (await Promise.all(sources.map(load))).filter((one) => one !== null);

  const listed = (paths: string[] | undefined) => (paths ?? []).map((one) => one.split("/").pop() ?? "");
  const [hero, gallery, full] = [listed(words.hero), listed(words.gallery), listed(words.gallery_full)];
  const chosen = [...hero, ...gallery, ...full];
  // A choice that names a photo no longer in the folder is out of date, so it is made again.
  if (hero.length === 3 && gallery.length > 0 && chosen.every((name) => crm.photos.includes(name))) {
    const [h, g, f] = await Promise.all([hero, gallery, full].map((names) => all(names.map(ofCrm))));
    if (h.length === 3 && g.length === gallery.length) return { hero: h, gallery: g, full: f };
  }

  const groups: PhotoSource[][] = [
    tagged(crm.photos, crm.tags).map(ofCrm),
    site.map((photo) => ({ from: "site", ...photo })),
    crm.photos.filter((name) => !crm.tags?.[name]).map(ofCrm),
  ];
  for (const group of groups) {
    const arranged = arrange(await all(group.slice(0, MOST)));
    if (arranged) return arranged;
  }
  // No one source is enough by itself, so they are put together.
  return arrange(await all(groups.flat().slice(0, MOST)));
}
