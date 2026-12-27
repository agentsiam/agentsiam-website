/**
 * A photo without what its file says about where, when and with what it was taken. A JPEG loses
 * those blocks and keeps its picture exactly as it was; the colour profile stays, because the
 * colours depend on it. Anything a phone turned on its side by a flag is turned for real, since the
 * flag is in a block that goes.
 */
import sharp from "sharp";

/** APP1 is EXIF and XMP, APP13 is IPTC, FE is a comment. APP2 carries the colour profile, and also
 * the extra pictures some phones add, which have places of their own. */
function strip(bytes) {
  const kept = [bytes.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xda) {
      // The picture itself, to its own end. Extra pictures after it go too.
      let end = at + 2;
      for (;;) {
        end = bytes.indexOf(0xff, end);
        if (end < 0 || end + 1 >= bytes.length) return null;
        if (bytes[end + 1] === 0xd9) return Buffer.concat([...kept, bytes.subarray(at, end + 2)]);
        end += 1;
      }
    }
    const next = at + 2 + bytes.readUInt16BE(at + 2);
    if (next > bytes.length) return null;
    const app = marker >= 0xe0 && marker <= 0xef;
    const colour = marker === 0xe2 && bytes.toString("latin1", at + 4, at + 15) === "ICC_PROFILE";
    if ((!app && marker !== 0xfe) || marker === 0xe0 || marker === 0xee || colour) kept.push(bytes.subarray(at, next));
    at = next;
  }
  return null;
}

export async function cleanPhoto(bytes) {
  const meta = await sharp(bytes).metadata();
  const turned = (meta.orientation ?? 1) !== 1;
  if (meta.format === "jpeg" && !turned) {
    const bare = strip(bytes);
    if (bare) return bare;
  }
  if (meta.format !== "jpeg" && !turned && !meta.exif && !meta.xmp && !meta.iptc) return bytes;
  const image = sharp(bytes).rotate().keepIccProfile();
  if (meta.format === "png") return image.png().toBuffer();
  if (meta.format === "webp") return image.webp({ quality: 92 }).toBuffer();
  if (meta.format === "heif") return image.avif({ quality: 80 }).toBuffer();
  return image.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}
