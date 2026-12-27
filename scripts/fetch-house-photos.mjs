/**
 * Brings the photos on the pool houses' pages here from the document store, where the one copy of
 * each is kept: property-pool-photos/<P-id>/, with page.json saying which are on the page, in what
 * order and with what description. A photo that is not on that list is never fetched.
 *
 * Runs before every `npm run dev` and `npm run build`, ahead of build-photo-manifest.mjs. Writes
 * src/house-photos/<slug>/ with an index.json (neither is in git) and
 * src/lib/admin/house-photos.generated.ts, which is what the admin and the ten-minute check
 * compare the CRM with.
 *
 * What a page imports is served as the file it is, so each one is cleaned here first: no place, no
 * camera, no caption. A drone photo carries the house's exact position, and a page never says it.
 *
 * If the CRM cannot be read a production build fails and the live site stays as it is. Elsewhere
 * the houses' pages are built without photos, and this says so.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { cleanPhoto } from "./clean-photo.mjs";
import { compile, repo } from "./crm-test-compile.mjs";

const OUT = join(repo, "src/house-photos");
const LIVE = join(repo, "src/lib/admin/house-photos.generated.ts");
// Vercel keeps .next/cache from one build to the next, so only a new photo is downloaded.
const CACHE = join(repo, ".next/cache/house-photos");
/** Each page's photos as the last build had them. */
const LAST = join(CACHE, "last.json");
const CLEANED = "v1";
const AT_ONCE = 6;

if (!process.env.CRM_GITHUB_TOKEN && !process.env.CRM_LOCAL_PATH && existsSync(join(repo, ".env.local"))) {
  process.loadEnvFile(join(repo, ".env.local"));
}
const production = process.env.VERCEL_ENV === "production";

async function each(items, work) {
  const left = [...items];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let item = left.shift(); item; item = left.shift()) await work(item);
  }));
}

const built = compile("house-photos", ["src/lib/admin/site-house-rows.ts", "src/lib/admin/store.ts", "src/lib/admin/page-photos.ts"], { images: true });
try {
  const { SITE_HOUSE_POOL_ROWS } = built.load("lib/admin/site-house-rows.js");
  const { readPagePhotos, readPoolPhoto, storeProblem } = built.load("lib/admin/store.js");
  const { setPath } = built.load("lib/admin/page-photos.js");

  const problem = storeProblem();
  if (problem) {
    if (production) throw new Error(problem);
    console.warn(`[house photos] the pool houses' pages are built without photos. ${problem}`);
    await rm(OUT, { recursive: true, force: true });
    await mkdir(OUT, { recursive: true });
    await writeFile(join(OUT, "index.json"), JSON.stringify(Object.fromEntries(Object.keys(SITE_HOUSE_POOL_ROWS).map((slug) => [slug, []]))));
  } else {
    const live = {};
    const index = {};
    const wanted = [];
    const cached = (sha) => join(CACHE, `${CLEANED}-${sha}`);
    const last = existsSync(LAST) ? JSON.parse(await readFile(LAST, "utf8")) : {};
    for (const [slug, id] of Object.entries(SITE_HOUSE_POOL_ROWS)) {
      const page = await readPagePhotos(id);
      // A list that cannot be used leaves the page the photos the last build gave it.
      if (page.problem) {
        console.warn(`[house photos] ${slug} (${id}): ${page.problem}`);
        page.photos = (last[slug] ?? []).filter((photo) => existsSync(cached(photo.sha)));
      }
      for (const file of page.gone) console.warn(`[house photos] ${slug} (${id}): ${file} is on its page's list and no longer in the folder, so it leaves the page`);
      live[slug] = page.photos;
      index[slug] = page.photos.map((photo) => ({ file: setPath(photo), room: photo.room ?? "", caption: photo.alt, title: "" }));
      wanted.push(...page.photos.map((photo) => ({ id, photo, path: join(OUT, slug, setPath(photo)) })));
    }

    await mkdir(CACHE, { recursive: true });
    const unusable = new Set();
    let fetched = 0;
    await each(new Map(wanted.map((one) => [one.photo.sha, one])).values(), async ({ id, photo }) => {
      if (existsSync(cached(photo.sha))) return;
      const bytes = await readPoolPhoto(id, photo.file);
      if (!bytes) throw new Error(`${id}: ${photo.file} could not be read`);
      const sha = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
      if (sha !== photo.sha) throw new Error(`${id}: ${photo.file} changed while it was read. Build again.`);
      try {
        await writeFile(cached(photo.sha), await cleanPhoto(bytes));
        fetched += 1;
      } catch (error) {
        // One damaged file leaves the page, and the page stays.
        unusable.add(photo.sha);
        console.warn(`[house photos] ${id}: ${photo.file} cannot be opened, so it is left off (${error.message})`);
      }
    });

    await rm(OUT, { recursive: true, force: true });
    for (const { photo, path } of wanted) {
      if (unusable.has(photo.sha)) continue;
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, await readFile(cached(photo.sha)));
    }
    const used = new Set(wanted.map((one) => `${CLEANED}-${one.photo.sha}`));
    for (const name of await readdir(CACHE)) if (!used.has(name) && name !== "last.json") await rm(join(CACHE, name));
    for (const slug of Object.keys(index)) index[slug] = index[slug].filter((_, at) => !unusable.has(live[slug][at].sha));
    await writeFile(join(OUT, "index.json"), JSON.stringify(index, null, 1));
    await writeFile(LAST, JSON.stringify(live));
    await writeFile(
      LIVE,
      "// GENERATED FILE -- do not edit by hand.\n// Written by scripts/fetch-house-photos.mjs from page.json in each house's photo folder in the CRM.\n" +
        'import type { LivePhoto } from "./page-photos";\n\n/** The photos on each pool house\'s page in this build, first to last, by site slug. */\n' +
        `export const HOUSE_PHOTOS: Record<string, LivePhoto[]> = ${JSON.stringify(live, null, 2)};\n`,
    );
    console.log(`[house photos] ${wanted.length} photos of ${Object.keys(live).length} houses, ${fetched} new`);
  }
} finally {
  built.done();
}
