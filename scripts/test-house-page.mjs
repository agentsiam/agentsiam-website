/**
 * A house's page.json: what a page takes from it, what one bad value costs, and what the admin
 * will and will not save or show. Nothing leaves this process. Run with `npm run test:house-page`.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { checker, compile, repo } from "./crm-test-compile.mjs";

const built = compile("house-page", ["src/lib/admin/house-page.ts", "src/lib/admin/live-houses.ts", "src/lib/admin/types.ts"], { images: true });
const { nextHouse, nextHouses, pageStamp, readPageDetails, RESERVED_ADDRESSES, savePage, switchNeeds, switchOff, switchOn } = built.load("lib/admin/house-page.js");
const { LIVE_HOUSES } = built.load("lib/admin/live-houses.js");
const { emptyPoolProperty } = built.load("lib/admin/types.js");
const { check, failures } = checker();

const row = (over = {}) => ({
  ...emptyPoolProperty(), property_id: "P-0900", name: "Test House", property_type: "house", area_key: "hang-dong", bedrooms: "2",
  public_point: "18.70, 98.92", g2_terms_agreed: "yes", ...over,
});
const inEach = (make) => Object.fromEntries(["en", "th", "zh"].map((one) => [one, make(one)]));
const least = (one) => ({ tagline: `line ${one}`, description: [`about ${one}`], title: `title ${one}`, summary: `summary ${one}` });
const file = (over = {}) => ({ show: true, address: "testhouse", since: "2026-12-27", checked: { name: "Test House", point: "18.70, 98.92" }, words: inEach(least), ...over });
const shown = (theRow, theFile, live = null) => nextHouse(theRow, theFile, 15, live);

console.log("\nblank and filled");
const bare = shown(row(), file());
check("the least a page needs is enough", bare.site?.house.slug === "testhouse" && bare.held.length === 0, JSON.stringify(bare));
check("and what is blank is left out, not guessed", bare.site.page.rules.length === 0 && bare.site.house.rating === undefined && bare.site.house.mapRadius === undefined);
const full = shown(row({ max_guests: "4", min_nights: "30" }), file({
  map_radius: 900, card: "a house", rating: { value: 4.75, count: 12, source: "Airbnb", read_on: "2026-12-01" }, rules: ["no-pets"], answers: { pets: "ask" },
  words: inEach((one) => ({ ...least(one), answers: { parking: `cars ${one}` }, limits: ["far"], facts: [{ label: "Land", value: "1" }], price_note: "power" })),
}));
check("everything filled is taken", full.held.length === 0 && full.site.house.rating.count === 12 && full.site.page.words.th.answers.parking === "cars th", JSON.stringify(full.held));

console.log("\none bad value");
const live = full.site;
for (const [says, over] of Object.entries({
  "a rating out of five": { rating: { value: 48, source: "Airbnb", read_on: "2026-12-01" } },
  "a map circle in words": { map_radius: "big" },
  "a rule the site does not know": { rules: ["no-pets", "no-dragons"] },
  "an answer the site does not know": { answers: { pets: "maybe" } },
  "a limit in one language only": { words: { ...file().words, en: { ...least("en"), limits: ["far"] } } },
})) {
  const next = shown(row(), file(over));
  check(`${says} is left off, named, and the page stays`, next.site !== null && next.held.length === 1, JSON.stringify(next.held));
}
for (const [says, theRow, theFile] of [
  ["a file that is not JSON", row(), "page.json is not valid JSON"],
  ["a file that is gone", row(), null],
  ["a file from before the switch", row(), { photos: [] }],
  ["a missing Thai tagline", row(), file({ words: { ...file().words, th: { ...least("th"), tagline: "" } } })],
  ["words that are not text", row(), file({ words: 7 })],
  ["a row that is gone", undefined, file()],
  ["bedrooms in words", row({ bedrooms: "two" }), file()],
  ["a map point in words", row({ public_point: "near the temple" }), file()],
]) {
  const next = shown(theRow, theFile, live);
  check(`${says} leaves a live page as it was`, next.site === live && next.held.length > 0, JSON.stringify(next.held));
  check("  and a house with no page yet stays off", shown(theRow, theFile).site === null);
}
const many = nextHouses([row(), row({ property_id: "P-0901", bedrooms: "x" })], { "P-0900": file(), "P-0901": file({ address: "other" }) }, 15, []);
check("one bad house never costs another its page", many.houses.length === 1);

console.log("\nwhat may be public");
check("a moved map point waits for a person", (() => { const next = shown(row({ public_point: "18.75, 98.95" }), file()); return next.site.house.facts.lat === 18.7 && next.held.length === 1; })());
check("a changed name waits too", (() => { const next = shown(row({ name: "Somchai's house, 12 Moo 4" }), file()); return next.site.house.title === "Test House" && next.held.length === 1; })());
check("a point on the house itself is never published", shown(row({ map_link: "https://www.google.com/maps/place/18.7001,98.9201", public_point: "18.75, 98.95" }), file()).site === null);
check("no page goes up without the owner's yes, however the file was written", shown(row({ g2_terms_agreed: "" }), file()).site === null);
check("a public address never changes by itself", shown(row(), file({ address: "newname" }), live).site.house.slug === "testhouse");
check("off is off, whatever else the file says", shown(row(), { show: false }, live).site === null);
const twice = nextHouses([row(), row({ property_id: "P-0901" })], { "P-0900": file(), "P-0901": file() }, 15, []);
check("two houses never share an address", twice.houses.length === 1 && twice.held["P-0901"].length === 1);
check("a fact that changed since the words were read is named", shown(row({ bedrooms: "3" }), file({ checked: { ...file().checked, facts: { bedrooms: 2, type: "house", areaSlug: "hang-dong", bathrooms: null, maxGuests: null, minStay: null, features: [], beds: [], privatePool: false, sizeSqm: null } } })).text.join() === "bedrooms 2 to 3");

console.log("\nthe admin");
const input = { address: "testhouse", card: "", rules: [], answers: {}, map_radius: null, rating: null, words: inEach((one) => ({ ...least(one), answers: {}, limits: [], facts: [], price_note: "" })) };
const draft = { photos: [{ file: "a.jpg", alt: "The front" }] };
const save = (current, over = {}, more = {}) => savePage(current, { ...input, ...over }, { row: row(), checked: true, seen: pageStamp(current), ...more });
const saved = save(draft);
check("a save keeps the photos and shows nothing", saved.photos.length === 1 && saved.show !== true && saved.checked.name === "Test House");
check("a half-written page can be saved while it is off", !("problem" in save(draft, { words: inEach(() => ({})) })));
check("but not once it is public", "problem" in save({ ...saved, show: true }, { words: inEach(() => ({})) }));
check("a detail a page would drop is refused, not dropped", save(draft, { map_radius: 5 }).problem?.includes("map circle"));
check("an address of another page is refused", save(draft, { address: "contact" }).problem?.includes("another page"));
check("the address is fixed once it has been public", "problem" in save({ ...saved, since: "2026-12-27" }, { address: "other" }));
check("two people do not overwrite each other", "problem" in save(draft, {}, { seen: pageStamp(saved) }));
check("saving words on a live page from before the switch does not take it down", save(draft).show === undefined);
const facts = { row: row(), ratePct: 15, closed: false, photos: 1, ownerReplies: 1, taken: [] };
const who = { ownerYes: true, who: "Paul", today: "2026-12-28" };
const on = switchOn(saved, facts, who);
check("a complete house can be shown", on.show === true && on.since === "2026-12-28" && on.agreement_checked.by === "Paul" && nextHouse(row(), on, 15, null).site !== null);
for (const [says, over] of Object.entries({
  "the owner's terms": { row: row({ g2_terms_agreed: "no" }) }, "the owner's screenshot": { ownerReplies: 0 }, "a photo": { photos: 0 },
  "being open": { closed: true }, "an address of its own": { taken: ["testhouse"] }, "readable facts": { row: row({ bedrooms: "" }) },
})) check(`it cannot without ${says}`, "problem" in switchOn(saved, { ...facts, ...over }, who) && switchNeeds(saved, { ...facts, ...over }).length > 0);
check("nor without a person's look at the screenshot", "problem" in switchOn(saved, facts, { ...who, ownerYes: false }));
check("nor with nothing written", switchNeeds(null, facts).length > 5);
check("switched off and on again it keeps its place", switchOn(switchOff(on), facts, { ...who, today: "2027-01-05" }).since === "2026-12-28");

console.log("\nthe site");
const folders = (path) => readdirSync(join(repo, path), { withFileTypes: true }).filter((one) => one.isDirectory() && /^[a-z]/.test(one.name)).map((one) => one.name);
const pages = [...folders("src/app"), ...folders("src/app/[locale]")].filter((one) => one !== "cosmoshouse");
check("no house can take the address of a page", pages.every((one) => RESERVED_ADDRESSES.includes(one)), pages.filter((one) => !RESERVED_ADDRESSES.includes(one)).join());
check("every live address could be given today", LIVE_HOUSES.every((one) => readPageDetails({ address: one.house.slug }).missing.every((line) => !line.includes("address"))));

built.done();
console.log(failures() === 0 ? "\nall passed\n" : `\n${failures()} failed\n`);
process.exit(failures() === 0 ? 0 : 1);
