import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";
import type { SheetFont } from "./sheet-html";

/** Prints one HTML document to PDF with headless Chrome. Node only. */

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Unpacked once per server: two requests unpacking at once could run a half-written file. */
let unpacked: Promise<{ executablePath: string; args: string[] }> | null = null;

function chrome() {
  unpacked ??= (async () => {
    if (process.platform !== "linux") {
      if (!existsSync(MAC_CHROME)) throw new Error("Google Chrome is not installed on this computer.");
      return { executablePath: MAC_CHROME, args: [] };
    }
    const { default: chromium } = await import("@sparticuz/chromium");
    return { executablePath: await chromium.executablePath(), args: chromium.args };
  })();
  unpacked.catch(() => (unpacked = null));
  return unpacked;
}

export async function printPdf(html: string): Promise<Uint8Array> {
  const { executablePath, args } = await chrome();
  const browser = await puppeteer.launch({ executablePath, args, headless: "shell" });
  try {
    const page = await browser.newPage();
    // Everything it needs is inside the document, so it is given no network at all.
    await page.setOfflineMode(true);
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return await page.pdf({ preferCSSPageSize: true, printBackground: true });
  } finally {
    await browser.close();
  }
}

const FONTS: [family: string, weight: string, file: string][] = [
  ["Poppins", "600", "poppins-latin-600"],
  ["Poppins", "700", "poppins-latin-700"],
  ["IBM Plex Sans", "400 600", "ibm-plex-sans-latin"],
  ["IBM Plex Mono", "500", "ibm-plex-mono-latin"],
  ["Unbounded", "800", "unbounded-latin"],
];

/** The site's own font files. next.config.ts puts them in this route's function by name, because
 * the ignore comment keeps the tracer from copying the whole project in. */
export function sheetFonts(): Promise<SheetFont[]> {
  return Promise.all(
    FONTS.map(async ([family, weight, file]) => {
      const bytes = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "src/fonts", `${file}.woff2`));
      return { family, weight, uri: `data:font/woff2;base64,${bytes.toString("base64")}` };
    }),
  );
}
