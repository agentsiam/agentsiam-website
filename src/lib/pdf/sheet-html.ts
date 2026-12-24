import { CONTACT_EMAIL, CONTACT_TELEPHONE, WHATSAPP_CHAT_URL } from "@/lib/site";
import type { Sheet } from "./sheet";
import { ICONS, LAYOUTS, WORDMARK_PATH, type Tile } from "./sheet-parts";

/**
 * A property's PDF as one HTML document, two A4 pages, or three with a full gallery page.
 *
 * Self-contained: the photos and fonts arrive as data URIs, so the browser that prints it needs no
 * network. Pure, so the tests load it alone.
 */

export type SheetPhoto = { uri: string; width: number; height: number; caption: string };
export type SheetPhotos = { hero: SheetPhoto[]; gallery: SheetPhoto[]; full: SheetPhoto[] };
export type SheetFont = { family: string; weight: string; uri: string };

const INK = "#14141C";
const TEXT = "#181818";
const BODY = "#2A2A33";
const MUTED = "#5B5B6B";
const SURFACE = "#F6F6FB";
const SURFACE_2 = "#EFF0F8";
const BORDER = "#E4E4EE";
const GOLD = "#F0CB86";
const TEAL = "#00B4B1";

/** Pixels, at 96 to the inch: the width between the margins, the gallery's height above the
 * closing band and on a page of its own, and the gap between photos. */
const WIDTH = 714;
const GALLERY_HEIGHT = 797;
const FULL_HEIGHT = 987;
const GAP = 8;

const MONO =
  "font-family:'IBM Plex Mono',monospace;font-weight:500;font-size:11px;letter-spacing:.08em;text-transform:uppercase";

const esc = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const icon = (name: string, color: string, size = 16) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0">${ICONS[name] ?? ICONS.tick}</svg>`;

const wordmark = (height: number, color: string) =>
  `<svg role="img" aria-label="AgentSiam" width="${((height * 84) / 13).toFixed(1)}" height="${height}" viewBox="0 0 84 13" style="display:block;color:${color}"><path d="${WORDMARK_PATH}" fill="currentColor"/></svg>`;

/** Landscape only when clearly wider than tall. A near-square photo goes in a portrait box, which
 * keeps its centre; a wide box would cut off its top and bottom. */
export const isLandscape = (photo: { width: number; height: number }) => photo.width >= 1.2 * photo.height;

const RATIO: Record<Tile, number> = { L: 4 / 3, P: 3 / 4, LL: 2 / 3 };

/** The height at which a band's photos fill the width in their own shapes. */
function bandHeight(band: Tile[]): number {
  const ratios = band.reduce((sum, tile) => sum + RATIO[tile], 0);
  const stacked = band.filter((tile) => tile === "LL").length * (-2 / 3) * GAP;
  return (WIDTH - GAP * (band.length - 1) - stacked) / ratios;
}

/** The largest layout these photos can fill, mixed before all portrait; null when there are too few. */
export function pickLayout(landscape: number, portrait: number): [number, number] | null {
  if (`${landscape},${portrait}` in LAYOUTS) return [landscape, portrait];
  const fits = Object.keys(LAYOUTS)
    .map((key) => key.split(",").map(Number) as [number, number])
    .filter(([l, p]) => l <= landscape && p <= portrait);
  const rank = ([l, p]: [number, number]) => [l > 0 ? 1 : 0, l + p, Math.min(l, p)];
  return (
    fits.sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
    })[0] ?? null
  );
}

/** Every band of two to four photos, with at most one stacked pair. */
function allBands(): Tile[][] {
  const order: Tile[] = ["L", "LL", "P"];
  const bands: Tile[][] = [];
  const grow = (band: Tile[], from: number) => {
    if (band.length >= 2) bands.push(band);
    if (band.length === 4) return;
    for (let i = from; i < order.length; i += 1) {
      if (order[i] === "LL" && band.includes("LL")) continue;
      grow([...band, order[i]], i);
    }
  };
  grow([], 0);
  return bands.sort((a, b) => (a.join() < b.join() ? -1 : 1));
}

/** Rows for a full gallery page, keeping each photo's shape within a few per cent. */
export function justify(landscape: number, portrait: number, height: number): Tile[][] | null {
  const bands = allBands().filter((band) => bandHeight(band) >= 110 && bandHeight(band) <= 520);
  const count = (band: Tile[]) => [
    band.reduce((sum, tile) => sum + (tile === "LL" ? 2 : tile === "L" ? 1 : 0), 0),
    band.filter((tile) => tile === "P").length,
  ];
  let best: { score: number; bands: Tile[][] } | null = null;
  const search = (from: number, l: number, p: number, chosen: Tile[][]) => {
    if (l === landscape && p === portrait && chosen.length >= 2) {
      const heights = chosen.map(bandHeight);
      const scale = (height - GAP * (chosen.length - 1)) / heights.reduce((a, b) => a + b, 0);
      if (scale >= 0.86 && scale <= 1.15) {
        const kinds = new Set(chosen.map((band) => band.join())).size;
        const score =
          Math.abs(Math.log(scale)) * 4 +
          (Math.max(...heights) - Math.min(...heights)) / 1300 -
          (0.25 * kinds) / chosen.length -
          (chosen.some((band) => band.includes("LL")) ? 0.15 : 0);
        if (!best || score < best.score) best = { score, bands: [...chosen] };
      }
      return;
    }
    if (chosen.length === 7) return;
    for (let i = from; i < bands.length; i += 1) {
      const [addL, addP] = count(bands[i]);
      if (l + addL <= landscape && p + addP <= portrait) search(i, l + addL, p + addP, [...chosen, bands[i]]);
    }
  };
  search(0, 0, 0, []);
  const found = best as { score: number; bands: Tile[][] } | null;
  if (!found) return null;
  // Tall and short rows alternate, and every other row is turned round, so the page has rhythm.
  const left = [...found.bands].sort((a, b) => bandHeight(b) - bandHeight(a));
  const out = [left.shift()!];
  while (left.length > 0) out.push((out.length % 2 ? left.pop() : left.shift())!);
  return out.map((band, index) => (index % 2 ? [...band].reverse() : band));
}

function mosaic(photos: SheetPhoto[], height: number): string | null {
  const wide = photos.filter(isLandscape);
  const tall = photos.filter((photo) => !isLandscape(photo));
  const key = height === GALLERY_HEIGHT ? pickLayout(wide.length, tall.length) : ([wide.length, tall.length] as [number, number]);
  const bands = key && (height === GALLERY_HEIGHT ? LAYOUTS[key.join()] : justify(key[0], key[1], height));
  if (!key || !bands) return null;

  // The strongest photos, first in the list, take the largest boxes of their shape.
  const areas: { L: number[]; P: number[] } = { L: [], P: [] };
  for (const band of bands) {
    const h = bandHeight(band);
    for (const tile of band) {
      if (tile === "LL") {
        const area = ((2 / 3) * (h - GAP) * (h - GAP)) / 2;
        areas.L.push(area, area);
      } else if (tile === "L") areas.L.push((4 / 3) * h * h);
      else areas.P.push((3 / 4) * h * h);
    }
  }
  const placed = (list: SheetPhoto[], boxes: number[]) => {
    const out: SheetPhoto[] = [];
    [...boxes.keys()].sort((a, b) => boxes[b] - boxes[a]).forEach((box, index) => (out[box] = list[index]));
    return out;
  };
  const nextWide = placed(wide.slice(0, key[0]), areas.L);
  const nextTall = placed(tall.slice(0, key[1]), areas.P);

  const scale = (height - GAP * (bands.length - 1)) / bands.reduce((sum, band) => sum + bandHeight(band), 0);
  const box = (photo: SheetPhoto, style: string) => {
    const caption = photo.caption
      ? `<span style="position:absolute;left:8px;bottom:8px;max-width:calc(100% - 16px);background:rgba(255,255,255,.92);color:${INK};border-radius:999px;padding:4px 9px;font-family:'IBM Plex Mono',monospace;font-weight:500;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(photo.caption)}</span>`
      : "";
    return `<div style="${style};position:relative;border-radius:16px;overflow:hidden;background:${SURFACE}"><img src="${photo.uri}" style="display:block;width:100%;height:100%;object-fit:cover">${caption}</div>`;
  };
  return bands
    .map((band) => {
      const h = bandHeight(band);
      const cells = band.map((tile) => {
        if (tile === "LL") {
          const pair = [nextWide.shift()!, nextWide.shift()!].map((photo) => box(photo, "flex:1 1 0;min-height:0")).join("");
          return `<div style="width:${((2 / 3) * (h - GAP)).toFixed(2)}px;flex-shrink:0;display:flex;flex-direction:column;gap:${GAP}px">${pair}</div>`;
        }
        const photo = tile === "L" ? nextWide.shift()! : nextTall.shift()!;
        return box(photo, `width:${(RATIO[tile] * h).toFixed(2)}px;flex-shrink:0`);
      });
      return `<div style="display:flex;gap:${GAP}px;height:${(h * scale).toFixed(2)}px">${cells.join("")}</div>`;
    })
    .join("\n");
}

/** `day` is printed on the page as DD/MM/YYYY, so a saved copy says when it was true. Null when the
 * photos fill no layout. */
export function sheetHtml(sheet: Sheet, photos: SheetPhotos, fonts: SheetFont[], day: string): string | null {
  const gallery = mosaic(photos.gallery, GALLERY_HEIGHT);
  if (!gallery || photos.hero.length !== 3) return null;
  const full = photos.full.length > 0 ? mosaic(photos.full, FULL_HEIGHT) : null;
  const pages = full ? 3 : 2;

  const css = [
    ...fonts.map(
      (font) =>
        `@font-face{font-family:'${font.family}';src:url(${font.uri}) format('woff2');font-weight:${font.weight};font-style:normal}`,
    ),
    "@page{size:210mm 297mm;margin:0}html,body{margin:0;background:#fff}*{box-sizing:border-box}",
    `.page{width:794px;height:1123px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;color:${TEXT};break-after:page}.page:last-child{break-after:auto}`,
    "ul{margin:0;padding:0;list-style:none}h1,h2,p{margin:0}",
  ].join("\n");

  const facts = sheet.facts
    .map(
      ([label, value], index) =>
        `<div style="display:flex;flex-direction:column;gap:4px;padding:0 16px;${index === 0 ? "padding-left:0" : `border-left:1px solid ${BORDER}`}"><div style="${MONO};color:${MUTED}">${label}</div><div style="font-family:Poppins;font-weight:700;font-size:17px;letter-spacing:-.015em;color:${TEXT}">${esc(value)}</div></div>`,
    )
    .join("");
  const tiles = sheet.tiles
    .map(
      ([name, label]) =>
        `<li style="display:flex;align-items:center;gap:10px"><span style="width:28px;height:28px;border-radius:8px;background:${SURFACE_2};display:flex;align-items:center;justify-content:center;flex-shrink:0">${icon(name, INK)}</span><span style="font-size:14px;line-height:1.35;color:${BODY}">${esc(label)}</span></li>`,
    )
    .join("");
  const far = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`);
  const landmarks = sheet.landmarks
    .map(
      (one) =>
        `<li style="display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid ${BORDER}">${icon("landmark", INK, 15)}<span style="flex:1 1 auto;font-size:13.5px;font-weight:600">${esc(one.name)}</span><span style="font-size:12.5px;color:${MUTED};white-space:nowrap">${one.minutes} min ${one.mode} · ${far(one.km)}</span></li>`,
    )
    .join("");
  const included = sheet.included
    .map(
      (one) =>
        `<li style="display:flex;gap:8px;align-items:flex-start"><span style="margin-top:1px">${icon("tick", TEAL, 15)}</span><span style="font-size:13.5px;line-height:1.4;color:#fff">${esc(one)}</span></li>`,
    )
    .join("");
  const includedBlock = included
    ? `<h2 style="${MONO};color:${GOLD}">What's included</h2><ul style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${included}</ul><div style="margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.16)">`
    : "<div>";
  const price = sheet.price
    ? `<p style="margin-top:8px;font-family:'IBM Plex Mono',monospace;font-weight:500;font-size:22px;line-height:1.25">${esc(sheet.price.amount)}</p><p style="margin-top:2px;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.82)">${esc(sheet.price.per)}</p>`
    : `<p style="margin-top:8px;font-family:Poppins;font-weight:700;font-size:20px;line-height:1.25;letter-spacing:-.015em">A price for your stay</p>`;
  const contact = `${CONTACT_EMAIL}<br><a href="${WHATSAPP_CHAT_URL}" style="color:rgba(255,255,255,.78);text-decoration:none">WhatsApp ${CONTACT_TELEPHONE}</a>`;

  const hero = (index: number) =>
    `<img src="${photos.hero[index].uri}" style="display:block;width:100%;height:100%;object-fit:cover">`;
  // One wide photo and two small ones; three equal frames when a portrait photo leads, because the
  // wide frame would keep only a strip of it.
  const equal = !isLandscape(photos.hero[0]);
  const columns = equal ? "1fr 1fr 1fr" : "2fr 1fr";
  const side = equal ? "grid-row:1/3;" : "";

  const first = `<section class="page">
<div style="display:grid;grid-template-columns:${columns};grid-template-rows:1fr 1fr;gap:6px;height:262px">
<div style="grid-row:1/3;position:relative;overflow:hidden">${hero(0)}
<div style="position:absolute;top:22px;left:26px;background:rgba(255,255,255,.94);border-radius:999px;padding:10px 16px">${wordmark(14, INK)}</div>
<div style="position:absolute;left:26px;bottom:22px;background:rgba(255,255,255,.94);border-radius:999px;padding:8px 14px;${MONO};color:${INK}">${esc(sheet.heroLabel)}</div></div>
<div style="${side}overflow:hidden">${hero(1)}</div><div style="${side}overflow:hidden">${hero(2)}</div>
</div>
<div style="padding:24px 40px 0">
<p style="${MONO};color:${MUTED}">${esc(sheet.type)} · ${esc(sheet.area)}</p>
<h1 style="margin-top:8px;font-family:Unbounded;font-weight:800;font-size:26px;line-height:1.15;letter-spacing:-.03em;text-wrap:balance">${esc(sheet.title)}</h1>
${sheet.tagline ? `<p style="margin-top:10px;max-width:660px;font-size:15px;line-height:1.55;color:${BODY}">${esc(sheet.tagline)}</p>` : ""}
<div style="margin-top:18px;padding:12px 0;border-top:1px solid ${BORDER};border-bottom:1px solid ${BORDER};display:flex">${facts}</div>
<div style="margin-top:22px;display:grid;grid-template-columns:minmax(0,1fr) 292px;gap:28px;align-items:start">
<div>
${sheet.description ? `<p style="margin-bottom:20px;font-size:15px;line-height:1.55;color:${BODY}">${esc(sheet.description)}</p>` : ""}
<h2 style="font-family:Poppins;font-weight:700;font-size:17px;letter-spacing:-.015em">What this place has</h2>
<ul style="margin-top:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px">${tiles}</ul>
<h2 style="margin-top:22px;${MONO};color:${MUTED}">Where you'll be</h2>
<p style="margin-top:6px;font-size:14px;font-weight:600;line-height:1.4">${esc(sheet.where.line)}</p>
${sheet.where.note ? `<p style="margin-top:2px;font-size:13px;line-height:1.5;color:${MUTED}">${esc(sheet.where.note)}</p>` : ""}
<ul style="margin-top:10px;border-bottom:1px solid ${BORDER}">${landmarks}</ul>
${sheet.pointNote ? `<p style="margin-top:8px;font-size:12px;line-height:1.5;color:${MUTED}">Measured from a point near the house. The exact address follows your booking.</p>` : ""}
</div>
<div style="background:${INK};border-radius:24px;padding:22px;color:#fff">
${includedBlock}
<p style="${MONO};color:${GOLD}">Booking by enquiry</p>
${price}
<p style="margin-top:8px;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.82)">Send us your arrival and departure dates and the number of guests. We'll reply personally with availability and a price for your stay.</p>
</div>
<a href="mailto:${CONTACT_EMAIL}" style="margin-top:18px;display:flex;align-items:center;justify-content:center;gap:8px;height:44px;border-radius:999px;background:#fff;color:${INK};text-decoration:none;font-family:Poppins;font-weight:600;font-size:14px">Enquire about availability ${icon("arrow", INK, 16)}</a>
<p style="margin-top:10px;text-align:center;font-size:12px;line-height:1.6;color:rgba(255,255,255,.78)">${contact}</p>
<div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.16)"><p style="${MONO};color:${GOLD}">Introduced by AgentSiam</p><p style="margin-top:6px;font-size:12.5px;line-height:1.5;color:rgba(255,255,255,.82)">The owner runs the stay, and we introduce you.</p></div>
</div>
</div>
</div>
<div style="position:absolute;left:40px;right:40px;bottom:26px;display:flex;justify-content:space-between;${MONO};color:${MUTED}"><span>agentsiam.com · ${CONTACT_EMAIL}</span><span>As of ${day} · 1 / ${pages}</span></div>
</section>`;

  const head = (page: number) =>
    `<div style="display:flex;justify-content:space-between;align-items:center;height:40px">${wordmark(14, INK)}<div style="display:flex;gap:14px;${MONO};color:${MUTED}"><span>${esc(sheet.shortTitle)}</span><span style="color:${INK}">${page} / ${pages}</span></div></div>`;
  const galleryPage = full
    ? `<section class="page" style="padding:36px 40px 40px;display:flex;flex-direction:column">${head(2)}<div style="margin-top:20px;height:${FULL_HEIGHT}px;display:flex;flex-direction:column;gap:${GAP}px">${full}</div></section>`
    : "";
  const steps = [
    "Send us your dates and who is coming.",
    "We check the dates with the owner and reply with a price.",
    "You confirm, and we introduce you to the owner to book.",
  ]
    .map(
      (step, index) =>
        `<li style="display:flex;gap:10px;align-items:flex-start"><span style="width:22px;height:22px;border-radius:999px;background:${GOLD};color:${INK};font-family:Poppins;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0">${index + 1}</span><span style="font-size:13px;line-height:1.45;color:#fff">${step}</span></li>`,
    )
    .join("");
  const last = `<section class="page" style="padding:36px 40px 40px;display:flex;flex-direction:column">
${head(pages)}
<div style="margin-top:20px;height:${GALLERY_HEIGHT}px;display:flex;flex-direction:column;gap:${GAP}px">${gallery}</div>
<div style="margin-top:20px;flex:1 1 auto;background:${INK};border-radius:24px;padding:22px 24px;display:flex;gap:24px;align-items:center">
<div style="flex:1 1 0;min-width:0"><p style="${MONO};color:${GOLD}">How booking works</p><h2 style="margin-top:6px;font-family:Poppins;font-weight:700;font-size:18px;color:#fff">Three steps to your stay</h2><ul style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${steps}</ul></div>
<div style="width:196px;flex-shrink:0;display:flex;flex-direction:column;gap:10px">
<a href="mailto:${CONTACT_EMAIL}" style="display:flex;align-items:center;justify-content:center;gap:8px;height:44px;border-radius:999px;background:#fff;color:${INK};text-decoration:none;font-family:Poppins;font-weight:600;font-size:13.5px">Enquire now ${icon("arrow", INK, 16)}</a>
<p style="text-align:center;font-size:12px;line-height:1.6;color:rgba(255,255,255,.78)">${contact}</p></div>
</div>
</section>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(sheet.title)}</title><style>${css}</style></head><body>${first}${galleryPage}${last}</body></html>`;
}
