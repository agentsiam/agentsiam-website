import sharp from "sharp";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { introductionFee } from "@/lib/admin/owner-delivery";
import { pdfGaps } from "@/lib/admin/property-status";
import { isHeic, readPoolPhoto, readPriceBook, readPropertyEvidence, readSheetWords } from "@/lib/admin/store";
import type { PoolProperty } from "@/lib/admin/types";
import { todayInBangkok } from "@/lib/cleaning/document";
import { en } from "@/i18n/dictionaries/en";
import { photoSet } from "@/lib/photos";
import type { Property } from "@/lib/property";
import { printPdf, sheetFonts } from "./print";
import { priceGaps, sheetOf, type SheetWords } from "./sheet";
import { sheetHtml, type SheetPhoto } from "./sheet-html";
import { choosePhotos, type LoadPhoto } from "./sheet-photos";

/** Sharper than the largest box on an A4 page needs, and small enough to send on WhatsApp. */
const LONGEST = 1400;
/** Photos read and scaled at once, so a house with fifty does not fill the function's memory. */
const AT_ONCE = 8;

async function toSheetPhoto(bytes: Buffer, caption: string): Promise<SheetPhoto> {
  const { data, info } = await sharp(bytes)
    .rotate()
    .resize({ width: LONGEST, height: LONGEST, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 76, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  return { uri: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height, caption };
}

/** A listed house with no wording file of its own borrows its page's, except a line that names the
 * house: a PDF never does. */
function pageWords(house: Property | undefined): SheetWords {
  if (!house) return {};
  const usable = (key: keyof typeof en | undefined, most: number) => {
    const text = key ? en[key] : "";
    return text.length <= most && !text.includes(house.title) ? text : undefined;
  };
  return { tagline: usable(house.taglineKey, 160), description: usable(house.descriptionKeys[0], 300) };
}

export type BuiltPdf = { pdf: Uint8Array } | { missing: string[] };

/**
 * One property's PDF, built now from its CRM row. Nothing is kept, so it is never out of date.
 *
 * `priced` is which of its two links was opened. The one with a price still opens without it while
 * the price may not show.
 *
 * `site` fetches one of this deployment's own files by path, for the photos on the property's page.
 */
export async function buildPropertyPdf(
  row: PoolProperty,
  priced: boolean,
  site: (path: string) => Promise<Buffer | null>,
): Promise<BuiltPdf> {
  const id = row.property_id;
  const house = siteHouseOfPoolRow(id);
  const [evidence, words, priceBook] = await Promise.all([
    readPropertyEvidence(id),
    readSheetWords(id),
    readPriceBook().catch(() => null),
  ]);
  const onPage = house ? photoSet(house.photoSet) : [];
  const { missing } = pdfGaps(row, { ...evidence, sitePhotos: onPage.length });
  const ratePct = priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null;
  const { sheet, problems } = sheetOf(row, { ...pageWords(house), ...words }, {
    ratePct,
    priced: priced && priceGaps(row, ratePct, Boolean(house)).length === 0,
  });
  if (missing.length > 0 || problems.length > 0) return { missing: [...missing, ...problems] };

  const read: LoadPhoto = async ({ from, name, caption }) => {
    if (from === "crm" && isHeic(name)) return null;
    try {
      const bytes = from === "crm" ? await readPoolPhoto(id, name) : await site(name);
      return bytes ? await toSheetPhoto(bytes, caption) : null;
    } catch (error) {
      console.error(`property-pdf: ${id}/${name} could not be used.`, error);
      return null;
    }
  };
  let free = AT_ONCE;
  const waiting: (() => void)[] = [];
  const load: LoadPhoto = async (source) => {
    if (free > 0) free -= 1;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await read(source);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free += 1;
    }
  };
  const [photos, fonts] = await Promise.all([
    choosePhotos(words, evidence, onPage.map((photo) => ({ name: photo.src.src, caption: "" })), load),
    sheetFonts(),
  ]);
  const [year, month, day] = todayInBangkok().split("-");
  const html = photos ? sheetHtml(sheet, photos, fonts, `${day}/${month}/${year}`) : null;
  if (!html) return { missing: ["photos that can be opened: three for the first page and three or four more"] };
  return { pdf: await printPdf(html) };
}
