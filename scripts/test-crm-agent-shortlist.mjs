/**
 * The agent API's shortlist route: putting a pool house on a guest lead's shortlist and recording
 * the owner's answer, over the GitHub backend with a contents API kept in memory. Nothing leaves
 * this process. Run with `npm run test:crm-agent-shortlist`.
 */
import { createHash } from "node:crypto";
import { checker, compile } from "./crm-test-compile.mjs";

const KEY = "k".repeat(40);
Object.assign(process.env, {
  CRM_GITHUB_TOKEN: "test-token", CRM_LOCAL_PATH: "", CRM_REPO: "test/store", CRM_BRANCH: "main",
  AGENT_TOKENS: JSON.stringify({ "Test Agent": KEY }),
});
const CRM = "as-salesmarketing/01-crm";
const LIST = `${CRM}/shortlists/G-0001.json`;

const files = new Map();
const commits = [];
let conflictOnce = null;
let failWriting = null;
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
    return file ? json(200, { content: file.toString("base64"), encoding: "base64", sha: shaOf(file) }) : json(404, {});
  }
  const body = JSON.parse(init.body);
  if (failWriting === path) return json(500, {});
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

const built = compile("crm-agent-shortlist", ["src/lib/admin/types.ts", "src/app/api/agent/shortlist/route.ts"], { images: true });
const types = built.load("lib/admin/types.js");
const route = built.load("app/api/agent/shortlist/route.js");
const { check, failures } = checker();

const csv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
const table = (rows) => [Object.keys(rows[0]).join(","), ...rows.map((one) => Object.values(one).map(csv).join(","))].join("\n") + "\n";
const lead = (over) => ({ lead_id: "", name: "Guest", stage: "new", next_action: "", next_action_date: "", dates_requested: "", ...over });
const house = (over) => ({ ...types.emptyPoolProperty(), area: "San Sai", source: "Facebook", owner_lead_id: "L-0001", ...over });
put(`${CRM}/renter-leads.csv`, table([lead({ lead_id: "G-0001" }), lead({ lead_id: "G-0002", stage: "lost" })]));
put(`${CRM}/leads.csv`, table([{ ...types.emptyOwnerLead(), lead_id: "L-0001", name: "Owner" }, { ...types.emptyOwnerLead(), lead_id: "L-0002", name: "Other", contact_info: "081 234 5678" }]));
put(`${CRM}/partners.csv`, "partner_id,name,contact_channel,contact_info\nPT-0001,Agent,,0811111111\n");
put(`${CRM}/contacts.csv`, "contact_id,name,status,email,phone,line_id,line_user_id,contact_notes\n");
put(`${CRM}/blocked-operators.json`, JSON.stringify({ operators: [{ operator: "Blocked Co", blocked_since: "", outlets: [{ kind: "phone", value: "0812345678" }] }] }));
put(`${CRM}/property-pool.csv`, table([
  house({ property_id: "P-0001", name: "Test house", offered_to: "G-0009" }),
  house({ property_id: "P-0002", name: "Second house" }),
  house({ property_id: "P-0003", name: "Closed house", status: "closed: owner withdrew" }),
  house({ property_id: "P-0004", name: "Blocked house", owner_lead_id: "L-0002" }),
]));

const auth = { Authorization: `Bearer ${KEY}` };
const send = async (method, body, headers = auth) => {
  const response = await route[method](new Request("http://localhost/api/agent/shortlist", { method, headers, body: JSON.stringify(body) }));
  return { status: response.status, ...(await response.json()) };
};
const list = () => JSON.parse(files.get(LIST).toString()).candidates;
const pool = () => files.get(`${CRM}/property-pool.csv`).toString();
const one = { lead_id: "G-0001", property_id: "P-0001" };
const day = types.today();

console.log("\nadding a house");
{
  check("no key, no save", (await send("POST", one, {})).status === 401);
  const dry = await send("POST", { ...one, dryRun: true });
  check("a dry run says it would add, and writes nothing", dry.wouldAdd === true && dry.house === "Test house" && commits.length === 0);
  const added = await send("POST", one);
  check("the house is added", added.added === true && list().length === 1 && list()[0].property_id === "P-0001");
  check("the offer is on the pool row, beside the earlier one", /G-0009, G-0001/.test(pool()) && commits.length === 2);
  check("the agent is named on the entry and in the commit", list()[0].added_by.startsWith("Test Agent") && commits[0].message.includes("Test Agent"));
  const again = await send("POST", one);
  check("a second add adds nothing and writes nothing", again.added === false && again.alreadyOnShortlist === true && commits.length === 2);
  check("a closed lead is refused", (await send("POST", { ...one, lead_id: "G-0002" })).status === 400);
  check("a lead that is not there is refused", (await send("POST", { ...one, lead_id: "G-0099" })).status === 404);
  check("a house that is not there is refused", (await send("POST", { ...one, property_id: "P-0099" })).status === 404);
  check("a closed house is refused", (await send("POST", { ...one, property_id: "P-0003" })).status === 400);
  check("and in a dry run", (await send("POST", { ...one, property_id: "P-0003", dryRun: true })).status === 400);
  check("a blocked operator's house is refused, dry run too", (await send("POST", { ...one, property_id: "P-0004" })).status === 422 && (await send("POST", { ...one, property_id: "P-0004", dryRun: true })).status === 422);
  check("a field it does not take is refused", (await send("POST", { ...one, status: "booked" })).status === 400);
  check("none of those wrote anything", commits.length === 2);
}

console.log("\ntwo files, one step");
{
  failWriting = `${CRM}/property-pool.csv`;
  const half = await send("POST", { ...one, property_id: "P-0002" });
  check("a pool row that cannot be written is said", half.status === 502 && /again/.test(half.error));
  failWriting = null;
  const finished = await send("POST", { ...one, property_id: "P-0002" });
  check("sending it again records the offer and adds no second entry", finished.status === 200 && list().length === 2 && pool().split("G-0001").length === 3);
}

console.log("\nthe owner's answer");
{
  commits.length = 0;
  const dry = await send("PATCH", { ...one, asked_on: day, dryRun: true });
  check("a dry run shows before and after", dry.before.status === "to contact" && dry.after.status === "contacted" && commits.length === 0);
  await send("PATCH", { ...one, asked_on: day });
  check("asked is recorded, and it is no longer to contact", list()[0].asked_on === day && list()[0].status === "contacted");
  conflictOnce = () => {
    const held = JSON.parse(files.get(LIST).toString());
    held.candidates[1].notes = "someone else";
    put(LIST, `${JSON.stringify(held, null, 2)}\n`);
  };
  await send("PATCH", { ...one, available: "no", told_on: day });
  check("not available is recorded with its day", list()[0].available === "no" && list()[0].availability_confirmed_on === day);
  check("another save in the same second is kept", list()[1].notes === "someone else");
  check("the same answer again writes nothing", (await send("PATCH", { ...one, available: "no", told_on: day })).status === 400);
  const rent = await send("PATCH", { ...one, available: "yes", told_on: day, total_price_thb: 36000 });
  check("the rent is recorded", rent.status === 200 && list()[0].total_price_thb === 36000);
  const before = commits.length;
  for (const [name, body] of [
    ["an answer with no day", { available: "no" }],
    ["a day after today", { asked_on: "2999-01-01" }],
    ["a day that is not one", { asked_on: "26/12/2026" }],
    ["a word that is not an answer", { available: "maybe", told_on: day }],
    ["a rent of nothing", { total_price_thb: 0 }],
    ["a rent in words", { total_price_thb: "36000" }],
    ["a status", { status: "booked" }],
    ["nothing at all", {}],
  ]) check(`${name} is refused`, (await send("PATCH", { ...one, ...body })).status === 400);
  check("a house not on the shortlist is refused", (await send("PATCH", { ...one, property_id: "P-0003", asked_on: day })).status === 400);
  const held = JSON.parse(files.get(LIST).toString());
  held.candidates[0].status = "sent to guest";
  put(LIST, JSON.stringify(held));
  check("a house already sent to the guest is left to a person", (await send("PATCH", { ...one, available: "no", told_on: day })).status === 400);
  check("none of those wrote anything", commits.length === before);
}

console.log("\nreading");
{
  const read = async (id) => route.GET(new Request(`http://localhost/api/agent/shortlist?lead=${id}`, { headers: auth }));
  check("the shortlist is answered", (await (await read("G-0001")).json()).shortlist.candidates.length === 2);
  check("a path is not a lead", (await read("../leads")).status === 400);
}

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
