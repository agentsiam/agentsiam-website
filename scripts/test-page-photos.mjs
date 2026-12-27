/**
 * Which photos of a house guests see: the list in its folder, the changes a person can make to it,
 * and what a photo file loses before it is published. Nothing leaves this process. Run with
 * `npm run test:page-photos`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { cleanPhoto } from "./clean-photo.mjs";
import { checker, compile } from "./crm-test-compile.mjs";

const store = mkdtempSync(join(tmpdir(), "page-photos-"));
Object.assign(process.env, { CRM_GITHUB_TOKEN: "", CRM_LOCAL_PATH: store });
const folder = join(store, "as-salesmarketing/01-crm/property-pool-photos/P-0007");
mkdirSync(folder, { recursive: true });

const built = compile("page-photos", ["src/lib/admin/page-photos.ts", "src/lib/admin/store.ts", "src/lib/admin/listing-state.ts", "src/lib/admin/live-houses.ts", "src/lib/admin/site-house-rows.ts"], { images: true });
const { changePageList, photosChanged, publicName, readPageList } = built.load("lib/admin/page-photos.js");
const { changePagePhotos, readPagePhotos, readPropertyEvidence } = built.load("lib/admin/store.js");
const { pendingPhotos } = built.load("lib/admin/listing-state.js");
const { HOUSE_PHOTOS } = built.load("lib/admin/house-photos.generated.js");
const { LIVE_HOUSES } = built.load("lib/admin/live-houses.js");
const { SITE_HOUSE_POOL_ROWS } = built.load("lib/admin/site-house-rows.js");
const { check, failures } = checker();
const refused = async (work) => work.then(() => "", (error) => error.message);

console.log("\nthe name guests get");
check("says nothing of the CRM", publicName({ file: "p-0007-garden-pavilion-2026-12-24-bathroom-shower.jpg", alt: "x" }) === "bathroom-shower.jpg");
check("not even when the file is named another way", publicName({ file: "p-0007-odd.jpg", alt: "x" }) === "photo.jpg");
check("a photo that was on the page keeps its name", publicName({ file: "p-0007-a.jpg", alt: "x", as: "01-front.jpg" }) === "01-front.jpg");
check("no live photo carries a CRM ID", Object.values(HOUSE_PHOTOS).flat().every((one) => !/[pl]-\d{4}/i.test(publicName(one) + one.alt)));
check("every house with a page has photos", Object.keys(SITE_HOUSE_POOL_ROWS).every((slug) => HOUSE_PHOTOS[slug]?.length > 0));

console.log("\nthe list");
const list = { photos: [{ file: "a.jpg", alt: "The front" }, { file: "b.jpg", alt: "The pool" }] };
const files = ["a.jpg", "b.jpg", "c.jpg", "d.heic", "e.jpg"];
const change = (one, tags = null) => changePageList(list, one, files, tags);
check("a photo with no description is refused", "problem" in readPageList({ photos: [{ file: "a.jpg", alt: "" }] }));
check("a file outside the folder is refused", "problem" in readPageList({ photos: [{ file: "../a.jpg", alt: "The front" }] }));
check("the same photo twice is refused", "problem" in readPageList({ photos: [list.photos[0], list.photos[0]] }));
check("a photo is added last", change({ action: "add", file: "c.jpg", alt: " The  garden " }).photos[2].alt === "The garden");
check("one with no description is not added", "problem" in change({ action: "add", file: "c.jpg", alt: "" }));
check("a HEIC is not added", "problem" in change({ action: "add", file: "d.heic", alt: "The garden" }));
check("one tagged never to be used is not added", change({ action: "add", file: "e.jpg", alt: "The garden" }, { "e.jpg": { exclude: "a person" } }).problem?.includes("a person"));
check("one that is not in the folder is not added", "problem" in change({ action: "add", file: "z.jpg", alt: "The garden" }));
check("a photo is made first", change({ action: "first", file: "b.jpg" }).photos.map((one) => one.file).join() === "b.jpg,a.jpg");
check("a photo is taken off", change({ action: "remove", file: "a.jpg" }).photos.length === 1);
check("the last one is not", "problem" in changePageList({ photos: [list.photos[0]] }, { action: "remove", file: "a.jpg" }, files, null));
const clash = changePageList({ photos: [{ file: "p-0007-x-2026-12-24-pool.jpg", alt: "The pool" }] }, { action: "add", file: "p-0007-x-2026-12-27-pool.jpg", alt: "The pool again" }, ["p-0007-x-2026-12-27-pool.jpg"], null);
check("two photos never get one public name", clash.photos[1].as === "pool-2.jpg");

console.log("\nthe folder");
const picture = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#a33" } })
  .withExif({ IFD0: { ImageDescription: "secret" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "18/1 46/1 0/1" } }).jpeg().toBuffer();
for (const name of ["a.jpg", "b.jpg", "c.jpg"]) writeFileSync(join(folder, name), picture);
check("a saved photo is on no page", (await readPropertyEvidence("P-0007")).page.length === 0 && (await readPagePhotos("P-0007")).problem !== null);
writeFileSync(join(folder, "page.json"), JSON.stringify({ show: true, words: { en: {} }, ...list }));
check("the list says which are", (await readPropertyEvidence("P-0007")).page.join() === "a.jpg,b.jpg");
await changePagePhotos("P-0007", { action: "add", file: "c.jpg", alt: "The garden" }, "Paul");
check("a change is written to it", JSON.parse(readFileSync(join(folder, "page.json"), "utf8")).photos.length === 3);
check("and leaves the page's words and switch as they were", JSON.parse(readFileSync(join(folder, "page.json"), "utf8")).show === true && "words" in JSON.parse(readFileSync(join(folder, "page.json"), "utf8")));
check("a refusal writes nothing", (await refused(changePagePhotos("P-0007", { action: "add", file: "c.jpg", alt: "The garden" }, "Paul"))).includes("already"));
rmSync(join(folder, "b.jpg"));
const now = await readPagePhotos("P-0007");
check("a photo deleted from the folder leaves the page, and is named", now.photos.length === 2 && now.gone.join() === "b.jpg" && now.problem === null);

console.log("\nthe rebuild");
const live = now.photos;
check("the same photos ask for nothing", photosChanged(live, live).length === 0);
check("an added one is noticed", photosChanged(live, [...live, { file: "x.jpg", alt: "New", sha: "1" }])[0] === "photos (2 to 3)");
check("so is a new order", photosChanged(live, [...live].reverse())[0] === "photo order");
check("and a file replaced under the same name", photosChanged(live, live.map((one) => ({ ...one, sha: "0" }))).length === 1);
const same = Object.fromEntries(Object.entries(HOUSE_PHOTOS).map(([slug, photos]) => [slug, { photos, gone: [], problem: null }]));
check("pages that match ask for no build", pendingPhotos(LIVE_HOUSES, same).changes.length === 0);
const broken = pendingPhotos(LIVE_HOUSES, { ...same, gardenpavilion: { photos: [], gone: [], problem: "broken" } });
check("a list that cannot be read asks for none and is reported", broken.changes.length === 0 && broken.problems.length === 1);

console.log("\nthe file guests get");
const bare = await cleanPhoto(picture);
const pixels = (bytes) => sharp(bytes).raw().toBuffer();
check("the place and the words are gone", !(await sharp(bare).metadata()).exif && !bare.includes("secret"));
check("the picture is the same to the pixel", (await pixels(bare)).equals(await pixels(picture)));
const side = await sharp(picture).withMetadata({ orientation: 6 }).jpeg().toBuffer();
const turned = await sharp(await cleanPhoto(side)).metadata();
check("a photo on its side is turned for real", turned.width === 40 && turned.height === 60 && !turned.exif);
const png = await cleanPhoto(await sharp(picture).png().withExif({ IFD0: { ImageDescription: "secret" } }).toBuffer());
check("a PNG is cleaned too", !(await sharp(png).metadata()).exif);

rmSync(store, { recursive: true, force: true });
built.done();
console.log(failures() === 0 ? "\nall passed\n" : `\n${failures()} failed\n`);
process.exit(failures() === 0 ? 0 : 1);
