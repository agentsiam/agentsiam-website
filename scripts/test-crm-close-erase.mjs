/*
 * Closing a pool house and erasing a lead's personal data, over the GitHub backend and Upstash,
 * both answered in memory here. Nothing leaves this process.
 *
 *   npm run test:crm-close-erase
 */
import { checker, compile } from "./crm-test-compile.mjs";

process.env.CRM_GITHUB_TOKEN = "test-token";
process.env.CRM_LOCAL_PATH = "";
process.env.CRM_REPO = "test/store";
process.env.CRM_BRANCH = "main";
process.env.KV_REST_API_URL = "https://redis.test";
process.env.KV_REST_API_TOKEN = "test";
process.env.LEAD_MATCH_KEY = "test-key";
process.env.ADMIN_COOKIE_SECRET = "test-secret";
process.env.DRAFT_APPROVERS = "Paul,Nils";

const CRM = "as-salesmarketing/01-crm";
const files = new Map();
const commits = [];
const hashes = new Map();
const lists = new Map();
let shas = 0;
let failWrite = "";
const put = (path, text) => files.set(`${CRM}/${path}`, { text, sha: `sha${(shas += 1)}` });
const text = (path) => files.get(`${CRM}/${path}`)?.text;
const json = (status, body) => new Response(JSON.stringify(body), { status });

function redisAnswer([command, key, ...rest]) {
  const hash = hashes.get(key) ?? new Map();
  if (command === "HGETALL") return [...hash].flat();
  if (command === "HGET") return hash.get(rest[0]) ?? null;
  if (command === "HDEL") return rest.filter((field) => hash.delete(field)).length;
  if (command === "LRANGE") return lists.get(key) ?? [];
  if (command === "DEL") return lists.delete(key) ? 1 : 0;
  throw new Error(`the test store does not answer ${command}`);
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.hostname === "redis.test") return json(200, { result: redisAnswer(JSON.parse(init.body)) });
  if (url.hostname !== "api.github.com") throw new Error(`no request may leave this test: ${url}`);
  const prefix = "/repos/test/store";
  if (url.pathname === prefix) return json(200, { full_name: "test/store" });
  const path = decodeURI(url.pathname.slice(`${prefix}/contents/`.length));
  const file = files.get(path);
  const method = init.method ?? "GET";
  if (method === "GET") {
    if (file) return json(200, { content: Buffer.from(file.text).toString("base64"), encoding: "base64", sha: file.sha });
    const inside = [...files.keys()].filter((key) => key.startsWith(`${path}/`));
    return inside.length ? json(200, inside.map((key) => ({ name: key.slice(path.length + 1), type: "file" }))) : json(404, {});
  }
  const body = JSON.parse(init.body);
  if (failWrite && path.endsWith(failWrite)) return json(500, { message: "down" });
  if (file && body.sha !== file.sha) return json(409, { message: "stale" });
  commits.push(body.message);
  if (method === "DELETE") files.delete(path);
  else files.set(path, { text: Buffer.from(body.content, "base64").toString("utf8"), sha: `sha${(shas += 1)}` });
  return json(200, { content: { sha: files.get(path)?.sha } });
};

const { load, done } = compile("crm-close-erase", ["src/lib/admin/erase.ts", "src/lib/admin/pool-state.ts", "src/lib/drafts.ts"], { strict: true });
const pool = load("lib/admin/pool-state.js");
const { eraseLead } = load("lib/admin/erase.js");
const { contactKeys } = load("lib/lead-match.js");
const { eraserRefusal } = load("lib/drafts.js");
const { check, failures } = checker();

/* Closing a house. */
const closed = (status) => pool.isClosedHouse({ status });
check("what closing writes reads as closed", pool.CLOSE_REASONS.every((one) => closed(pool.closedStatus(one.code, "x", "2026-12-26"))));
check("it holds the day, the code and the note on one line", pool.closedStatus("other", " a\nb ", "2026-12-26") === "closed 26/12/2026: other, a b");
check("the old word still closes a house", closed("eliminated: no owner contact (Nils, 11/12/2026)"));
check(
  "nothing else does",
  ["", "not available", "Discarded by Nils 24/12/2026: price", "closed in low season", "available", pool.reopenedStatus("2026-12-26")].every((one) => !closed(one)),
);
check("a reason that needs a detail asks for it", pool.closeProblem("now_managed", " ") !== null && pool.closeProblem("now_managed", "275645") === null);
check("the rest do not, and a reason is always needed", pool.closeProblem("no_short_let", "") === null && pool.closeProblem("", "x") !== null);
check("a person reads the reason in words", pool.closedWords("closed 26/12/2026: duplicate, P-0003").includes("Duplicate of another pool house, P-0003"));
check("a closed house is refused for a guest lead, an open one is not",
  pool.offerRefusal({ property_id: "P-0001", name: "A", status: "closed 26/12/2026: other, x" }) !== null &&
  pool.offerRefusal({ property_id: "P-0001", name: "A", status: "not available" }) === null);

/* Erasing a lead. */
const U = `U${"1".padStart(32, "0")}`;
const OWNERS = "lead_id,name,stage,lost_reason,contact_info,email,line_id,line_user_id,contact_id,notes,history,next_action,next_action_date,area,received_date,utm_source,new_column\n";
const RENTERS = "lead_id,name,email,line_id,line_user_id,received_date,nights,requirements,stage,lost_reason,next_action,history\n";
const CONTACTS = "contact_id,name,roles,status,email,phone,line_id,line_user_id,contact_notes,created_on,notes\n";

function reset() {
  files.clear();
  hashes.clear();
  lists.clear();
  commits.length = 0;
  failWrite = "";
  put("leads.csv", `${OWNERS}L-0001,Malee Jaidee,engaged,,,,,,CT-0001,private note,2026-12-01: called Malee,Call Malee,2026-12-30,12 Soi Home,2026-11-01,line,secret\nL-0002,Other Owner,won,,,,,,CT-0002,,,,,,,,\nL-0003,Shared Owner,contacted,,,,,,CT-0003,,,,,,,,\n`);
  put("renter-leads.csv", `${RENTERS}G-0001,Anna Berg,anna@example.com,annab,${U},2026-12-01,30,"two, with a dog",engaged,,Send options,2026-12-02: wrote\nG-0002,Booked Guest,,,,2026-12-01,3,,booked,,,\nG-0003,Someone,,,,2026-12-01,3,"friend of Anna Berg",new,,,\nG-0004,Hannaberg,,,,2026-12-01,3,joannab,new,,,\n`);
  put("contacts.csv", `${CONTACTS}CT-0001,Malee Jaidee,owner,active,malee@example.com,081 234 5678,,,,2026-12-07,\nCT-0002,Other Owner,owner,active,,,,,,2026-12-07,\nCT-0003,Shared Owner,owner;partner,active,,,,,,2026-12-07,\n`);
  put("partners.csv", "partner_id,name,contact_info,line_user_id,contact_id\nPT-0001,Shared Owner,,,CT-0003\n");
  put("property-pool.csv", `property_id,name,status,notes\nP-0001,Villa,available,owner's number is +66 81-234-5678\nP-0002,Villa two,available,nothing\n`);
  put("inquiries/G-0001.json", JSON.stringify({ contact_keys: contactKeys({ email: "", phone: "", whatsapp: "+66 89 999 9999", line: "" }) }));
  put("shortlists/G-0001.json", "{}");
  put("activity/G-0001.json", "{}");
  put("owner-inquiries/L-0001.json", "{}");
  const conversation = (more) => JSON.stringify({ lastTs: Math.floor(Date.now() / 1000), lastBody: "hi", ...more });
  hashes.set("line:conversations", new Map([[U, conversation({ userId: U })], ["Uother", conversation({ userId: "Uother" })]]));
  hashes.set("wa:conversations", new Map([
    ["66899999999", conversation({ waId: "66899999999", userId: "US.1" })],
    ["66812345678", conversation({ waId: "66812345678" })],
    ["66800000000", conversation({ waId: "66800000000" })],
  ]));
  hashes.set("wa:bsuid", new Map([["US.1", "66899999999"], ["US.2", "x"]]));
  hashes.set("wa:status", new Map([["m1", "read"], ["m2", "read"]]));
  lists.set("wa:msg:66899999999", [JSON.stringify({ id: "m1" })]);
  lists.set(`line:msg:${U}`, [JSON.stringify({ id: "l1" })]);
  hashes.set("draft:all", new Map([
    ["d1", JSON.stringify({ id: "d1", channel: "line", to: U, status: "pending", text: "x", author: "Agent", createdTs: Math.floor(Date.now() / 1000) })],
    ["d2", JSON.stringify({ id: "d2", channel: "line", to: "Uother", status: "pending", text: "x", author: "Agent", createdTs: Math.floor(Date.now() / 1000) })],
  ]));
  hashes.set("enquiry:decided", new Map());
  hashes.set("enquiry:answered", new Map());
}
const refusedWith = async (promise) => promise.then(() => "", (error) => error.message);
const rowOf = (file, id) => text(file).split("\n").find((line) => line.startsWith(id));

reset();
const guest = await eraseLead("renter", "G-0001", "Paul");
check("a guest's row keeps only what does not say who they were", /^G-0001,Erased,,,,2026-12-01,30,(?:"")?,lost,other,,.*Personal data erased \(Paul\)$/.test(rowOf("renter-leads.csv", "G-0001")), rowOf("renter-leads.csv", "G-0001"));
check("no other row is touched", rowOf("renter-leads.csv", "G-0004") === "G-0004,Hannaberg,,,,2026-12-01,3,joannab,new,,,");
check("their files are deleted", !text("inquiries/G-0001.json") && !text("shortlists/G-0001.json") && !text("activity/G-0001.json"));
check("their LINE and WhatsApp conversations go, found by account and by fingerprint", hashes.get("line:conversations").size === 1 && !hashes.get("wa:conversations").has("66899999999") && hashes.get("wa:conversations").size === 2);
check("with the messages, statuses, pointer and drafts, and nobody else's", lists.size === 0 && [...hashes.get("wa:status").keys()].join() === "m2" && [...hashes.get("wa:bsuid").keys()].join() === "US.2" && [...hashes.get("draft:all").keys()].join() === "d2",
  JSON.stringify([[...lists.keys()], [...hashes.get("wa:status").keys()], [...hashes.get("wa:bsuid").keys()], [...hashes.get("draft:all").keys()]]));
check("the records that still name them are listed, and no near miss", guest.mentioned.join() === "G-0003", guest.mentioned.join());
check("no commit message names them", commits.length === 4 && commits.every((one) => !/anna|berg/i.test(one)), commits.join("\n"));
check("a second erase is refused", (await refusedWith(eraseLead("renter", "G-0001", "Paul"))).includes("already erased"));

reset();
const owner = await eraseLead("owner", "L-0001", "Paul");
check("an owner's row, and a column nobody listed, are emptied", !/Malee|private|Soi|secret|2026-12-30/.test(rowOf("leads.csv", "L-0001")) && rowOf("leads.csv", "L-0001").includes("2026-11-01"), rowOf("leads.csv", "L-0001"));
check("their Contact is emptied and archived", /^CT-0001,Erased,owner,archived,,,,,,2026-12-07,$/.test(rowOf("contacts.csv", "CT-0001")), rowOf("contacts.csv", "CT-0001"));
check("their WhatsApp conversation is found by the Contact's number", !hashes.get("wa:conversations").has("66812345678") && hashes.get("wa:conversations").size === 2);
check("a house whose notes hold their number is listed", owner.mentioned.join() === "P-0001", owner.mentioned.join());

reset();
const before = JSON.stringify([...files]);
check("a won owner is refused", (await refusedWith(eraseLead("owner", "L-0002", "Paul"))).includes("signed with us"));
check("a booked guest is refused", (await refusedWith(eraseLead("renter", "G-0002", "Paul"))).includes("booked"));
check("an unknown lead is refused", (await refusedWith(eraseLead("renter", "G-0999", "Paul"))).includes("not in the CRM"));
check("and nothing was written", JSON.stringify([...files]) === before && commits.length === 0);

const shared = await eraseLead("owner", "L-0003", "Paul");
check("a Contact a partner still uses is kept, and said", rowOf("contacts.csv", "CT-0003").includes("Shared Owner") && shared.byHand[0].includes("PT-0001"));

reset();
hashes.get("enquiry:decided").set("whatsapp:66800000000", "x");
hashes.set("enquiry:decided", new Map([[load("lib/admin/enquiry-match.js").chatKey("whatsapp", "66899999999"), JSON.stringify({ what: "lead", recordId: "G-0003", by: "Paul", ts: 1, name: "x" })]]));
await eraseLead("renter", "G-0001", "Paul");
check("a conversation joined to another record is left to that record", hashes.get("wa:conversations").has("66899999999"));

reset();
failWrite = "renter-leads.csv";
check("a store that fails part way is said", (await refusedWith(eraseLead("renter", "G-0001", "Paul"))) !== "" && rowOf("renter-leads.csv", "G-0001").includes("Anna"));
failWrite = "";
await eraseLead("renter", "G-0001", "Paul");
check("and running it again finishes it", rowOf("renter-leads.csv", "G-0001").includes("Erased"));

check("only the named people may erase", eraserRefusal("Paul") === null && eraserRefusal("Someone") !== null);

done();
if (failures()) process.exit(1);
console.log("close and erase: all checks pass");
