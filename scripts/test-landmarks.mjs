/**
 * Filling a pool house's blank landmarks from its public point: which houses, what is chosen, and
 * that a person's words are never replaced. The routers and the store are kept in memory and
 * nothing leaves this process. Run with `npm run test:landmarks`.
 */
import { createHash } from "node:crypto";
import { checker, compile } from "./crm-test-compile.mjs";

Object.assign(process.env, {
  CRM_GITHUB_TOKEN: "test-token", CRM_LOCAL_PATH: "", CRM_REPO: "test/store", CRM_BRANCH: "main", CRON_SECRET: "s".repeat(32),
});
const FILE = "as-salesmarketing/01-crm/property-pool.csv";
let table = "";
let commits = 0;
let onRoute = null;
let routerDown = false;
const asked = [];
const json = (status, body) => new Response(JSON.stringify(body), { status });
const sha = () => createHash("sha1").update(table).digest("hex");

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.hostname === "routing.openstreetmap.de") {
    if (routerDown) return json(503, {});
    const spots = url.pathname.split("/").pop().split(";").map((one) => one.split(",").map(Number));
    const mode = url.pathname.includes("routed-foot") ? "walk" : "drive";
    asked.push({ mode, spots: spots.length });
    onRoute?.();
    const far = spots.map(([lng, lat]) => Math.hypot((lat - spots[0][1]) * 111_320, (lng - spots[0][0]) * 105_400) * 1.3);
    return json(200, { code: "Ok", distances: [far], durations: [far.map((one) => one / (mode === "walk" ? 1.3 : 8))] });
  }
  if (url.hostname !== "api.github.com") throw new Error(`no request may leave this test: ${url}`);
  if (url.pathname === "/repos/test/store") return json(200, {});
  if (!decodeURIComponent(url.pathname).endsWith(FILE)) return json(404, { message: "Not Found" });
  if (init.method === "PUT") {
    const body = JSON.parse(init.body);
    if (body.sha !== sha()) return json(409, {});
    table = Buffer.from(body.content, "base64").toString("utf8");
    commits += 1;
    return json(200, { content: { sha: sha() }, commit: { sha: "c" } });
  }
  return json(200, { type: "file", encoding: "base64", content: Buffer.from(table).toString("base64"), sha: sha(), size: table.length });
};

const built = compile("landmarks-test", ["src/lib/admin/landmarks.ts", "src/app/api/cron/landmarks/route.ts"], { images: true });
const { measureLandmarks, measurablePoint, wantsLandmarks } = built.load("lib/admin/landmarks.js");
const { LANDMARK_PLACES } = built.load("lib/admin/landmark-places.js");
const { readLandmarks, LANDMARKS_PATTERN } = built.load("lib/admin/property-features.js");
const { GET } = built.load("app/api/cron/landmarks/route.js");
const { check, failures } = checker();

const house = (over = {}) => ({ property_id: "P-0001", name: "Test", status: "found", map_link: "", public_point: "18.8305, 99.0526", landmarks: "", ...over });

console.log("\nwhich houses");
check("a real point and no landmarks is filled", wantsLandmarks(house()) !== null);
check("typed landmarks are left alone", wantsLandmarks(house({ landmarks: "A market | drive | 1 min | 1 km | 01/01/2026" })) === null);
check("even ones that cannot be read", wantsLandmarks(house({ landmarks: "near the river" })) === null);
check("a rounded point is not measured from", typeof measurablePoint(house({ public_point: "18.68, 98.92" })) === "string");
check("nor is the house itself", typeof measurablePoint(house({ map_link: "https://maps.google.com/?q=18.83051,99.05262" })) === "string");
check("a closed house is left", wantsLandmarks(house({ status: "closed 27/12/2026: no_short_let" })) === null);

console.log("\nwhat is chosen");
const cell = await measureLandmarks([18.8305, 99.0526], "2026-12-27");
const read = readLandmarks(cell);
const kinds = read.landmarks.map((one) => LANDMARK_PLACES.find((place) => built.load("i18n/dictionaries/en.js").en[place.key] === one.name)?.kind);
check("three, one of each kind", kinds.length === 3 && new Set(kinds).size === 3);
check("the form takes it", new RegExp(`^(?:${LANDMARKS_PATTERN})$`).test(cell) && read.unread.length === 0);
check("nearest first, dated today", read.landmarks.every((one, at, all) => at === 0 || all[at - 1].km <= one.km) && cell.endsWith("27/12/2026"));
const near = readLandmarks(await measureLandmarks([18.782, 99.003], "2026-12-27")).landmarks;
check("a close one is a walk", near[0].mode === "walk" && near[0].name === "Chiang Mai Night Bazaar");
const { th } = built.load("i18n/dictionaries/th.js");
const { zh } = built.load("i18n/dictionaries/zh.js");
check("every place has a name in Thai and Chinese", LANDMARK_PLACES.every((one) => th[one.key] && zh[one.key]));
check("no place is listed twice", new Set(LANDMARK_PLACES.map((one) => one.key)).size === LANDMARK_PLACES.length);

console.log("\nthe job");
const csv = (rows) => [Object.keys(rows[0]).join(","), ...rows.map((one) => Object.values(one).map((value) => `"${value}"`).join(","))].join("\n") + "\n";
const run = async (key = process.env.CRON_SECRET) => {
  const response = await GET(new Request("http://localhost/api/cron/landmarks", { headers: { authorization: `Bearer ${key}` } }));
  return { status: response.status, ...(await response.json()) };
};
check("a stranger is refused", (await run("no")).status === 401);
table = csv([house(), house({ property_id: "P-0002", landmarks: "typed" }), house({ property_id: "P-0003", public_point: "" })]);
const first = await run();
check("only the house that needs it is filled", first.filled?.join() === "P-0001" && commits === 1 && table.includes("typed"));
asked.length = 0;
check("the next run asks nobody anything", (await run()).filled.length === 0 && asked.length === 0 && commits === 1);
table = csv([house()]);
onRoute = () => { table = csv([house({ landmarks: "typed meanwhile" })]); };
const raced = await run();
check("words typed while it measured are kept", raced.status === 200 && raced.filled.length === 0 && table.includes("typed meanwhile") && commits === 1);
onRoute = null;
table = csv([house()]);
routerDown = true;
check("a router that is down writes nothing and says so", (await run()).status === 502 && commits === 1);

built.done();
if (failures() > 0) process.exit(1);
console.log("\nall passed");
