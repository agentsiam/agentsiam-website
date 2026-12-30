/**
 * Where a pool property stands on its four outputs, the agent API's refusal of one that cannot be
 * recorded, and saving its photos, over the GitHub backend with a contents API kept in memory.
 * Nothing leaves this process. Run with `npm run test:crm-property-status`.
 */
import { createHash } from "node:crypto";
import { checker, compile } from "./crm-test-compile.mjs";

const KEY = "k".repeat(40);
Object.assign(process.env, {
  CRM_GITHUB_TOKEN: "test-token", CRM_LOCAL_PATH: "", CRM_REPO: "test/store", CRM_BRANCH: "main",
  AGENT_TOKENS: JSON.stringify({ "Test Agent": KEY }),
});
const CRM = "as-salesmarketing/01-crm";
const PHOTOS = `${CRM}/property-pool-photos/P-0001`;

const files = new Map();
const commits = [];
let conflictOnce = null;
const shaOf = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
const put = (path, content) => files.set(path, Buffer.from(content));
const json = (status, body) => new Response(JSON.stringify(body), { status });

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.hostname !== "api.github.com") throw new Error(`no request may leave this test: ${url}`);
  const prefix = "/repos/test/store";
  if (url.pathname === prefix) return json(200, {});
  const path = decodeURIComponent(url.pathname.slice(`${prefix}/contents/`.length));
  const file = files.get(path);
  if ((init.method ?? "GET") === "GET") {
    if (file) return json(200, { content: file.toString("base64"), encoding: "base64", sha: shaOf(file) });
    const inside = [...files.keys()].filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"));
    if (inside.length === 0) return json(404, {});
    return json(200, inside.map((key) => ({ name: key.slice(path.length + 1), type: "file", sha: shaOf(files.get(key)) })));
  }
  const body = JSON.parse(init.body);
  if (conflictOnce) {
    conflictOnce();
    conflictOnce = null;
    return json(409, {});
  }
  if (file ? body.sha !== shaOf(file) : body.sha) return json(409, {});
  files.set(path, Buffer.from(body.content, "base64"));
  commits.push({ path, message: body.message });
  return json(200, {});
};

const built = compile(
  "crm-property-status",
  ["src/lib/admin/property-status.ts", "src/lib/admin/types.ts", "src/app/api/agent/leads/route.ts", "src/app/api/agent/photos/route.ts"],
  { images: true },
);
const { propertyStatus, recordGaps, NO_EVIDENCE } = built.load("lib/admin/property-status.js");
const types = built.load("lib/admin/types.js");
const leads = built.load("app/api/agent/leads/route.js");
const photos = built.load("app/api/agent/photos/route.js");
const { check, failures } = checker();

const owner = {
  ...types.emptyOwnerLead(), lead_id: "L-0001", name: "Owner", type: "owner", origin: "inbound", source: "Facebook",
  received_date: "2026-12-20", tier_target: "S7", assigned_to: "Paul", next_action: "Reply", next_action_date: "2026-12-28", contact_info: "0800000000",
};
const people = { leads: [owner], partners: [{ partner_id: "PT-0001", name: "Agent", contact_channel: "", contact_info: "0811111111" }], contacts: [] };
const row = (over = {}) => ({
  ...types.emptyPoolProperty(), property_id: "P-0001", name: "Test house", property_type: "villa", area: "Hang Dong",
  source: "Facebook", owner_lead_id: "L-0001", ...over,
});
const full = {
  area_key: "hang-dong", bedrooms: "3", bathrooms: "2", bed_setup: "3 king", pool: "none", max_guests: "6",
  public_point: "18.7690, 98.9924", monthly_short_let_thb: "40000", g2_terms_agreed: "yes",
  features: "aircon, wifi, kitchen, parking", landmarks: "A market | drive | 7 min | 2.4 km | 26/11/2026",
};
const nine = Array.from({ length: 9 }, (_, i) => `${i}.jpg`);
const spaces = ["bedroom", "bathroom", "living", "kitchen", "exterior", "view", "dining", "entrance", "utility"];
const tags = Object.fromEntries(nine.map((name, i) => [name, { space: spaces[i], quality: 4 }]));
const status = (over, evidence = {}, listed = false, who = people, page = null) =>
  propertyStatus(row(over), who, { ...NO_EVIDENCE, ...evidence }, listed, page);
const at = (result, output) => result.lines.find((line) => line.output === output);

console.log("\nthe four lines");
{
  const bare = status({});
  check("the text is a title and four numbered lines", /^Test house \(P-0001, owner lead L-0001\)\n1\. Owner lead: done\n2\. Offer to guests: recorded\. To offer it, missing: .+\n3\. PDF: missing: .+\n4\. Page on agentsiam\.com: missing: .+$/.test(bare.text));
  check("guests and the public point are asked for", ["most guests", "a public point near it"].every((gap) => at(bare, "pdf").missing.includes(gap)));
  check("no price is asked for the PDF", !at(bare, "pdf").missing.some((gap) => /price|terms/.test(gap)));
  const done = status(full, { photos: nine, tags });
  check("an offer with everything is ready", at(done, "property").state === "ready" && at(done, "property").says === "recorded and ready to offer");
  check("a PDF with everything is ready to open", at(done, "pdf").state === "ready" && at(done, "pdf").toCheck.length === 0);
  const noYes = at(status({ ...full, g2_terms_agreed: "" }, { photos: nine, tags }), "pdf");
  check("a PDF that opens only without its price says what the price needs", noYes.missing.length === 0 && noYes.says === "ready without price. With price, needs: Owner agreed the terms set to Yes" && noYes.priceNeeds.length === 1);
  check("a listed house's price needs no yes", at(status({ ...full, g2_terms_agreed: "" }, { photos: nine, page: nine }, true), "pdf").says === "ready to open");
  check("too few things and no landmark are missing", at(status({ ...full, features: "wifi", landmarks: "" }, { photos: nine, tags }), "pdf").missing.length === 2);
  check("no pool is an answer", !at(done, "pdf").missing.length);
  check("a pool nobody has answered does not hold the PDF", !at(status({ ...full, pool: "" }, { photos: nine, tags }), "pdf").missing.length);
  check("a listed house's page photos count for the PDF, tagged or not", at(status(full, { photos: nine, page: nine }), "pdf").says === "ready to open" && at(status(full, { photos: [...nine, "x.jpg"], page: nine }), "pdf").toCheck.length === 0);
  const page = { updating: ["most guests 6 to 8"], held: [], text: ["most guests 6 to 8"] };
  check("a live page says what it is taking and that its text needs reading", at(status(full, {}, true, people, page), "listing").toCheck.length === 2);
  check("a live page that matches is done", at(status(full, {}, true, people, { updating: [], held: [], text: [] }), "listing").says === "done");
  check("a listed house is done, and its photos count for the offer", at(status(full, {}, true), "listing").state === "done" && at(status(full, { photos: nine, page: nine }, true), "property").state === "ready");
  const unasked = { ...full, g2_terms_agreed: "" };
  check("the listing never asks for the owner's permission", at(status(unasked, { photos: nine, tags }), "listing").state === "ready");
  check("nor does a listed house, for its page or its offer", ["listing", "property"].every((line) => { const one = at(status(unasked, { photos: nine, page: nine }, true, people, { updating: [], held: [], text: [] }), line); return one.missing.length + one.toCheck.length === 0; }));
  check("unknown beds are missing, a known count is not", at(status({ ...full, bed_setup: "unknown" }), "pdf").missing.includes("beds") && !at(status({ ...full, bed_setup: "unknown; 4 beds in total" }), "pdf").missing.includes("beds"));
  check("an owner lead with no next step says so", at(status({}, {}, false, { ...people, leads: [{ ...owner, next_action: "" }] }), "owner").state === "missing");
  check("a partner's house reads as a partner", at(status({ owner_lead_id: "", partner_id: "PT-0001" }), "owner").label === "Partner" && at(status({ owner_lead_id: "", partner_id: "PT-0001" }), "owner").state === "done");
}

console.log("\nthe photos");
{
  check("a room with no photo does not hold the PDF", at(status(full, { photos: nine, tags: Object.fromEntries(nine.map((name) => [name, { space: "exterior" }])) }), "pdf").state === "ready");
  const untagged = at(status(full, { photos: nine }), "pdf");
  check("untagged photos are to check, not missing", untagged.missing.length === 0 && untagged.toCheck[0].startsWith("9 photos still to tag"));
  check("an excluded photo and a repeat do not count", at(status(full, { photos: nine, tags: { ...tags, "8.jpg": { space: "utility", exclude: "a person" }, "7.jpg": { space: "entrance", same_as: "6.jpg" }, "6.jpg": { space: "view", exclude: "a person" } } }), "pdf").missing[0] === "7 usable photos, 6 so far");
}

console.log("\nto record");
check("a full row can be recorded", recordGaps(row(), people).length === 0);
check("an owner lead nobody holds is named", recordGaps(row({ owner_lead_id: "L-0099" }), people)[0].includes("L-0099"));
check("an owner with no way to reach them is not enough", recordGaps(row(), { ...people, leads: [{ ...owner, contact_info: "" }] }).length === 1);

console.log("\nthe agent API");
const auth = { Authorization: `Bearer ${KEY}` };
const send = async (method, body) => {
  const response = await leads[method](new Request("http://localhost/api/agent/leads", { method, headers: auth, body: JSON.stringify({ kind: "property", ...body }) }));
  return { status: response.status, ...(await response.json()) };
};
const csv = (value) => `"${String(value).replace(/"/g, '""')}"`;
const table = (rows) => [Object.keys(rows[0]).join(","), ...rows.map((one) => Object.values(one).map(csv).join(","))].join("\n") + "\n";
const pool = { ...row(), max_guests: "", public_point: "" };
put(`${CRM}/leads.csv`, table([owner]));
put(`${CRM}/partners.csv`, "partner_id,name,contact_channel,contact_info\nPT-0001,Agent,,0811111111\n");
put(`${CRM}/contacts.csv`, "contact_id,name,status,email,phone,line_id,line_user_id,contact_notes\n");
put(`${CRM}/property-pool.csv`, table([pool]));
{
  const short = await send("POST", { changes: { name: "Second", area: "Mae Rim" }, dryRun: true });
  check("an incomplete property is refused with what is missing", short.status === 400 && short.missing.length === 3 && commits.length === 0);
  const fields = { name: "Second", area: "Mae Rim", property_type: "villa", source: "Facebook", owner_lead_id: "L-0001" };
  const dry = await send("POST", { changes: fields, dryRun: true });
  check("a dry run answers the status and writes nothing", dry.propertyStatus?.lines.length === 4 && commits.length === 0);
  const added = await send("POST", { changes: fields });
  check("a complete one is added, with its status", added.id === "P-0002" && added.propertyStatus.title.includes("P-0002"));
  const patched = await send("PATCH", { id: "P-0001", changes: { max_guests: 6, public_point: "18.7690, 98.9924" } });
  check("the two new fields are saved", patched.status === 200 && patched.changed.length === 2 && !patched.propertyStatus.text.includes("most guests"));
  check("a point given the wrong way round is refused", (await send("PATCH", { id: "P-0001", changes: { public_point: "98.9924, 18.7690" } })).status === 400);
  for (const [what, given, kept] of [
    ["many decimals and a full stop", "18.7131512,98.9358299.", "18.713151, 98.935830"],
    ["what a right click copies", "18.723151234567891, 98.94582991234567", "18.723151, 98.945830"],
    ["brackets", "(18.7690, 98.9924)", "18.7690, 98.9924"],
    ["a rounded point, still rounded", "18.68,98.92", "18.68, 98.92"],
    ["degrees, minutes and seconds", `18°42'47.3"N 98°56'09.0"E`, "18.713139, 98.935833"],
    ["a place's address, its pin and not the screen", "https://www.google.com/maps/place/Market/@18.7,98.9,17z/data=!3m1!4b1!4m6!3m5!8m2!3d18.7131512!4d98.9358299!16s", "18.713151, 98.935830"],
    ["a search address", "https://www.google.com/maps/search/?api=1&query=18.7331512%2C98.9558299", "18.733151, 98.955830"],
  ]) {
    const saved = await send("PATCH", { id: "P-0001", changes: { public_point: given } });
    const cell = (await (await leads.GET(new Request("http://localhost/api/agent/leads?kind=property&id=P-0001", { headers: auth }))).json());
    check(`a pasted point is read: ${what}`, saved.status === 200 && JSON.stringify(cell).includes(`"public_point":"${kept}"`));
  }
  for (const given of ["https://maps.app.goo.gl/abc123", "https://www.google.com/maps/@18.7131512,98.9358299,17z", "98.9358299,18.7131512", "near the market"]) {
    check(`and refused: ${given}`, (await send("PATCH", { id: "P-0001", changes: { public_point: given } })).status === 400);
  }
  check("taking the owner lead away is refused", (await send("PATCH", { id: "P-0001", changes: { owner_lead_id: "" } })).missing?.length === 1);
  check("swapping it for a partner is not", (await send("PATCH", { id: "P-0001", changes: { owner_lead_id: "", partner_id: "PT-0001" }, dryRun: true })).status === 200);
  const read = await (await leads.GET(new Request("http://localhost/api/agent/leads?kind=property&id=P-0001", { headers: auth }))).json();
  check("one property read answers its status", read.propertyStatus.lines.length === 4 && read.person !== null);
}

console.log("\nsaving photos");
const jpeg = (seed) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`not utf8 \xfe ${seed}`.repeat(4), "latin1")]);
const save = async (query, body, headers = auth) => {
  const response = await photos.POST(new Request(`http://localhost/api/agent/photos?property=P-0001&${query}`, { method: "POST", headers, body }));
  return { status: response.status, ...(await response.json()) };
};
{
  commits.length = 0;
  const dry = await save("room=Living%20room&dryRun=true", jpeg("a"));
  check("a dry run names it and writes nothing", /^p-0001-test-house-\d{4}-\d{2}-\d{2}-living-room\.jpg$/.test(dry.name) && commits.length === 0);
  const first = await save("room=living%20room", jpeg("a"));
  check("the bytes are saved as they came", files.get(`${PHOTOS}/${first.name}`)?.equals(jpeg("a")) && commits[0].message.includes("Test Agent"));
  const again = await save("room=bedroom", jpeg("a"));
  check("the same picture is not saved twice", again.duplicate === true && again.name === first.name && commits.length === 1);
  check("a second of one room is numbered", (await save("room=living%20room", jpeg("b"))).name.endsWith("-living-room-2.jpg"));
  conflictOnce = () => put(`${PHOTOS}/${first.name.replace("living-room", "pool")}`, jpeg("someone else"));
  check("a save that meets another keeps both", (await save("room=pool", jpeg("c"))).name.endsWith("-pool-2.jpg"));
  const reply = await save("kind=owner-reply", jpeg("d"));
  check("an owner's reply goes in its own folder", reply.path.includes("/owner-replies/") && /owner-reply-1\.jpg$/.test(reply.name));
  check("a file that is not a picture is refused", (await save("room=x", Buffer.from("<html>not a picture</html>"))).status === 400);
  check("a room cannot climb out of the folder", (await save("room=../../x&dryRun=true", jpeg("e"))).path.startsWith(`${PHOTOS}/p-0001-`));
  check("over 4 MB is refused", (await save("room=x", Buffer.alloc(4 * 1024 * 1024 + 1))).status === 413);
  check("a property that is not there is refused", (await (await photos.POST(new Request("http://localhost/x?property=P-0999", { method: "POST", headers: auth, body: jpeg("f") }))).status) === 400);
  check("no key, no save", (await save("room=x", jpeg("g"), {})).status === 401);
}

console.log("\nthe property form");
{
  const { keyFactNeeds } = built.load("lib/admin/key-facts.js");
  const { PROPERTY, cleanChanges } = built.load("lib/admin/records.js");
  const keys = PROPERTY.sections.flatMap((section) => section.keys);
  check("the price is the first thing on it", PROPERTY.sections[0].keys[0] === "monthly_short_let_thb");
  const kept = (value) => cleanChanges(PROPERTY, { features: value });
  check("features stay in the order given, once each, with commas", kept("tv,wifi, aircon, tv").changes.features === "tv, wifi, aircon");
  check("a feature not on the list is refused", /cannot include "pool"/.test(kept("wifi, pool").error ?? ""));
  check("every field is on the form once", keys.length === new Set(keys).size && PROPERTY.fields.every((field) => keys.includes(field.key)));
  const empty = keyFactNeeds({}, false);
  check("every field it calls needed is on the form", Object.keys(empty).length === 12 && Object.keys(empty).every((key) => keys.includes(key)));
  const whole = row({ ...full, monthly_short_let_thb: "", nightly_from_thb: "900" });
  check("one price is enough, and a full row needs nothing", Object.keys(keyFactNeeds(whole, false)).length === 0);
  check("a listed house needs no yes for its price", !("g2_terms_agreed" in keyFactNeeds({ ...whole, g2_terms_agreed: "" }, true)));
  check("it says how many features are there", keyFactNeeds({ ...whole, features: "wifi, tv" }, false).features.endsWith("4, 2 so far"));
}

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
