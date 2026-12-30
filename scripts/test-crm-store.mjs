/*
 * The store functions phase 1 of the CRM migration adds (contacts, opportunities, deals,
 * activity logs), run over the GitHub backend with `fetch` answered by a small contents API
 * kept in memory here. It holds the sha rule the real one does, so a write made against a
 * file someone else changed first is answered 409, and a check can land that other write in
 * the middle of a save to see the retry keep both.
 *
 *   npm run test:crm-store
 *
 * Nothing leaves this process: the host is never reached, and the only files written are the
 * compiled modules in a temporary folder that is removed at the end.
 */

import { checker, compile } from "./crm-test-compile.mjs";

process.env.CRM_GITHUB_TOKEN = "test-token";
process.env.CRM_LOCAL_PATH = "";
process.env.CRM_REPO = "test/store";
process.env.CRM_BRANCH = "main";

const CRM = "as-salesmarketing/01-crm";

/* -------------------------------------------------------------------------- *
 * The contents API, in memory.
 * -------------------------------------------------------------------------- */

/** path -> { text, sha } */
const files = new Map();
/** Every commit made, as { path, message }. */
const commits = [];
/** Run once, just before the next PUT to this path is judged: how a check lands someone
 * else's write in the middle of a save. */
const beforePut = new Map();
let shaCount = 0;
const nextSha = () => `sha${(shaCount += 1)}`;

function put(path, text) {
  files.set(path, { text, sha: nextSha() });
}

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.hostname !== "api.github.com") throw new Error(`no request may leave this test: ${url}`);
  const prefix = "/repos/test/store";
  if (url.pathname === prefix) return json(200, { full_name: "test/store" });
  const contents = `${prefix}/contents/`;
  if (!url.pathname.startsWith(contents)) return json(404, { message: "Not Found" });
  const path = decodeURI(url.pathname.slice(contents.length));
  const method = init.method ?? "GET";

  if (method === "GET") {
    const file = files.get(path);
    if (file) return json(200, { content: Buffer.from(file.text).toString("base64"), encoding: "base64", sha: file.sha });
    const inFolder = [...files.keys()].filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"));
    if (inFolder.length > 0) return json(200, inFolder.map((key) => ({ name: key.slice(path.length + 1), type: "file" })));
    return json(404, { message: "Not Found" });
  }

  if (method === "PUT") {
    const hook = beforePut.get(path);
    if (hook) {
      beforePut.delete(path);
      hook();
    }
    const body = JSON.parse(init.body);
    const current = files.get(path);
    if ((current && body.sha !== current.sha) || (!current && body.sha)) {
      return json(409, { message: `${path} does not match ${body.sha}` });
    }
    put(path, Buffer.from(body.content, "base64").toString("utf8"));
    commits.push({ path, message: body.message });
    return json(200, { content: { sha: files.get(path).sha } });
  }
  return json(405, { message: "Method not allowed" });
};

/* -------------------------------------------------------------------------- *
 * The files phase 1 adds, as the consulting repository will hold them.
 * -------------------------------------------------------------------------- */

const CONTACT_HEADER =
  "contact_id,name,roles,status,merged_into,partner_id,assigned_to,email,phone,line_id,line_user_id,contact_notes,language,first_lead_id,created_on,notes\n";
const OPPORTUNITY_HEADER =
  "opportunity_id,contact_id,lead_id,properties,services,stage,est_monthly_revenue_thb,proposal_file,assigned_to,next_action,next_action_date,opened_on,closed_on,lost_reason,deal_id,notes\n";
const DEAL_TEMPLATE = `---
deal_id:
name:
kind:                       # management | renter-let
status: active              # active | paused | ended
contact_id:
opportunity_id:
registration_id:
renter_lead_id:
properties:
services:
fee_pct:
onboarding_fee_thb:
notice_period_days:
owner_blocked_nights_cap:
contract_signed_date:       # YYYY-MM-DD
contract_start_date:
contract_renewal_date:
let_start:
let_end:
monthly_rent_thb:
fee_paid_by:
assigned_to:
next_action:
next_action_date:
created_on:
---

# <Name>

## Terms agreed
`;

function reset() {
  files.clear();
  commits.length = 0;
  beforePut.clear();
  put(`${CRM}/contacts.csv`, CONTACT_HEADER);
  put(`${CRM}/opportunities.csv`, OPPORTUNITY_HEADER);
}

/* -------------------------------------------------------------------------- *
 * The checks.
 * -------------------------------------------------------------------------- */

const built = compile("crm-store", [
  "src/lib/admin/store.ts",
  "src/lib/admin/readiness.ts",
  "src/lib/admin/reach.ts",
  "src/lib/admin/lead-order.ts",
  "src/lib/admin/work-order.ts",
  "src/lib/admin/property-person.ts",
  "src/lib/admin/blocked.ts",
]);
const store = built.load("lib/admin/store.js");
const person = built.load("lib/admin/property-person.js");
const blockedCheck = built.load("lib/admin/blocked.js");
const readiness = built.load("lib/admin/readiness.js");
const leadOrder = built.load("lib/admin/lead-order.js");
const queue = built.load("lib/admin/work-order.js");
const types = built.load("lib/admin/types.js");
const { check, failures } = checker();
const today = types.today();

/** The error a promise rejects with, or null. */
const rejection = async (promise) => {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
};
const rowsOf = (path) => {
  const [header, ...lines] = files.get(path).text.trimEnd().split("\n");
  const columns = header.split(",");
  return lines.map((line) => Object.fromEntries(line.split(",").map((cell, index) => [columns[index], cell])));
};

console.log("contacts");
reset();
const first = await store.addContact({ name: "K. Somchai", roles: "owner", phone: "081 234 5678" }, "Admin");
check("the first contact is CT-0001", first === "CT-0001", first);
const [row] = rowsOf(`${CRM}/contacts.csv`);
check("it starts active", row.status === "active");
check("created_on is today", row.created_on === today, row.created_on);
check("one commit, naming the ID and who", commits.length === 1 && /Contact CT-0001.*by Admin/.test(commits[0].message), commits[0]?.message);

const duplicate = await rejection(store.addContact({ name: "Somchai", roles: "owner", phone: "+66 81 234 5678" }, "Admin"));
check("the same phone written another way is refused", duplicate instanceof store.RefusedError, String(duplicate));
check(
  "as a duplicate, naming the match for the save-anyway answer",
  duplicate instanceof store.DuplicateContactError && duplicate.matches.join() === "CT-0001",
  JSON.stringify(duplicate?.matches),
);
check("the refusal names the contact", String(duplicate?.message).includes("CT-0001"));
check("and nothing was written", commits.length === 1 && rowsOf(`${CRM}/contacts.csv`).length === 1);

const shared = await store.addContact({ name: "Malee", roles: "owner", phone: "081 234 5678" }, "Admin", { notADuplicate: true });
check("saying it is not a duplicate adds it", shared === "CT-0002", shared);

await store.updateContact("CT-0002", { status: "archived" }, "Admin", { notADuplicate: true });
const afterArchive = await store.addContact({ name: "Other", roles: "owner", email: "o@example.com" }, "Admin");
check("a contact with fresh handles is added after it", afterArchive === "CT-0003", afterArchive);
const handleClash = await rejection(store.updateContact("CT-0003", { phone: "0812345678" }, "Admin"));
check("a save that adds a handle another active contact holds is refused", handleClash instanceof store.RefusedError, String(handleClash));
const noteOnly = await store.updateContact("CT-0001", { notes: "prefers LINE" }, "Admin");
check("a save that touches no handle is not held to the check", noteOnly === true);
const reactivate = await rejection(store.updateContact("CT-0002", { status: "active" }, "Admin"));
check("making an archived contact active again is held to the check", reactivate instanceof store.RefusedError, String(reactivate));

const stale = await rejection(store.updateContact("CT-0001", { notes: "x" }, "Admin", { expect: { notes: "something else" } }));
check("a save made against an older row is refused as stale", stale instanceof store.StaleError, String(stale));
check("an ID that is not a contact ID is refused", (await rejection(store.updateContact("L-0001", { notes: "x" }, "Admin"))) instanceof store.StoreError);

console.log("\na write that lands in the middle of an add");
reset();
beforePut.set(`${CRM}/contacts.csv`, () =>
  put(`${CRM}/contacts.csv`, `${CONTACT_HEADER}CT-0001,Theirs,owner,active,,,,,,,,,,,${today},\n`),
);
const retried = await store.addContact({ name: "Mine", roles: "owner" }, "Admin");
const both = rowsOf(`${CRM}/contacts.csv`);
check("the retry gives the ID after theirs", retried === "CT-0002", retried);
check("and both rows are in the file", both.length === 2 && both[0].name === "Theirs" && both[1].name === "Mine");
reset();
beforePut.set(`${CRM}/contacts.csv`, () =>
  put(`${CRM}/contacts.csv`, `${CONTACT_HEADER}CT-0001,Theirs,owner,active,,,,,081 234 5678,,,,,,${today},\n`),
);
const raced = await rejection(store.addContact({ name: "Mine", roles: "owner", phone: "+66812345678" }, "Admin"));
check("the duplicate check is run again against their row on the retry", raced instanceof store.RefusedError, String(raced));

console.log("\nopportunities");
reset();
const opportunity = await store.addOpportunity({ contact_id: "CT-0001", properties: "P-0001", services: "S1", assigned_to: "Paul" }, "Admin");
const [opened] = rowsOf(`${CRM}/opportunities.csv`);
check("the first opportunity is O-0001", opportunity === "O-0001", opportunity);
check("it opens at qualified, today", opened.stage === "qualified" && opened.opened_on === today, JSON.stringify(opened));
check("starting at won is refused", (await rejection(store.addOpportunity({ contact_id: "CT-0001", stage: "won" }, "Admin"))) instanceof store.RefusedError);
check("starting at lost without a reason is refused", (await rejection(store.addOpportunity({ contact_id: "CT-0001", stage: "lost" }, "Admin"))) instanceof store.RefusedError);
check("qualified straight to won is refused", (await rejection(store.updateOpportunity("O-0001", { stage: "won", deal_id: "D-0001" }, "Admin"))) instanceof store.RefusedError);
check("proposal without its file is refused", (await rejection(store.updateOpportunity("O-0001", { stage: "proposal" }, "Admin"))) instanceof store.RefusedError);
check(
  "proposal with its file and estimate is saved",
  (await store.updateOpportunity("O-0001", { stage: "proposal", proposal_file: "p.html", est_monthly_revenue_thb: "30000" }, "Admin")) === true,
);
check("won without its deal is refused", (await rejection(store.updateOpportunity("O-0001", { stage: "won" }, "Admin"))) instanceof store.RefusedError);
check("won with its deal is saved", (await store.updateOpportunity("O-0001", { stage: "won", deal_id: "D-0001" }, "Admin")) === true);
check("won is final", (await rejection(store.updateOpportunity("O-0001", { stage: "lost", lost_reason: "x" }, "Admin"))) instanceof store.RefusedError);
check("a note on a won opportunity still saves", (await store.updateOpportunity("O-0001", { notes: "signed" }, "Admin")) === true);

reset();
await store.addOpportunity({ contact_id: "CT-0001", properties: "P-0001", services: "S1", assigned_to: "Paul" }, "Admin");
beforePut.set(`${CRM}/opportunities.csv`, () => {
  const text = files.get(`${CRM}/opportunities.csv`).text.replace(",qualified,", ",lost,").replace(/,\n$/, "lost_reason_placeholder,\n");
  put(`${CRM}/opportunities.csv`, text);
});
const movedFrom = await rejection(store.updateOpportunity("O-0001", { stage: "proposal", proposal_file: "p.html", est_monthly_revenue_thb: "1" }, "Admin"));
check("a move is judged from the stage someone else just set: lost to proposal is refused", movedFrom instanceof store.RefusedError, String(movedFrom));

console.log("\ndeals");
reset();
check(
  "a deal cannot start without the template",
  (await rejection(store.addDeal({ name: "x", kind: "management", opportunity_id: "O-0001" }, "Admin"))) instanceof store.StoreError,
);
put(`${CRM}/deals/_template.md`, DEAL_TEMPLATE);
put(`${CRM}/deals/README.md`, "# Deals\n");
check("a management deal without its opportunity is refused", (await rejection(store.addDeal({ name: "x", kind: "management" }, "Admin"))) instanceof store.RefusedError);
const deal = await store.addDeal({ name: "K. Somchai villa", kind: "management", status: "active", contact_id: "CT-0001", opportunity_id: "O-0001", assigned_to: "Paul" }, "Admin");
const dealPath = `${CRM}/deals/D-0001-k-somchai-villa.md`;
check("the first deal is D-0001, in a file named from it", deal === "D-0001" && files.has(dealPath), [...files.keys()].join(" "));
const dealText = files.get(dealPath)?.text ?? "";
check("its frontmatter carries the ID, kind and today", /^deal_id: D-0001$/m.test(dealText) && /^kind: management/m.test(dealText) && new RegExp(`^created_on: ${today}$`, "m").test(dealText));
check("a guidance comment on a key not written is kept", /^contract_signed_date:\s+# YYYY-MM-DD$/m.test(dealText));
check("the heading takes the name", dealText.includes("# K. Somchai villa\n"));
const listed = await store.readDeals();
check("readDeals lists it and not the README or template", listed.length === 1 && listed[0].values.opportunity_id === "O-0001");
check("updateDeal changes one key", (await store.updateDeal("D-0001", { next_action: "renewal review" }, null, "Admin")) === true);
const changedLines = dealText.split("\n").filter((line, index) => line !== files.get(dealPath).text.split("\n")[index]);
check("and only that line", changedLines.length === 1 && changedLines[0].startsWith("next_action:"), changedLines.join(" | "));
check("a change that breaks the kind's needs is refused", (await rejection(store.updateDeal("D-0001", { opportunity_id: "" }, null, "Admin"))) instanceof store.RefusedError);
check("a stale save is refused", (await rejection(store.updateDeal("D-0001", { notes: "x" }, null, "Admin", { expect: { next_action: "older" } }))) instanceof store.StaleError);
const second = await store.addDeal({ name: "Let", kind: "renter-let", renter_lead_id: "G-0001", let_start: "2027-01-01", monthly_rent_thb: "25000" }, "Admin");
check("the next deal is D-0002", second === "D-0002", second);

console.log("\nactivity logs");
reset();
const entry = (text, extra = {}) => ({ on: today, type: "note", channel: "", who: "Admin", text, source: "admin", ...extra });
await store.appendActivityEntry("L-0001", entry("first"));
const logPath = `${CRM}/activity/L-0001.json`;
check("the first entry creates the record's log", files.has(logPath));
await store.appendActivityEntry("L-0001", entry("second", { type: "call", channel: "phone" }));
const log = await store.readActivityLog("L-0001");
check("entries are kept in order", log.entries.map((each) => each.text).join() === "first,second", JSON.stringify(log));
check("the log names its record", log.record_id === "L-0001");
check("a record with no log reads as empty", (await store.readActivityLog("CT-0009")).entries.length === 0);
check("an unknown type is refused", (await rejection(store.appendActivityEntry("L-0001", entry("x", { type: "email" })))) instanceof store.RefusedError);
check("an unknown source is refused", (await rejection(store.appendActivityEntry("L-0001", entry("x", { source: "zapier" })))) instanceof store.RefusedError);
check("an entry needs its text", (await rejection(store.appendActivityEntry("L-0001", entry("  ")))) instanceof store.RefusedError);
check("a date that is not ISO is refused", (await rejection(store.appendActivityEntry("L-0001", entry("x", { on: "05/12/2026" })))) instanceof store.RefusedError);
check("a path is not a record ID", (await rejection(store.appendActivityEntry("../../secrets", entry("x")))) instanceof store.StoreError);
beforePut.set(logPath, () => {
  const current = JSON.parse(files.get(logPath).text);
  current.entries.push(entry("theirs"));
  put(logPath, `${JSON.stringify(current, null, 2)}\n`);
});
await store.appendActivityEntry("L-0001", entry("mine"));
const merged = (await store.readActivityLog("L-0001")).entries.map((each) => each.text).join();
check("an entry someone else added in the middle is kept, and this one follows it", merged === "first,second,theirs,mine", merged);

console.log("\ncontacts of leads and pool rows");
reset();
check("a store with no contacts.csv reads no contacts", (await store.readContactsIfAny()).length === 0);
const people = [
  { contact_id: "CT-0001", name: "A", email: "a@example.com", phone: "", line_id: "", line_user_id: "", contact_notes: "" },
  { contact_id: "CT-0002", name: "B", email: "", phone: "", line_id: "", line_user_id: "", contact_notes: "" },
];
check("a lead finds its contact", store.contactOfLead({ contact_id: "CT-0002" }, people)?.name === "B");
check("a lead with no contact_id has none", store.contactOfLead({ contact_id: "" }, people) === null);
check("a contact_id not in the file is none, not a crash", store.contactOfLead({ contact_id: "CT-0009" }, people) === null);
const ownerLeads = [{ lead_id: "L-0001", contact_id: "CT-0001" }];
check(
  "a pool row goes through its owner lead's contact first",
  store.contactOfProperty({ owner_lead_id: "L-0001", owner_contact_id: "CT-0002" }, ownerLeads, people)?.contact_id === "CT-0001",
);
check(
  "and falls back to its own owner_contact_id",
  store.contactOfProperty({ owner_lead_id: "", owner_contact_id: "CT-0002" }, ownerLeads, people)?.contact_id === "CT-0002",
);
const ownerLead = { lead_id: "L-0001", stage: "contacted", contact_info: "", email: "", line_id: "", line_user_id: "", next_action: "x", next_action_date: "2026-12-10" };
const gapsWithout = readiness.ownerGaps(ownerLead, 0, null).missing.join("; ");
const gapsWith = readiness.ownerGaps(ownerLead, 0, people[0]).missing.join("; ");
check("a lead with no handle and no contact is unreachable", /reach/i.test(gapsWithout), gapsWithout);
check("the same lead with a contact that holds an email is reachable", !/reach/i.test(gapsWith), gapsWith);
check("a contact with nothing on it leaves the lead unreachable", /reach/i.test(readiness.ownerGaps(ownerLead, 0, people[1]).missing.join("; ")));

const emailGuest = { lead_id: "G-0001", stage: "contacted", name: "x", contact_channel: "email hi@", main_channel: "Email (hi@agentsiam.com)", owner: "Paul", next_action: "x", next_action_date: "2026-12-10", email: "", line_id: "", line_user_id: "" };
const guestMissing = (change) => readiness.renterGaps({ ...emailGuest, ...change }).missing.join("; ");
check("a guest on email with no address is short of it", /email address/.test(guestMissing({})), guestMissing({}));
check("and is not once it is saved", !/email address/.test(guestMissing({ email: "a@example.com" })));
check("no main channel: how the guest wrote in decides", /email address/.test(guestMissing({ main_channel: "" })));
check("a guest on LINE needs a LINE ID or LINE account", /LINE ID/.test(guestMissing({ main_channel: "LINE (AgentSiam Admin)" })) && !/LINE ID/.test(guestMissing({ main_channel: "LINE (AgentSiam Admin)", line_user_id: "U1" })));
check("a guest on phone needs the number", /phone number/.test(guestMissing({ main_channel: "phone" })) && !/phone number/.test(guestMissing({ main_channel: "phone", phone: "0812345678" })));
check("a guest on WhatsApp is never short of a number", !/ID|address|number/.test(guestMissing({ main_channel: "WhatsApp Official" })));

console.log("\nreach: one answer for everyone, on every channel");
const { reachOf, reachLine } = built.load("lib/admin/reach.js");
const said = (row, options) => reachLine(reachOf(row, options));
const says = (name, row, options, wanted) => check(name, said(row, options) === wanted, said(row, options));
says("email: the address", { main_channel: "Email (hi@agentsiam.com)", email: "a@example.com" }, {}, "Email (hi@agentsiam.com): a@example.com.");
says("email with none saved says so", { main_channel: "Email (hi@agentsiam.com)" }, {}, "Email (hi@agentsiam.com): No email address saved.");
says("LINE: the ID, then the phone in the free text", { main_channel: "LINE (Paul)", line_id: "somchai", contact_info: "Phone 081-234-5678 (K'Nok)" }, {}, "LINE (Paul): LINE ID somchai. Also: Phone 081-234-5678.");
says("LINE with a number only", { main_channel: "LINE (AgentSiam Admin)", contact_info: "+66 81 234 5678 (081-234-5678)" }, {}, "LINE (AgentSiam Admin): LINE by phone +66 81 234 5678.");
says("Messenger: the link", { main_channel: "Facebook Messenger", contact_info: "Facebook: https://www.facebook.com/groups/1234567890/user/100001234567890" }, {}, "Facebook Messenger: Facebook https://www.facebook.com/groups/1234567890/user/100001234567890.");
says("phone", { main_channel: "phone", contact_info: "089 123 4567" }, {}, "phone: Phone 089 123 4567.");
says("a guest's WhatsApp number is on the lead", { main_channel: "WhatsApp Official", phone: "+31 6 12345678" }, {}, "WhatsApp Official: Phone +31 6 12345678.");
says("WhatsApp with no number saved says so", { main_channel: "WhatsApp Official" }, {}, "WhatsApp Official: No phone number saved.");
says("a Contact's details win over the row's own", { main_channel: "Email (hi@agentsiam.com)", email: "old@example.com" }, { contact: { email: "new@example.com" } }, "Email (hi@agentsiam.com): new@example.com.");
says("free text nothing is recognised in is shown as written", { contact_info: "https://www.example.com/their-page" }, {}, "Main channel not set. Also: Note https://www.example.com/their-page.");
says("no main channel says so and still gives what is held", { line_id: "somchai" }, {}, "Main channel not set. Also: LINE ID somchai.");

console.log("\npriority: new leads first, the recently missed before the stale");
const lead = (lead_id, stage, next_action_date, received_date = "") => ({ lead_id, name: lead_id, stage, next_action: "x", next_action_date, received_date });
const guest = (lead_id, stage, received_date, dates_requested) => ({ lead_id, stage, received_date, dates_requested, next_action: "x", next_action_date: "" });
const guests = [
  guest("G-0001", "contacted", "2026-12-20", "2027-01-10 to 2027-02-10"),
  guest("G-0002", "lost", "2026-12-22", "2026-12-23 to 2026-12-30"),
  guest("G-0003", "new", "2026-12-22", "from 2026-02-31, or 2026-12-28 (a few days either way)"),
  guest("G-0004", "engaged", "", "some time in spring"),
];
const inOrder = (order) => leadOrder.orderLeads(guests, order, "2026-12-27").map((row) => row.lead_id.slice(-1)).join("");
check("newest first, one day's leads by ID, an undated lead last", inOrder("newest") === "3214", inOrder("newest"));
check("oldest first, an undated lead still last", inOrder("oldest") === "1234", inOrder("oldest"));
check("arriving soonest: open leads by their first real day, no day after them, closed last", inOrder("arrival") === "3142", inOrder("arrival"));
const quiet = [
  { ...guest("L-0001", "engaged", "2026-10-28", ""), last_contact_date: "2026-12-20" },
  { ...guest("L-0002", "lost", "2026-10-01", ""), last_contact_date: "2026-10-02" },
  { ...guest("L-0003", "new", "2026-12-11", ""), last_contact_date: "" },
];
const byQuiet = leadOrder.orderLeads(quiet, "quiet", "2026-12-27").map((row) => row.lead_id.slice(-1)).join("");
check("longest without contact: never contacted counts from received, closed last", byQuiet === "312", byQuiet);
check("days to arrival: an open lead's, and none for a closed one", leadOrder.daysToArrival(guests[2], "2026-12-27") === 1 && leadOrder.daysToArrival(guests[1], "2026-12-27") === null);
check("an order the address does not know is the work order", leadOrder.readOrder("x", leadOrder.GUEST_ORDERS) === "work" && leadOrder.readOrder("arrival", leadOrder.OWNER_ORDERS) === "work");
const sorted = readiness.byDue([lead("L-1", "engaged", "2026-11-01"), lead("L-2", "new", "2026-12-20"), lead("L-3", "lost", "2026-11-01"), lead("L-4", "contacted", "2026-12-07")], "2026-12-07");
check("a list puts an open new lead first, whatever its date", sorted.map((row) => row.lead_id).join() === "L-2,L-1,L-4,L-3", sorted.map((row) => row.lead_id).join());
const work = (id, stage, nextDate, received, kind = "owner") => ({
  kind, id, name: id, href: "", stage, nextAction: "x", nextDate, nextDateRaw: nextDate,
  due: nextDate < "2026-12-07" ? "overdue" : nextDate === "2026-12-07" ? "today" : "upcoming",
  noStep: false, closed: false, owner: "", lineUserId: "", received, isNew: stage === "new" && kind !== "partner",
});
const buckets = queue.bucketsOf(
  [
    work("L-old", "engaged", "2026-11-02", "2026-10-01"),
    work("G-new", "new", "2026-12-06", "2026-12-06", "renter"),
    work("L-new", "new", "2026-12-09", "2026-12-06"),
    work("L-older-new", "new", "2026-11-28", "2026-11-26"),
    work("L-2d", "contacted", "2026-12-05", "2026-11-20"),
    work("L-5d", "contacted", "2026-12-02", "2026-11-20"),
    work("L-today", "engaged", "2026-12-07", "2026-11-20"),
  ],
  "2026-12-07",
);
const ids = (list) => list.map((each) => each.id).join();
check("new leads come first, oldest arrival first, whatever their date", ids(buckets.fresh) === "L-older-new,G-new,L-new", ids(buckets.fresh));
check("overdue up to a week, most recently missed first", ids(buckets.overdue) === "L-2d,L-5d", ids(buckets.overdue));
check("over a week overdue is stale", ids(buckets.stale) === "L-old", ids(buckets.stale));
check("a new lead is listed once only", !ids(buckets.overdue).includes("new") && !ids(buckets.upcoming).includes("new"));
check("work through runs new, overdue, stale, today", ids(queue.workOrder(buckets)) === "L-older-new,G-new,L-new,L-2d,L-5d,L-old,L-today", ids(queue.workOrder(buckets)));

console.log("\nthe owner pipeline: S3 is pitched, S7 rests until a guest needs the house");
{
  const today = "2026-12-07";
  const open = (tier_target, stage, next_action_date) => ({ stage, next_action: next_action_date ? "x" : "", next_action_date, tier_target });
  check("an S7 lead with no date is not a dropped lead", !readiness.lacksNextStep(open("S7", "contacted", ""), today));
  check("an S3 lead with no date is", readiness.lacksNextStep(open("S3", "contacted", ""), today));
  check("so is one with no goal", readiness.lacksNextStep(open("", "contacted", ""), today));
  check("a lead that names both works towards S3", readiness.goalOf({ tier_target: "S7; S3" }) === "S3" && readiness.goalOf({ tier_target: "S1" }) === null);
  check("not pitched: S3 at new only", readiness.isUnpitched(open("S3", "new", "")) && !readiness.isUnpitched(open("S3", "contacted", "")) && !readiness.isUnpitched(open("S7", "new", "")));
  const missing = (change) => readiness.ownerGaps({ ...ownerLead, ...change }, 1, people[0]).missing.join("; ");
  check("a lead with no goal is told so", missing({ tier_target: "" }) !== missing({ tier_target: "S3" }), missing({ tier_target: "" }));
  check("an S7 lead with no date is not short of one", !/date/i.test(missing({ tier_target: "S7", next_action: "", next_action_date: "", received_date: "2026-12-01" })), missing({ tier_target: "S7", next_action: "", next_action_date: "", received_date: "2026-12-01" }));
  const pitch = (id, nextDate, received) => ({ ...work(id, "new", nextDate, received), isNew: false, unpitched: true });
  const pipeline = queue.bucketsOf(
    [work("L-late", "contacted", "2026-12-05", "2026-11-20"), pitch("L-planned", "2026-12-09", "2026-11-01"), pitch("L-due", "2026-12-07", "2026-12-05"), pitch("L-missed", "2026-11-20", "2026-11-10")],
    today,
  );
  check("an S3 pitch that is due or missed has its own group, longest known first", ids(pipeline.unpitched) === "L-missed,L-due", ids(pipeline.unpitched));
  check("one planned for later is apart", ids(pipeline.pitchPlanned) === "L-planned", ids(pipeline.pitchPlanned));
  check("and none is listed twice", ids(pipeline.overdue) === "L-late" && pipeline.stale.length === 0 && pipeline.today.length === 0 && pipeline.upcoming.length === 0);
  check("work through takes the due pitches before the overdue", ids(queue.workOrder(pipeline)) === "L-missed,L-due,L-late", ids(queue.workOrder(pipeline)));
}

console.log("\ncontact details live on the person (Paul, 23/12/2026)");
{
  const contacts = [
    { contact_id: "CT-0001", name: "Kritsada", status: "active", email: "k@example.com", phone: "081 111 1111", line_id: "kritsada", contact_notes: "" },
    { contact_id: "CT-0002", name: "Jenny", status: "active", email: "", phone: "", line_id: "", contact_notes: "facebook.com/jenny" },
    { contact_id: "CT-0003", name: "Agency desk", status: "archived", email: "", phone: "082 333 3333", line_id: "", contact_notes: "" },
  ];
  const leads = [
    { lead_id: "L-0001", name: "Kritsada", contact_channel: "LINE", main_channel: "LINE (AgentSiam Admin)", contact_info: "", email: "", line_id: "", contact_id: "CT-0001", last_contact_date: "2026-12-20" },
    { lead_id: "L-0002", name: "Lookpla", contact_channel: "phone; LINE", main_channel: "", contact_info: "089 999 9999", email: "", line_id: "lookpla", contact_id: "", last_contact_date: "" },
  ];
  const partners = [
    { partner_id: "PT-0001", name: "Hatairat", contact_channel: "LINE", contact_info: "LINE hatairat99", main_channel: "WhatsApp Official", contact_id: "", last_contact_date: "2026-12-01" },
    { partner_id: "PT-0002", name: "Big agency", contact_channel: "phone", contact_info: "", main_channel: "LINE (Nils)", contact_id: "CT-0003", last_contact_date: "" },
  ];
  const people = { leads, partners, contacts };
  const of = (links) => person.personOfProperty({ owner_lead_id: "", owner_contact_id: "", partner_id: "", ...links }, people);

  const one = of({ owner_lead_id: "L-0001", owner_contact_id: "CT-0002", partner_id: "PT-0001" });
  check("1. an owner lead with a Contact: the Contact, ahead of everything else", one?.case === "owner lead contact" && one.holder.id === "CT-0001" && one.record?.id === "L-0001");
  check("   with the lead's channels, main channel and last contact", one?.channels === "LINE" && one.mainChannel === "LINE (AgentSiam Admin)" && one.lastContactDate === "2026-12-20");
  const two = of({ owner_lead_id: "L-0002", partner_id: "PT-0001" });
  check("2. an owner lead without a Contact: its own cells", two?.case === "owner lead" && two.holder.id === "L-0002" && two.details.some(([, value]) => value === "089 999 9999"));
  const three = of({ owner_contact_id: "CT-0002", partner_id: "PT-0001" });
  check("3. no owner lead: the row's owner_contact_id, ahead of the partner", three?.case === "owner contact" && three.holder.id === "CT-0002" && three.record === null);
  const four = of({ partner_id: "PT-0002" });
  check("4. a partner with a Contact: the Contact, through the partner", four?.case === "partner contact" && four.holder.id === "CT-0003" && four.record?.id === "PT-0002" && four.channels === "phone");
  check("   and an archived Contact is said to be", four?.status === "archived");
  const five = of({ partner_id: "PT-0001" });
  check("5. a partner without a Contact: the partner row's own cells", five?.case === "partner" && five.holder.id === "PT-0001" && five.handles.join() === "LINE hatairat99");
  check("6. nobody linked: none", of({}) === null);
  check("   an owner lead ID not in the file is nobody, not a crash", of({ owner_lead_id: "L-0099" }) === null);
  check("the email mailbox as main channel writes the owner messages as email", person.messageChannel({ ...two, mainChannel: "Email (hi@agentsiam.com)" }) === "email");
  check("with no main channel the messages read every channel", person.messageChannel(two) === "phone; LINE");
  check(
    "linkedHandles reads the partner as well as the owner lead",
    person.linkedHandles({ owner_lead_id: "L-0001", owner_contact_id: "", partner_id: "PT-0001" }, people).includes("LINE hatairat99"),
  );
  check(
    "a write to a removed property column is refused, saying where it belongs",
    /contact_handle belongs in the Contact/.test(person.removedColumnRefusal(["name", "contact_handle"]) ?? "") &&
      person.removedColumnRefusal(["name", "notes"]) === null,
  );

  check("a partner's main channel is the one their messages are written for", person.messageChannel(five) === "WhatsApp Official" && four?.mainChannel === "LINE (Nils)");

  const byLine = person.personOfProperty({ partner_id: "PT-0009" }, { ...people, partners: [{ partner_id: "PT-0009", name: "Agent", contact_channel: "LINE", contact_info: "", line_id: "chertam_moonoy" }] });
  check("a partner's LINE ID shows on their houses and is one of their handles", person.personLine(byLine) === "LINE ID chertam_moonoy" && byLine.handles.join() === "chertam_moonoy");

  // The blocked check, once the property's own cells are blank.
  const list = {
    operators: [
      { operator: "Blocked Co", blocked_since: "2026-11-01", outlets: [{ kind: "handle", value: "hatairat99" }, { kind: "phone", value: "082 333 3333" }] },
    ],
  };
  const row = { property_id: "P-0027", name: "House", source: "", map_link: "", contact_handle: "", line_id: "" };
  const viaPartner = blockedCheck.findBlockedPoolRow(list, row, person.linkedHandles({ owner_lead_id: "L-0002", owner_contact_id: "", partner_id: "PT-0001" }, people));
  check("blocked: the only match is on the partner, and the house is refused", viaPartner?.operator === "Blocked Co" && /person linked to pool row P-0027/.test(viaPartner.field), viaPartner?.field);
  const viaContact = blockedCheck.findBlockedPoolRow(list, row, person.linkedHandles({ owner_lead_id: "", owner_contact_id: "", partner_id: "PT-0002" }, people));
  check("blocked: the only match is on the partner's Contact, and the house is refused", viaContact?.operator === "Blocked Co", JSON.stringify(viaContact));
  check("blocked: nobody linked and blank cells pass", blockedCheck.findBlockedPoolRow(list, row, []) === null);
  check(
    "blocked: the old property cell is still read until it is blank",
    blockedCheck.findBlockedPoolRow(list, { ...row, line_id: "hatairat99" }, [])?.operator === "Blocked Co",
  );
}

{
  // Through the store, as the screens read it: a partner's phone changed once shows on every
  // house of theirs, and a shortlist save writes no contact cell on the property.
  reset();
  const POOL_HEADER =
    "property_id,name,owner_property_name,run_by,owner_lead_id,contact_channel,contact_handle,line_id,area,area_key,map_link,property_type,bedrooms,bathrooms,bed_setup,pool,walkable,short_stay_licence,nightly_rate_thb,monthly_rate_thb,nightly_from_thb,monthly_short_let_thb,min_nights,g2_terms_agreed,fee_paid_by,source,airbnb_url,booking_url,agoda_url,first_contact_date,last_contact_date,offered_to,status,notes,owner_contact_id,partner_id,fee_pct_owner,fee_pct_renter,fee_basis\n";
  const poolColumns = POOL_HEADER.trim().split(",");
  const poolRow = (id, name, partner, cells = {}) =>
    poolColumns
      .map((column) => ({ property_id: id, name, run_by: "agent", g2_terms_agreed: "no", fee_paid_by: "owner", partner_id: partner, ...cells })[column] ?? "")
      .join(",") + "\n";
  put(
    `${CRM}/property-pool.csv`,
    POOL_HEADER + poolRow("P-0028", "Villa A", "PT-0001") + poolRow("P-0029", "Villa B", "PT-0001") + poolRow("P-0030", "Villa C", "", { contact_channel: "LINE", contact_handle: "old_handle", source: "found on the owner's Facebook page" }),
  );
  put(
    `${CRM}/partners.csv`,
    "partner_id,name,company,partner_type,status,qualification,contact_channel,contact_info,line_user_id,lead_id,agreement_signed_date,documents_on_file,source,next_action,next_action_date,last_contact_date,lost_reason,notes,history,contact_id\n" +
      "PT-0001,Kritsada,,individual,active,,phone,081 111 1111,,,,,,,,,,,,\n",
  );
  put(`${CRM}/leads.csv`, "lead_id,name,contact_channel,contact_info,email,line_id,stage,last_contact_date,history,contact_id,main_channel\n");
  const before = await store.readPeople();
  check("before: the partner's houses show their phone", person.personLine(person.personOfProperty({ partner_id: "PT-0001" }, before)) === "Contact 081 111 1111");
  await store.updatePartner("PT-0001", { contact_info: "081 222 2222" }, "Admin");
  const after = await store.readPeople();
  const pool = await store.readProperties();
  const shown = pool.filter((row) => row.partner_id === "PT-0001").map((row) => person.personLine(person.personOfProperty(row, after)));
  check("a partner's phone changed once shows on each of their houses, with no other edit", shown.length === 2 && shown.every((line) => line === "Contact 081 222 2222"), shown.join(" | "));

  // A name corrected on one record is corrected on the same person's others, and on nobody else's.
  put(`${CRM}/partners.csv`, "partner_id,name,contact_id,nickname\nPT-0001,Kritsada,CT-0001,\nPT-0002,Kritsada,,\n");
  put(`${CRM}/contacts.csv`, "contact_id,name,roles,status,nickname\nCT-0001,Kritsada,partner,active,\n");
  put(`${CRM}/leads.csv`, "lead_id,name,contact_id,nickname\nL-0001,Kritsada,CT-0001,\nL-0002,Villa 88,CT-0001,\n");
  const same = await store.recordsOfSameName("partner", "PT-0001");
  check("a partner's name is carried to its contact and lead, not to a lead named otherwise", same.map((row) => row.id).sort().join() === "CT-0001,L-0001", JSON.stringify(same));
  await store.updatePartner("PT-0001", { name: "Kritsada T", nickname: "Mike" }, "Admin");
  const failed = await store.carryName(same, { name: "Kritsada T", nickname: "Mike", status: "active" }, "Admin");
  const people2 = await store.readPeople();
  check("   and both hold the new name and nickname", failed.length === 0 && people2.contacts[0].name === "Kritsada T" && people2.contacts[0].nickname === "Mike" && people2.leads[0].nickname === "Mike" && people2.leads[1].name === "Villa 88", JSON.stringify(people2));
  check("   and a house shows the nickname with the name", person.personOfProperty({ partner_id: "PT-0001" }, people2)?.holder.name === "Kritsada T (Mike)");

  const before30 = (await store.readProperty("P-0030"));
  const candidate = { ...types.emptyCandidate(), id: "villa-c", property_id: "P-0030", property_name: "Villa C", contact_channel: "WhatsApp", contact_handle: "+66 81 000 0000", area: "Hang Dong", source_link: "https://www.airbnb.com/rooms/1" };
  await store.linkCandidateToPool(candidate, "G-0001", "Admin");
  const after30 = await store.readProperty("P-0030");
  check(
    "a shortlist save changes no contact cell on the property",
    ["contact_channel", "contact_handle", "line_id", "first_contact_date", "last_contact_date"].every((key) => after30[key] === before30[key]) && after30.area === "Hang Dong",
    JSON.stringify({ channel: after30.contact_channel, handle: after30.contact_handle }),
  );
  check("a shortlist save keeps the pool row's own source note", after30.source === "found on the owner's Facebook page", after30.source);
  const added = await store.linkCandidateToPool({ ...candidate, id: "new-house", property_id: "", property_name: "Brand new house" }, "G-0001", "Admin");
  const fresh = await store.readProperty(added);
  check("a house new to the pool gets no contact cell and no first contact date", !fresh.contact_channel && !fresh.contact_handle && !fresh.first_contact_date, JSON.stringify(fresh));
  check("a house new to the pool takes the candidate's link as its source", fresh.source === "https://www.airbnb.com/rooms/1", fresh.source);
}

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
