/**
 * What a property's PDF says, which photos it takes and the link it is opened by. Nothing is
 * printed and nothing leaves this process. Run with `npm run test:property-pdf`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

process.env.ADMIN_COOKIE_SECRET = "a test secret";
const built = compile("property-pdf", [
  "src/lib/pdf/sheet.ts", "src/lib/pdf/sheet-html.ts", "src/lib/pdf/sheet-photos.ts", "src/lib/pdf/link.ts",
  "src/lib/admin/property-features.ts", "src/lib/admin/types.ts",
]);
const { sheetOf, bedWords, priceGaps, sheetFileName } = built.load("lib/pdf/sheet.js");
const { sheetHtml, justify, planPages } = built.load("lib/pdf/sheet-html.js");
const { choosePhotos, captionOf } = built.load("lib/pdf/sheet-photos.js");
const { FEATURE_TILES, LAYOUTS } = built.load("lib/pdf/sheet-parts.js");
const { pdfFactGaps } = built.load("lib/admin/key-facts.js");
const { pdfPath, rowOfToken } = built.load("lib/pdf/link.js");
const { PROPERTY_FEATURES } = built.load("lib/admin/property-features.js");
const { emptyPoolProperty } = built.load("lib/admin/types.js");
const { check, failures } = checker();

const row = (over = {}) => ({
  ...emptyPoolProperty(), property_id: "P-0001", name: "Secret Name", property_type: "house", area_key: "hang-dong",
  max_guests: "15", bedrooms: "7", bathrooms: "7", bed_setup: "7 beds (kinds not stated)", pool: "",
  features: "full-kitchen, parking, tv, garden", landmarks: "Kad Farang | drive | 7 min | 4.9 km | 24/12/2026; Temple | walk | 5 min | 400 m | 24/12/2026",
  monthly_short_let_thb: "85000", fee_paid_by: "renter", fee_pct_renter: "15", ...over,
});
const options = { ratePct: 15, priced: true };
const say = (over, words = {}, opts = options) => sheetOf(row(over), words, opts);

console.log("\nthe facts and the price");
{
  const { sheet, problems } = say();
  check("the price is the page's, all in", sheet.price.amount === "THB 97,750" && sheet.price.per === "for a full month");
  check("a missing guest limit is counted from the beds", say({ max_guests: "", bed_setup: "2 beds" }).sheet.facts[0][1] === "4" && !pdfFactGaps(row({ max_guests: "" })).some((gap) => gap.key === "max_guests"));
  check("a changed price changes the PDF", say({ monthly_short_let_thb: "90000" }).sheet.price.amount === "THB 103,500");
  check("the PDF without a price has none", say({}, {}, { ...options, priced: false }).sheet.price === null);
  const gaps = (over, listed = false, rate = 15) => priceGaps(row(over), rate, listed).map((gap) => gap.key).join();
  check("a price needs the owner's yes, or a page", gaps({}) === "g2_terms_agreed" && gaps({ g2_terms_agreed: "yes" }) === "" && gaps({}, true) === "");
  check("a missing price is named", gaps({ monthly_short_let_thb: "" }, true) === "monthly_short_let_thb");
  const unread = priceGaps(row({ monthly_short_let_thb: "about 9000", g2_terms_agreed: "yes" }), 15, false);
  check("a price that cannot be read says why", unread.length === 1 && /bare number/.test(unread[0].problem));
  check("a nightly price says from", say({ monthly_short_let_thb: "", nightly_from_thb: "1000" }).sheet.price.amount === "From THB 1,150");
  check("an unknown pool is left off", sheet.facts.length === 4 && say({ pool: "private" }).sheet.facts[4][1] === "Private");
  check("a home with no wording gets a plain title", problems.length === 0 && sheet.title === "7-bedroom house, Hang Dong");
  check("a studio reads as one", say({ bedrooms: "studio", property_type: "condo", area_key: "" }).sheet.title === "Studio apartment, Chiang Mai");
  check("the name on the row is never used", !JSON.stringify(sheet).includes("Secret"));
  check("a number in the wording follows the row", say({ bedrooms: "8" }, { title: "{bedrooms}-bedroom estate for {guests}" }).sheet.title === "8-bedroom estate for 15");
  check("wording cannot hold a price, an address or a platform", ["THB 5,000", "12/3 Moo 4", "see airbnb"].every((title) => say({}, { title }).problems.length === 1));
  check("a feature taken off the row goes, a new one joins", say({ features: "tv, gym, wifi, bbq" }, { amenities: ["parking", "bbq"] }).sheet.tiles.map((one) => one[1]).join() === "Barbecue,TV,Gym,Wifi");
  check("beds are counted by kind", bedWords("bedroom 1: 1 king, 1 sofa bed; bedroom 2: 1 king (6 ft)") === "2 king, 1 sofa bed");
  check("every feature the CRM accepts has a tile", Object.keys(PROPERTY_FEATURES).sort().join() === Object.keys(FEATURE_TILES).sort().join());
}

console.log("\nthe photos");
const photo = (shape, caption = "") => ({ uri: `data:${caption || shape}`, width: shape === "L" ? 1400 : 900, height: 1000, caption });
{
  const crm = (names, tags = null, page = []) => ({ photos: names, page, tags });
  const names = (count, prefix = "a") => Array.from({ length: count }, (_, index) => `${prefix}${index}.jpg`);
  const load = async (source) => ({ ...photo("L"), uri: `crm:${source.name}` });
  const words = { hero: names(3).map((name) => `x/P-0001/${name}`), gallery: names(9).slice(3).map((name) => `x/P-0001/${name}`) };
  const kept = await choosePhotos(words, crm(names(9)), load);
  check("the chosen photos are kept in order", kept.hero[0].uri === "crm:a0.jpg" && kept.gallery.length === 6);
  const flat = (one) => [...one.hero, ...one.full.flat(), ...one.gallery].map((each) => each.uri);
  const more = await choosePhotos(words, crm(names(19), Object.fromEntries(names(19).map((name, index) => [name, { space: "living", room: name, ...(index === 12 ? { same_as: "a0.jpg" } : {}), ...(index === 13 ? { exclude: "a person" } : {}) }]))), load);
  check("every other usable photo follows the chosen ones, once", more.hero[0].uri === "crm:a0.jpg" && flat(more).length === 17 && new Set(flat(more)).size === 17);
  check("a repeat and an excluded photo stay out", !flat(more).includes("crm:a12.jpg") && !flat(more).includes("crm:a13.jpg"));
  const cropped = await choosePhotos({ ...words, hero: ["a0-landscape.jpg", "a1.jpg", "a2.jpg"] }, crm(["a0-landscape.jpg", ...names(10)], Object.fromEntries(names(10).map((name) => [name, { space: "living", room: name }]))), load);
  check("a photo and its reframed copy are not both shown", flat(cropped).includes("crm:a0-landscape.jpg") && !flat(cropped).includes("crm:a0.jpg") && flat(cropped).length === 10);
  const again = await choosePhotos(words, crm(names(12, "b")), load);
  check("a choice naming a deleted photo is made again", again.hero.every((one) => one.uri.startsWith("crm:b")));
  const tags = Object.fromEntries(names(9).map((name, index) => [name, { space: index === 5 ? "private-pool" : "utility", room: name, quality: 4 }]));
  check("the most telling tagged photo leads", (await choosePhotos({}, crm(names(9), tags), load)).hero[0].uri === "crm:a5.jpg");
  const excluded = await choosePhotos({}, crm(names(9), { ...tags, "a5.jpg": { space: "view", exclude: "a person" } }), load);
  check("an excluded photo is never used", !JSON.stringify(excluded).includes("a5.jpg"));
  const listed = await choosePhotos({}, crm([...names(9), ...names(8, "s")], null, names(8, "s")), load);
  check("the page's photos are used, in its order, and untagged ones are not", flat(listed).length === 8 && listed.hero[0].uri === "crm:s0.jpg" && !flat(listed).some((uri) => uri.startsWith("crm:a")));
  const both = await choosePhotos({}, crm(names(12), { ...tags, "a8.jpg": { space: "view", exclude: "a person" } }, ["a0.jpg", "a8.jpg", "a9.jpg"]), load);
  check("tagged photos and the page's others are shown together, once", flat(both).length === 9 && flat(both).includes("crm:a9.jpg") && !flat(both).includes("crm:a8.jpg"));
  check("untagged photos still make a PDF", (await choosePhotos({}, crm(names(7)), load)).gallery.length === 4);
  check("too few photos are none", (await choosePhotos({}, crm(names(4)), load)) === null);
  check("a caption takes the room's name", captionOf({ space: "bedroom", room: "bedroom 2" }) === "Bedroom 2" && captionOf({ space: "living", room: "living room: grey sofa" }) === "Living room");
}

console.log("\nthe page");
{
  const shapes = (l, p) => [...Array(l).fill("L"), ...Array(p).fill("P")].map((shape, index) => photo(shape, `${shape}${index}`));
  const html = (l, p, full = []) => sheetHtml(say().sheet, { hero: shapes(3, 0), gallery: shapes(l, p), full }, [], "24/12/2026");
  const images = (text) => text.match(/<img /g).length;
  check("every layout shows every photo", Object.keys(LAYOUTS).every((key) => images(html(...key.split(",").map(Number))) === 3 + key.split(",").map(Number).reduce((a, b) => a + b)));
  check("a full page is added when chosen", images(html(4, 2, [shapes(8, 4), shapes(4, 4)])) === 29 && html(4, 2, [shapes(8, 4), shapes(4, 4)]).includes("4 / 4"));
  check("a full page can be laid out", justify(8, 4, 987).flat().length >= 8);
  const placed = (l, p) => { const plan = planPages(l, p); return plan ? [...plan.full, plan.last].flat().reduce((a, b) => a + b) : 0; };
  const short = [];
  for (let l = 0; l <= 30; l += 1) for (let p = 0; p <= 30; p += 1) if (l + p >= 4 && placed(l, p) < l + p) short.push(`${l},${p}`);
  check(`every mix of four photos or more is shown whole ${short.join(" ")}`, short.length === 0);
  check("two photos are too few", planPages(1, 1) === null);
  const said = (runBy) => sheetHtml(say({ run_by: runBy }).sheet, { hero: shapes(3, 0), gallery: shapes(4, 2), full: [] }, [], "");
  check("it says who looks after the house, and that AgentSiam is paid", said("agentsiam").includes("Run by AgentSiam") && !said("agentsiam").includes("owner") && ["owner", "agent", ""].every((one) => said(one).includes("Looked after by its owner") && said(one).includes("pay AgentSiam")) && !said("owner").includes("ntroduce"));
  check("the day is printed, and wording is escaped", html(4, 2).includes("As of 24/12/2026") && !sheetHtml(say({}, { title: "<b>" }).sheet, { hero: shapes(3, 0), gallery: shapes(4, 2), full: [] }, [], "").includes("<h1 style=\"\"><b>"));
}

console.log("\nthe link");
{
  const path = pdfPath(row(), { priced: true });
  const other = pdfPath(row(), { priced: false });
  const token = path.split("/")[2];
  check("no CRM ID or name is in it", !/P-0001|secret/i.test(path) && path.endsWith("/agentsiam-7-bedroom-house-hang-dong.pdf"));
  check("it opens its own property and stays the same when facts change", rowOfToken(token, [row({ property_id: "P-0002" }), row({ bedrooms: "9" })])?.row.bedrooms === "9");
  check("each link opens its own version", rowOfToken(token, [row()]).priced === true && rowOfToken(other.split("/")[2], [row()]).priced === false);
  check("the one without a price does not tell of the other", other.split("/")[2] !== token && other.split("/")[3] === path.split("/")[3] && !/price/.test(other));
  check("a guessed one opens nothing", rowOfToken("0".repeat(24), [row()]) === null && rowOfToken("P-0001", [row()]) === null);
  check("the file name is plain", sheetFileName(row({ bedrooms: "studio", area_key: "" })) === "agentsiam-studio-house-chiang-mai.pdf");
}

built.done();
console.log(failures() ? `\n${failures()} failed` : "\nall passed");
process.exit(failures() ? 1 : 0);
