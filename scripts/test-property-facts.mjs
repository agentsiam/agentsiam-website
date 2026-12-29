/**
 * What a pool row may put on a public page, and when the site rebuilds itself for it.
 * Nothing leaves this process. Run with `npm run test:property-facts`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const HOOK = "https://hook.test/build";
Object.assign(process.env, {
  CRM_GITHUB_TOKEN: "test-token", CRM_LOCAL_PATH: "", CRM_REPO: "test/store", CRM_BRANCH: "main",
  CRON_SECRET: "s", KV_REST_API_URL: "https://kv.test", KV_REST_API_TOKEN: "t", LISTING_DEPLOY_HOOK_URL: HOOK,
});
const files = {};
const kv = new Map();
let builds = 0;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  if (url === HOOK) { builds += 1; return new Response("{}", { status: 201 }); }
  if (url.startsWith("https://kv.test")) {
    const [verb, key, value] = JSON.parse(init.body);
    if (verb === "SET") kv.set(key, value);
    return Response.json({ result: verb === "GET" ? (kv.get(key) ?? null) : "OK" });
  }
  const path = decodeURIComponent(new URL(url).pathname.replace("/repos/test/store/contents/", ""));
  if (new URL(url).pathname === "/repos/test/store") return Response.json({});
  const POOL_PHOTOS = "as-salesmarketing/01-crm/property-pool-photos";
  if (path === "as-salesmarketing/01-crm") return Response.json([{ name: "property-pool-photos", path: POOL_PHOTOS, type: "dir", sha: "tree" }]);
  if (path === "/repos/test/store/git/trees/tree") {
    return Response.json({ tree: Object.keys(files).filter((key) => key.startsWith(`${POOL_PHOTOS}/`)).map((key) => ({ path: key.slice(POOL_PHOTOS.length + 1) })), truncated: false });
  }
  const inside = Object.keys(files).filter((key) => key.startsWith(`${path}/`));
  if (inside.length > 0) return Response.json(inside.map((key) => ({ name: key.slice(path.length + 1), type: "file", sha: "x" })));
  if (!url.startsWith("https://api.github.com") || files[path] === undefined) return new Response("{}", { status: 404 });
  return Response.json({ content: Buffer.from(files[path]).toString("base64"), encoding: "base64", sha: "x" });
};

const built = compile("property-facts-test", [
  "src/lib/admin/public-facts.ts", "src/lib/admin/listing-state.ts", "src/lib/admin/live-houses.ts", "src/lib/admin/site-house-rows.ts", "src/lib/admin/records.ts",
  "src/app/api/cron/listing-facts/route.ts", "src/lib/property.ts",
], { images: true });
const { guestLimit } = built.load("lib/admin/guest-limit.js");
const { publicFacts, readBeds, textToCheck, factsChanged } = built.load("lib/admin/public-facts.js");
const { readLandmarks } = built.load("lib/admin/property-features.js");
const { LANDMARKS_PATTERN } = built.load("lib/admin/property-features.js");
const { SITE_HOUSE_POOL_ROWS } = built.load("lib/admin/site-house-rows.js");
const { listingState } = built.load("lib/admin/listing-state.js");
const { PROPERTIES } = built.load("lib/property.js");
const { LISTED_HOUSES } = built.load("lib/listed-houses.generated.js");
const { LIVE_HOUSES } = built.load("lib/admin/live-houses.js");
const PROPERTY_FACTS = Object.fromEntries(LISTED_HOUSES.map((one) => [one.slug, one.facts]));
const { GET } = built.load("app/api/cron/listing-facts/route.js");
const { check, failures } = checker();

const row = (over = {}) => ({
  property_id: "P-0015", name: "SECRET name", owner_property_name: "SECRET", notes: "SECRET", owner_lead_id: "L-0001",
  map_link: "https://www.google.com/maps/place/18.700000,98.900000", property_type: "townhouse", area_key: "chang-khlan",
  bedrooms: "3", bathrooms: "2.5", bed_setup: "bedroom 1: 1 sofa bed, 1 king; bedroom 2: 1 queen (new); bedroom 3: 1 queen",
  pool: "shared", max_guests: "6", min_nights: "30", public_point: "18.769, 98.992", features: "full-kitchen, wifi, gym",
  landmarks: "Wua Lai Walking Street | drive | 7 min | 2.4 km | 26/11/2026; A school | walk | 3 min | 250 m | 26/11/2026",
  monthly_short_let_thb: "16000", nightly_from_thb: "", fee_paid_by: "renter", fee_pct_renter: "", check_in: "14:00", check_out: "", size_sqm: "45", ...over,
});
const facts = (over, pct = 15) => publicFacts(row(over), pct);

console.log("\nwhat a row puts on a page");
{
  const read = facts();
  check("no private cell passes", !/SECRET|P-0015|L-0001|google|18\.7000/.test(JSON.stringify(read.facts)));
  check("beds are counted across rooms, in one order", JSON.stringify(read.facts.beds) === '[{"count":1,"kind":"king"},{"count":2,"kind":"queen"},{"count":1,"kind":"sofa"}]');
  check("king or queen is one kind", JSON.stringify(readBeds("4 king or queen").beds) === '[{"count":4,"kind":"kingOrQueen"}]');
  check("unknown beds are none", readBeds("unknown; good mattresses").beds.length === 0);
  check("a floor mattress is not a bed", readBeds("1 queen bed, plus 1 floor mattress").beds.length === 1);
  check("the plain kind of a feature is not shown as the better one", JSON.stringify(read.facts.features) === '["pool","kitchen"]');
  check("a landmark with no translation stays off and is said", read.facts.nearby.length === 1 && read.notShown.some((one) => one.includes("A school")));
  const near = facts({ landmarks: "Central Airport Plaza | walk | 18 min | 1.33 km | 11/12/2026" });
  check("a walk to a named place is shown as a walk", JSON.stringify(near.facts.nearby) === '[{"labelKey":"nearCentralAirportPlaza","mode":"walk","minutes":18,"km":1.33}]' && near.notShown.length === 0);
  check("the renter's fee is inside the price", read.facts.monthlyPrice === 18400 && read.facts.fromPrice === 620);
  check("a row's own fee wins", facts({ monthly_short_let_thb: "20000", fee_pct_renter: "10" }).facts.monthlyPrice === 22000);
  check("an owner-paid house shows the owner's price", facts({ fee_paid_by: "owner", monthly_short_let_thb: "", nightly_from_thb: "14000" }).facts.fromPrice === 14000);
  check("no price is shown while the fee is unknown", facts({}, null).facts.fromPrice === null && facts({}, null).problems.length === 1);
  check("a blank stays blank", facts({ bathrooms: "" }).facts.bathrooms === null);
  const sleeps = (over) => facts({ max_guests: "", ...over }).facts?.maxGuests ?? guestLimit(row({ max_guests: "", ...over })).guests;
  check("no guest limit is two to a bed, and a sofa bed counts for nobody", sleeps({}) === 6 && sleeps({ max_guests: "unknown" }) === 6);
  check("a single sleeps one, a bunk two", sleeps({ bed_setup: "1 king, 1 queen, 4 single, 2 bunk, plus 4 floor mattresses" }) === 12);
  check("beds with no kind are two each", sleeps({ bed_setup: "2 beds (kinds not stated)" }) === 4);
  check("no beds either is two to a bedroom", sleeps({ bed_setup: "unknown", bedrooms: "2" }) === 4 && sleeps({ bed_setup: "", bedrooms: "studio" }) === 2);
  check("a number given always wins", facts({ max_guests: "9" }).facts.maxGuests === 9);
  check("nothing on the row stays unknown", guestLimit({}).guests === null);
  check("words where a number belongs are refused, not guessed", facts({ max_guests: "about 6" }).problems.length === 1 && facts({ max_guests: "about 6" }).facts.maxGuests === null);
  check("a point on the house itself is never published", facts({ public_point: "18.7003, 98.9003" }).facts === null);
}

console.log("\na page that is live");
{
  const live = facts().facts;
  check("a change is said in words", factsChanged(live, facts({ max_guests: "8" }).facts).join() === "most guests 6 to 8");
  check("a price change does not ask for the text to be read", textToCheck(live, facts({ monthly_short_let_thb: "17000" }).facts).length === 0);
}

console.log("\nthe form and the committed facts");
{
  const whole = new RegExp(`^(?:${LANDMARKS_PATTERN})$`);
  check("the form takes what the reader reads", whole.test(row().landmarks) && readLandmarks(row().landmarks).unread.length === 0);
  check("and refuses a landmark with no date", !whole.test("Wua Lai | drive | 7 min | 2.4 km"));
  const enquiry = PROPERTIES.filter((one) => !one.beds24).map((one) => one.slug).sort().join();
  check("every house without Beds24 has a CRM row and facts", enquiry === Object.keys(SITE_HOUSE_POOL_ROWS).sort().join() && enquiry === Object.keys(PROPERTY_FACTS).sort().join());
  check("no CRM ID is in the public file", !/[PL]-\d{4}/.test(JSON.stringify(LISTED_HOUSES)));
}

console.log("\nthe rebuild");
{
  const POOL = "as-salesmarketing/01-crm/property-pool.csv";
  const live = PROPERTY_FACTS.changkhlantownhouse;
  const same = {
    property_id: "P-0015", name: "Chang Khlan Townhouse", g2_terms_agreed: "yes", property_type: "townhouse", area_key: live.areaSlug, bedrooms: String(live.bedrooms), bathrooms: String(live.bathrooms),
    bed_setup: "1 king, 2 queen, 1 sofa bed", pool: "shared", public_point: `${live.lat}, ${live.lng}`, max_guests: String(live.maxGuests),
    features: "full-kitchen, washer, tv, parking", check_in: live.checkIn, check_out: live.checkOut,
    landmarks: "Wua Lai Walking Street | drive | 3 min | 1.6 km | 28/12/2026; Central Chiangmai Airport | drive | 4 min | 2.7 km | 28/12/2026; Tha Phae Gate and the Old City | drive | 6 min | 3.6 km | 28/12/2026",
  };
  const write = (one) => { files[POOL] = `${Object.keys(one).join(",")}\n${Object.values(one).map((cell) => `"${cell}"`).join(",")}\n`; };
  const run = async (auth = "Bearer s") => { const answer = await GET(new Request("http://localhost/", { headers: { authorization: auth } })); return { status: answer.status, ...(await answer.json()) }; };
  const BOOK = "as-context/00-company/price-book.md";
  const PHOTOS = "as-salesmarketing/01-crm/property-pool-photos/P-0015";
  const { house, page, since } = LIVE_HOUSES.find((one) => one.row === "P-0015");
  const file = { show: true, address: house.slug, since, checked: { name: house.title, point: `${live.lat}, ${live.lng}` }, ...page };
  const save = (one) => { files[`${PHOTOS}/page.json`] = JSON.stringify(one); };
  save(file);
  write(same);
  check("an unreadable fee changes nothing", (await run()).status === 503 && builds === 0);
  files[BOOK] = "  renter_introduction:\n    status: agreed\n    rate_pct: 15\n    cap: one month's rent\n";
  check("without the secret it answers nothing", (await run("Bearer no")).status === 401);
  const quiet = await run();
  check("no change, no build", quiet.ok && quiet.changes.length === 0 && builds === 0, JSON.stringify(quiet));
  check("and the status has nothing to say", Object.values(listingState(same, 15, null, file)).every((one) => one.length === 0));
  write({ ...same, max_guests: "8" });
  const first = await run();
  check("a changed fact asks for one build", first.rebuilding && builds === 1, JSON.stringify(first));
  await run();
  check("the same change does not ask again", builds === 1);
  write({ ...same, max_guests: "9" });
  await run();
  check("a different change does", builds === 2);
  files[`${PHOTOS}/new.jpg`] = "x";
  const unlisted = await run();
  check("a photo that is only saved asks for no build", builds === 2 && !JSON.stringify(unlisted.changes).includes("photos"));
  save({ ...file, photos: [{ file: "new.jpg", alt: "The front" }] });
  const shown = await run();
  check("a photo put on the page does", builds === 3 && shown.changes.some((one) => one.includes("photos (")), JSON.stringify(shown));
  const asked = JSON.parse(kv.get("admin:listing-facts:asked"));
  kv.set("admin:listing-facts:asked", JSON.stringify({ ...asked, at: 0, times: 3 }));
  await run();
  check("after three tries it stops", builds === 3);
  save({ ...file, words: { ...file.words, en: { ...file.words.en, tagline: "A new line" } } });
  const reworded = await run();
  check("new words ask for one", builds === 4 && reworded.changes.some((one) => one.includes("the page's words")), JSON.stringify(reworded.changes));
  files[`${PHOTOS}/page.json`] = "{ broken";
  const broken = await run();
  check("a file that is not JSON changes nothing on the page", !broken.changes.some((one) => /words|taken down/.test(one)), JSON.stringify(broken.changes));
  save({ ...file, show: false });
  const down = await run();
  check("switching the page off asks for one", down.changes.some((one) => one === "P-0015 changkhlantownhouse: the page is taken down"), JSON.stringify(down.changes));
  delete process.env.LISTING_DEPLOY_HOOK_URL;
  check("without the rebuild link it says so", (await run()).status === 503);
}

built.done();
console.log(failures() ? `\n${failures()} failed` : "\nall passed");
process.exit(failures() ? 1 : 0);
