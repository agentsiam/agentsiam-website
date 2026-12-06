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

const built = compile("crm-store", ["src/lib/admin/store.ts", "src/lib/admin/readiness.ts", "src/lib/admin/work-order.ts"]);
const store = built.load("lib/admin/store.js");
const readiness = built.load("lib/admin/readiness.js");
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

console.log("\npriority: new leads first, the recently missed before the stale");
const lead = (lead_id, stage, next_action_date, received_date = "") => ({ lead_id, name: lead_id, stage, next_action: "x", next_action_date, received_date });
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

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
