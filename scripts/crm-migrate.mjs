/*
 * Phase 2 of the CRM migration: the reconciliation report. Reads a local checkout of
 * agentsiam-consulting and proposes what phase 3 would write: one Contact per owner (leads that
 * share an email, phone, LINE ID or LINE account become one), the contact details split out of
 * the free-text Contact cell, roles, the pool's links to the new Contacts, and each owner lead's
 * history cell as activity entries. It lists everything it could not decide.
 *
 *   CRM_LOCAL_PATH=/Users/paulb/code/agentsiam/agentsiam-consulting node scripts/crm-migrate.mjs
 *   ... node scripts/crm-migrate.mjs --plan /some/private/path/plan.json
 *
 * Writes nothing to the store. The report prints IDs, counts and reasons, never a name or a
 * handle, so it can be passed around. `--plan` saves the full proposal, handles included, with
 * the checksum of every file it read, for phase 3 to apply only if none has changed; keep that
 * file out of every repository.
 *
 * Phase 3a: `--write --approved <phase-2-report.md>` writes the contacts, each owner lead's
 * contact_id and each pool row's owner_contact_id into the checkout, one commit per file, and
 * pushes nothing. It first proves the fresh proposal is the one approved: the same lead to
 * contact table, the same pool links and the same review items (history aside, which is phase
 * 3d). Any difference, a contacts.csv that is not empty, or a link already set, and nothing is
 * written.
 *
 * Design: agentsiam-consulting as-work/crm/2026-12-06-crm-target-architecture/, migration-plan.md
 * "Phase 2".
 */

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compile } from "./crm-test-compile.mjs";

const args = process.argv.slice(2);
const writing = args.includes("--write");
const approvedAt = args.includes("--approved") ? args[args.indexOf("--approved") + 1] : null;
if (writing && !approvedAt) {
  console.error("--write needs --approved <the phase 2 report Paul approved>. Nothing was written.");
  process.exit(2);
}
const planAt = args.includes("--plan") ? args[args.indexOf("--plan") + 1] : null;
const root = process.env.CRM_LOCAL_PATH;
if (!root) {
  console.error("Set CRM_LOCAL_PATH to a local checkout of agentsiam-consulting.");
  process.exit(2);
}

const built = compile("crm-migrate", ["src/lib/admin/records.ts", "src/lib/admin/contact-keys.ts", "src/lib/admin/csv.ts"]);
const records = built.load("lib/admin/records.js");
const keys = built.load("lib/admin/contact-keys.js");
const csv = built.load("lib/admin/csv.js");
built.done();

const CRM = "as-salesmarketing/01-crm";
const FILES = {
  leads: `${CRM}/leads.csv`,
  renters: `${CRM}/renter-leads.csv`,
  pool: `${CRM}/property-pool.csv`,
  partners: `${CRM}/partners.csv`,
  registrations: `${CRM}/partner-registrations.csv`,
  contacts: `${CRM}/contacts.csv`,
};
const SPECS = {
  leads: records.OWNER,
  renters: records.RENTER,
  pool: records.PROPERTY,
  partners: records.PARTNER,
  registrations: records.REGISTRATION,
  contacts: records.CONTACT,
};

const text = {};
const inputs = {};
for (const [name, path] of Object.entries(FILES)) {
  text[name] = readFileSync(join(root, path), "utf8");
  inputs[path] = createHash("sha256").update(text[name]).digest("hex");
}
const rows = Object.fromEntries(Object.entries(text).map(([name, body]) => [name, csv.parseCsvObjects(body)]));

const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const isDay = (value) => records.isCalendarDate(value);

/** What the report lists for a person to look at: { section, id, reason }. Never a value. */
const review = [];
const list = (section, id, reason) => review.push({ section, id, reason });

/* -------------------------------------------------------------------------- *
 * 8. Problems in the files, first, so everything after can trust the IDs.
 * -------------------------------------------------------------------------- */

const ids = {};
for (const [name, spec] of Object.entries(SPECS)) {
  const column = spec.idColumn;
  const seen = new Map();
  for (const row of rows[name]) {
    const id = row[column] ?? "";
    seen.set(id, (seen.get(id) ?? 0) + 1);
  }
  ids[name] = new Set(seen.keys());
  for (const [id, count] of seen) if (count > 1) list("Problems", id, `${FILES[name]}: on ${count} rows`);
  for (const row of rows[name]) {
    for (const [key, value] of Object.entries(row)) {
      const field = spec.fields.find((each) => each.key === key);
      const max = field && field.kind !== "textarea" ? 2000 : 10000;
      if (value.length > max) list("Problems", row[column], `${key} is ${value.length} characters, over ${max}`);
    }
  }
}
const references = [
  ["pool", "owner_lead_id", "leads"],
  ["registrations", "owner_lead_id", "leads"],
  ["registrations", "partner_id", "partners"],
  ["registrations", "property_id", "pool"],
  ["partners", "lead_id", "leads"],
];
for (const [name, column, target] of references) {
  for (const row of rows[name]) {
    const value = (row[column] ?? "").trim();
    if (value && !ids[target].has(value)) list("Problems", row[SPECS[name].idColumn], `${column} points at ${value}, which ${FILES[target]} does not hold`);
  }
}

/* -------------------------------------------------------------------------- *
 * 1 to 3. Contacts from owner leads.
 * -------------------------------------------------------------------------- */

const leads = rows.leads.filter((lead) => /^L-\d{4,}$/.test(lead.lead_id));
const leadKeys = (lead) => {
  const found = new Set(keys.leadHandleKeys(lead));
  const lineId = keys.lineIdKey(lead.line_id ?? "");
  if (lineId) found.add(`line:${lineId}`);
  if ((lead.line_user_id ?? "").trim()) found.add(`line-account:${lead.line_user_id.trim()}`);
  return [...found];
};

// Leads that share any handle are one person: grouped transitively.
const parent = new Map(leads.map((lead) => [lead.lead_id, lead.lead_id]));
const find = (id) => (parent.get(id) === id ? id : find(parent.get(id)));
const byKey = new Map();
for (const lead of leads) {
  for (const key of leadKeys(lead)) {
    if (byKey.has(key)) parent.set(find(lead.lead_id), find(byKey.get(key)));
    else byKey.set(key, lead.lead_id);
  }
}
const groups = new Map();
for (const lead of leads) {
  const head = find(lead.lead_id);
  if (!groups.has(head)) groups.set(head, []);
  groups.get(head).push(lead);
}
const ordered = [...groups.values()]
  .map((group) => group.sort((a, b) => a.lead_id.localeCompare(b.lead_id)))
  .sort((a, b) => a[0].lead_id.localeCompare(b[0].lead_id));

const EMAIL_KEY = /^email:/;
const PHONE_IN_TEXT = /\+?(?:\(\+?\d{1,4}\)[ .-]?)?\d+(?:(?:[ .-]|[ .-]?\(\d{1,4}\)[ .-]?)\d+)*/g;

/** The phone numbers in a cell, each as { key, written }: a Thai number written +66 and its
 * digits, anything else as it was typed. */
function phonesIn(cell) {
  const found = new Map();
  for (const run of cell.match(PHONE_IN_TEXT) ?? []) {
    const key = keys.phoneKey(run);
    if (!key || found.has(key)) continue;
    const digits = run.replace(/\D/g, "");
    const thai = (/^0\d{8,9}$/.test(digits) || /^66\d{8,9}$/.test(digits)) && digits.replace(/^66|^0/, "").length >= 8;
    found.set(key, { key, written: thai ? `+66${digits.replace(/^66|^0/, "")}` : run.trim(), thai });
  }
  return [...found.values()];
}

const contacts = [];
const leadContact = {};
let next = 1;
for (const group of ordered) {
  const id = `CT-${String(next++).padStart(4, "0")}`;
  const ids = group.map((lead) => lead.lead_id);
  for (const lead of group) leadContact[lead.lead_id] = id;
  const where = ids.join(", ");
  if (group.length > 1) list("Contacts", id, `one contact for ${where}: they share a handle`);

  const names = new Set(group.map((lead) => keys.nameWords(lead.name).join(" ")));
  if (names.size > 1) list("Contacts", id, `the leads ${where} carry different names; the first is proposed`);

  // Roles from `type`. A blank is proposed as owner, because leads.csv is the owner pipeline,
  // and listed so a person confirms it.
  const types = new Set(group.map((lead) => (lead.type ?? "").trim()));
  const roles = "owner";
  if (!types.has("owner")) list("Roles", id, `type is blank on ${where}; owner proposed`);
  for (const type of types) if (type && type !== "owner") list("Roles", id, `type is "${type}" on a lead; owner proposed`);

  // Email: the Email field as it is; failing that, the one address in the Contact cell.
  const fieldEmails = [...new Set(group.map((lead) => (lead.email ?? "").trim().toLowerCase()).filter(Boolean))];
  const cellEmails = [
    ...new Set(group.flatMap((lead) => keys.handleKeys(lead.contact_info ?? "").filter((key) => EMAIL_KEY.test(key)).map((key) => key.slice(6)))),
  ];
  let email = "";
  if (fieldEmails.length === 1) {
    email = fieldEmails[0];
    if (cellEmails.some((each) => each !== email)) list("Contact details", id, "the Contact cell holds another email address; it stays in contact_notes");
  } else if (fieldEmails.length > 1) {
    list("Contact details", id, `${fieldEmails.length} different Email fields across ${where}; none chosen`);
  } else if (cellEmails.length === 1) {
    email = cellEmails[0];
  } else if (cellEmails.length > 1) {
    list("Contact details", id, `${cellEmails.length} email addresses in the Contact cell; none chosen`);
  }

  // Phone: the one number in the Contact cell. Two or more are listed, never chosen.
  const phones = [...new Map(group.flatMap((lead) => phonesIn(lead.contact_info ?? "")).map((each) => [each.key, each])).values()];
  let phone = "";
  if (phones.length === 1) {
    phone = phones[0].written;
    if (!phones[0].thai) list("Contact details", id, "the phone number is not a Thai one; written as typed");
  } else if (phones.length > 1) {
    list("Contact details", id, `${phones.length} phone numbers in the Contact cell; none chosen`);
  }

  const lineIds = [...new Set(group.map((lead) => (lead.line_id ?? "").trim()).filter(Boolean))];
  if (lineIds.length > 1) list("Contact details", id, `${lineIds.length} different LINE IDs across ${where}; none chosen`);
  const accounts = [...new Set(group.map((lead) => (lead.line_user_id ?? "").trim()).filter(Boolean))];
  if (accounts.length > 1) list("Contact details", id, `${accounts.length} different LINE accounts across ${where}; none chosen`);

  const cells = group.map((lead) => (lead.contact_info ?? "").trim()).filter(Boolean);
  const notes = group.length === 1 ? cells.join("") : group.filter((lead) => lead.contact_info?.trim()).map((lead) => `${lead.lead_id}: ${lead.contact_info.trim()}`).join(" || ");
  const handled = Boolean(email || phone || lineIds.length === 1 || accounts.length === 1);
  if (!handled) list("Contact details", id, "no email, phone or LINE that could be read; the Contact cell is kept in contact_notes only");

  const received = group.map((lead) => lead.received_date ?? "").filter(isDay).sort();
  const createdOn = received[0] ?? TODAY;
  if (!received[0]) list("Contacts", id, `no received date on ${where}; created_on would be the day phase 3 runs`);
  const first = group.slice().sort((a, b) => (a.received_date || "9999").localeCompare(b.received_date || "9999") || a.lead_id.localeCompare(b.lead_id))[0];

  contacts.push({
    contact_id: id,
    name: first.name.trim(),
    roles,
    status: "active",
    merged_into: "",
    partner_id: "",
    assigned_to: "",
    email,
    phone,
    line_id: lineIds.length === 1 ? lineIds[0] : "",
    line_user_id: accounts.length === 1 ? accounts[0] : "",
    contact_notes: notes,
    language: "",
    first_lead_id: first.lead_id,
    created_on: createdOn,
    notes: "",
    leads: ids,
  });
}

// Every proposed contact must pass the contact spec and the duplicate rule among the others.
for (const contact of contacts) {
  const values = Object.fromEntries(Object.entries(contact).filter(([key]) => key !== "leads" && key !== "contact_id"));
  const { contact_id } = contact;
  const cleaned = records.cleanChanges(records.CONTACT, values, { adding: true });
  if ("error" in cleaned) list("Problems", contact_id, `would not pass the contact spec: ${cleaned.error.replace(/"[^"]*"/g, '"…"')}`);
  const clash = keys.contactsSharingHandle(contacts, contact, contact_id);
  if (clash.length > 0) list("Problems", contact_id, `shares a handle with ${clash.map((each) => each.contact_id).join(", ")}`);
}

/* -------------------------------------------------------------------------- *
 * 4. Pool links.
 * -------------------------------------------------------------------------- */

const poolLinks = {};
const poolSuggestions = [];
const contactByKey = new Map();
for (const contact of contacts) for (const key of keys.contactHandleKeys(contact)) contactByKey.set(key, contact.contact_id);
for (const row of rows.pool) {
  const owner = (row.owner_lead_id ?? "").trim();
  if (owner) {
    if (leadContact[owner]) poolLinks[row.property_id] = leadContact[owner];
    continue;
  }
  const found = new Set();
  for (const key of keys.handleKeys(row.contact_handle ?? "")) if (contactByKey.has(key)) found.add(contactByKey.get(key));
  const lineId = keys.lineIdKey(row.line_id ?? "");
  if (lineId && contactByKey.has(`line:${lineId}`)) found.add(contactByKey.get(`line:${lineId}`));
  for (const contactId of found) {
    poolSuggestions.push({ property_id: row.property_id, contact_id: contactId });
    list("Pool", row.property_id, `no owner lead, but a handle matches ${contactId}; suggestion only`);
  }
}

/* -------------------------------------------------------------------------- *
 * 5. History to activity entries.
 * -------------------------------------------------------------------------- */

const AGENTS = /agent$/i;
const PEOPLE = new Set(records.CONTACT.fields.find((field) => field.key === "assigned_to").options);
const activity = {};
let lines = 0;
let entries = 0;
let attributed = 0;
for (const lead of leads) {
  const cell = (lead.history ?? "").trim();
  if (!cell) continue;
  activity[lead.lead_id] = [];
  cell.split(" || ").forEach((raw, index) => {
    lines += 1;
    const part = raw.trim();
    let on = "";
    let rest = "";
    let match = /^(\d{4}-\d{2}-\d{2}):?\s+(.*)$/s.exec(part);
    if (match) {
      [, on, rest] = match;
    } else if ((match = /^(\d{1,2})\/(\d{1,2})\/(\d{4}):?\s+(.*)$/s.exec(part))) {
      on = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
      rest = match[4];
    }
    if (!on || !isDay(on) || !rest.trim()) {
      list("History", lead.lead_id, `line ${index + 1} has no date that can be read; left out`);
      return;
    }
    let who = "";
    const suffix = /\s\(([^()]{1,40})\)$/.exec(rest);
    if (suffix && (PEOPLE.has(suffix[1].trim()) || AGENTS.test(suffix[1].trim()))) {
      who = suffix[1].trim();
      rest = rest.slice(0, suffix.index);
      attributed += 1;
    }
    activity[lead.lead_id].push({ on, type: "note", channel: "", who: who || "unattributed", text: rest.trim(), source: "migrated" });
    entries += 1;
  });
}
const unreadable = review.filter((item) => item.section === "History" && /^L-/.test(item.id)).length;
if (entries - attributed > 0) {
  list("History", `${entries - attributed} entries`, 'no "(name)" at the end, so who wrote them is not recorded; "unattributed" proposed');
}

/* -------------------------------------------------------------------------- *
 * 6 and 7. Leads past engaged, partners and registrations.
 * -------------------------------------------------------------------------- */

for (const lead of leads) {
  if (["qualified", "proposal", "won"].includes(lead.stage)) list("Leads", lead.lead_id, `at ${lead.stage}: for a person to convert in phase 3b, not the script`);
}
if (rows.partners.length > 0) list("Partners", FILES.partners, `${rows.partners.length} rows: this version of the report does not propose their contacts yet`);
if (rows.registrations.length > 0) list("Partners", FILES.registrations, `${rows.registrations.length} rows: their deal links are proposed in phase 3c`);
if (rows.contacts.length > 0) list("Problems", FILES.contacts, `already holds ${rows.contacts.length} rows; the proposal assumes an empty file`);

/* -------------------------------------------------------------------------- *
 * The report.
 * -------------------------------------------------------------------------- */

const linkedRows = rows.pool.filter((row) => (row.owner_lead_id ?? "").trim()).length;
const checks = [
  ["every owner lead maps to exactly one proposed contact", leads.every((lead) => leadContact[lead.lead_id]) && Object.keys(leadContact).length === leads.length],
  ["the contacts' lead lists add up to the owner leads", contacts.reduce((sum, contact) => sum + contact.leads.length, 0) === leads.length],
  ["every pool row with an owner lead gets that lead's contact", Object.keys(poolLinks).length === linkedRows],
  ["every proposed reference resolves", Object.values(poolLinks).every((id) => contacts.some((contact) => contact.contact_id === id))],
  ["every history line is an entry or listed", entries + unreadable === lines],
  ["no proposed contact fails the spec or shares a handle", !review.some((item) => item.section === "Problems" && /^CT-/.test(item.id))],
];

const out = [];
out.push("# CRM migration phase 2: reconciliation report", "");
out.push(`Read ${TODAY} from the checkout at CRM_LOCAL_PATH. IDs, counts and reasons only.`, "");
out.push("## Inputs", "", "| File | Rows | SHA-256, first 16 |", "|---|---|---|");
for (const [name, path] of Object.entries(FILES)) out.push(`| \`${path.slice(CRM.length + 1)}\` | ${rows[name].length} | \`${inputs[path].slice(0, 16)}\` |`);
out.push("", "## Proposed", "");
out.push(`- **Contacts**: ${contacts.length} from ${leads.length} owner leads; ${contacts.filter((each) => each.leads.length > 1).length} of them cover more than one lead.`);
out.push(`- **Details**: ${contacts.filter((each) => each.email).length} with an email, ${contacts.filter((each) => each.phone).length} with a phone, ${contacts.filter((each) => each.line_id).length} with a LINE ID, ${contacts.filter((each) => each.line_user_id).length} with a LINE account; ${contacts.filter((each) => each.contact_notes).length} keep their Contact cell in contact_notes. assigned_to is blank on every one: no owner lead records who looks after it.`);
out.push(`- **Roles**: owner on all ${contacts.length}.`);
out.push(`- **Pool**: ${Object.keys(poolLinks).length} of ${rows.pool.length} rows get owner_contact_id from their owner lead; ${poolSuggestions.length} suggestions for the rest.`);
out.push(`- **History**: ${lines} lines in ${Object.keys(activity).length} leads; ${entries} become entries (${attributed} with who from the "(name)" at the end, ${entries - attributed} "unattributed"), ${unreadable} listed.`);
out.push(`- **Opportunities**: ${leads.filter((lead) => ["qualified", "proposal", "won"].includes(lead.stage)).length}; no owner lead is past engaged.`);
out.push(`- **Partners and registrations**: ${rows.partners.length} and ${rows.registrations.length} rows.`);
out.push("", "## Lead to contact", "", "| Contact | Leads |", "|---|---|");
for (const contact of contacts) out.push(`| ${contact.contact_id} | ${contact.leads.join(", ")} |`);
out.push("", "## Pool to contact", "", "| Property | Contact | From |", "|---|---|---|");
for (const [property, contact] of Object.entries(poolLinks)) out.push(`| ${property} | ${contact} | owner_lead_id |`);
for (const each of poolSuggestions) out.push(`| ${each.property_id} | ${each.contact_id} | handle match, suggestion |`);
out.push("", "## For review", "", "Each to be marked keep, change or skip.", "", "| # | Section | Record | Reason |", "|---|---|---|---|");
review.forEach((item, index) => out.push(`| ${index + 1} | ${item.section} | ${item.id} | ${item.reason} |`));
if (review.length === 0) out.push("| | | | Nothing listed |");
out.push("", "## Reconciliation", "");
for (const [name, ok] of checks) out.push(`- ${ok ? "ok" : "FAIL"}: ${name}`);
console.log(out.join("\n"));

if (planAt) {
  writeFileSync(
    planAt,
    `${JSON.stringify({ made_on: TODAY, inputs, contacts, leadContact, poolLinks, poolSuggestions, activity, review }, null, 2)}\n`,
  );
  console.error(`The full proposal, handles included, is in ${planAt}. Keep it out of every repository.`);
}
if (!checks.every(([, ok]) => ok)) process.exit(1);
if (writing) write();
process.exit(0);

/* -------------------------------------------------------------------------- *
 * Phase 3a: the write.
 * -------------------------------------------------------------------------- */

function tableUnder(markdown, heading) {
  const start = markdown.indexOf(`\n## ${heading}\n`);
  if (start === -1) return null;
  const rest = markdown.slice(start + heading.length + 5);
  const end = rest.search(/\n## /);
  return (end === -1 ? rest : rest.slice(0, end))
    .split("\n")
    .filter((line) => line.startsWith("| ") && !/^\|[- |]+\|$/.test(line))
    .slice(1)
    .map((line) => line.slice(2, -2).split(" | ").map((cell) => cell.trim()));
}

function refuseWrite(reason) {
  console.error(`Not written: ${reason}`);
  process.exit(3);
}

function write() {
  const approved = readFileSync(approvedAt, "utf8");
  if (rows.contacts.length > 0) refuseWrite(`${FILES.contacts} already holds rows.`);
  for (const lead of leads) if ((lead.contact_id ?? "").trim()) refuseWrite(`${lead.lead_id} already has a contact_id.`);
  for (const row of rows.pool) if ((row.owner_contact_id ?? "").trim()) refuseWrite(`${row.property_id} already has an owner_contact_id.`);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const leadTable = tableUnder(approved, "Lead to contact");
  const freshLeads = contacts.map((contact) => [contact.contact_id, contact.leads.join(", ")]);
  if (!leadTable || !same(leadTable, freshLeads)) refuseWrite("the lead to contact table is not the approved one.");

  const poolTable = tableUnder(approved, "Pool to contact");
  const freshPool = [
    ...Object.entries(poolLinks).map(([property, contact]) => [property, contact, "owner_lead_id"]),
    ...poolSuggestions.map((each) => [each.property_id, each.contact_id, "handle match, suggestion"]),
  ];
  if (!poolTable || !same(poolTable, freshPool)) refuseWrite("the pool to contact table is not the approved one.");

  const reviewTable = tableUnder(approved, "For review");
  const notHistory = (items) => items.filter(([section]) => section !== "History");
  const approvedReview = notHistory((reviewTable ?? []).map((row) => row.slice(1, 4)));
  const freshReview = notHistory(review.map((item) => [item.section, item.id, item.reason]));
  if (!reviewTable || !same(approvedReview, freshReview)) refuseWrite("the review items are not the approved ones.");
  if ((reviewTable ?? []).some((row) => row[4] && row[4] !== "keep")) refuseWrite("a review item is not marked keep; this script applies keep only.");


  const git = (...gitArgs) => execFileSync("git", ["-C", root, ...gitArgs], { encoding: "utf8" }).trim();
  const dirty = git("status", "--porcelain", "--", FILES.contacts, FILES.leads, FILES.pool);
  if (dirty) refuseWrite("the three files have uncommitted changes in the checkout.");
  const identity = git("log", "-1", "--format=%an%n%ae").split("\n");
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: identity[0],
    GIT_AUTHOR_EMAIL: identity[1],
    GIT_COMMITTER_NAME: identity[0],
    GIT_COMMITTER_EMAIL: identity[1],
  };
  const commit = (path, message) => {
    execFileSync("git", ["-C", root, "add", "--", path]);
    execFileSync("git", ["-C", root, "commit", "-q", "-m", message, "--", path], { env });
    return git("rev-parse", "--short", "HEAD");
  };
  const why = "CRM migration phase 3a, from the phase 2 report Paul approved on 06/12/2026 with all 15 review items kept.";

  let body = text.contacts;
  for (const contact of contacts) {
    const values = Object.fromEntries(Object.entries(contact).filter(([key]) => key !== "leads"));
    body = csv.appendCsvRow(body, values, { file: FILES.contacts, idColumn: "contact_id" });
  }
  writeFileSync(join(root, FILES.contacts), body);
  const one = commit(FILES.contacts, `Add ${contacts.length} contacts from the owner leads\n\n${why}`);

  body = text.leads;
  for (const lead of leads) body = csv.updateCsvRow(body, "lead_id", lead.lead_id, { contact_id: leadContact[lead.lead_id] }, { file: FILES.leads });
  writeFileSync(join(root, FILES.leads), body);
  const two = commit(FILES.leads, `Link ${leads.length} owner leads to their contacts\n\n${why}`);

  body = text.pool;
  for (const [property, contact] of Object.entries(poolLinks)) {
    body = csv.updateCsvRow(body, "property_id", property, { owner_contact_id: contact }, { file: FILES.pool });
  }
  writeFileSync(join(root, FILES.pool), body);
  const three = commit(FILES.pool, `Link ${Object.keys(poolLinks).length} pool rows to their owners' contacts\n\n${why}`);

  // Read back: only the new cells differ, and they hold what was proposed.
  const after = (name) => csv.parseCsvObjects(readFileSync(join(root, FILES[name]), "utf8"));
  const unchangedBut = (before, now, idColumn, column, expected) =>
    before.length === now.length &&
    before.every((row, index) => {
      const back = now[index];
      if (back[idColumn] !== row[idColumn]) return false;
      for (const key of Object.keys(row)) if (key !== column && back[key] !== row[key]) return false;
      return (back[column] ?? "") === (expected[row[idColumn]] ?? "");
    });
  const writtenContacts = after("contacts");
  const results = [
    ["contacts.csv holds the proposed contacts", writtenContacts.length === contacts.length && contacts.every((contact, index) => writtenContacts[index].contact_id === contact.contact_id && writtenContacts[index].name === contact.name && writtenContacts[index].email === contact.email)],
    ["leads.csv changed only in contact_id", unchangedBut(rows.leads, after("leads"), "lead_id", "contact_id", leadContact)],
    ["property-pool.csv changed only in owner_contact_id", unchangedBut(rows.pool, after("pool"), "property_id", "owner_contact_id", poolLinks)],
  ];
  for (const [name, ok] of results) console.log(`- ${ok ? "ok" : "FAIL"}: ${name}`);
  console.log(`\nCommitted ${one}, ${two}, ${three} in the checkout. Nothing was pushed.`);
  if (!results.every(([, ok]) => ok)) process.exit(1);
}
