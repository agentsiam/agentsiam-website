/**
 * Holds the frontmatter writer to the client template, and to the cases that would lose
 * data quietly: a value with a colon, a line break or a hash, a value YAML would read as
 * something else, a backslash saved twice, a guidance comment, a key that is not there yet,
 * and files saved with a byte order mark or Windows line endings.
 *
 * Reads only.
 *
 *   node scripts/check-frontmatter.mjs [path-to-agentsiam-consulting]
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  splitDocument,
  joinDocument,
  readValue,
  setValue,
  keys,
} from "../src/lib/admin/frontmatter.ts";

const store =
  process.argv[2] ??
  process.env.CRM_LOCAL_PATH ??
  "/Users/paulb/code/agentsiam/agentsiam-consulting";

let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures += 1;
  console.log((ok ? "  ok    " : "  FAIL  ") + name + (!ok && detail ? `\n        ${detail}` : ""));
};

const path = join(store, "as-salesmarketing/01-crm/clients/_template.md");
const text = await readFile(path, "utf8");

// The keys the admin reads out of a client file, taken from the admin's own list so this
// check follows it rather than a count that goes stale whenever the template changes.
const storeSource = await readFile(new URL("../src/lib/admin/store.ts", import.meta.url), "utf8");
const listed = /const CLIENT_KEYS = \[([\s\S]*?)\];/.exec(storeSource);
const adminKeys = listed ? [...listed[1].matchAll(/"([A-Za-z0-9_-]+)"/g)].map((match) => match[1]) : [];

console.log("clients/_template.md");
let document;
try {
  document = splitDocument(text);
} catch (error) {
  check("the template has a frontmatter block", false, String(error.message ?? error));
  console.log(`\n${failures} failed.`);
  process.exit(1);
}
check("read and written back is byte for byte the same file", joinDocument(document) === text);
const keyLines = document.frontmatter
  .split("\n")
  .map((line) => line.replace(/\r$/, ""))
  .filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"));
const found = keys(document.frontmatter);
check(
  "every line of the template's frontmatter is a key the reader finds",
  found.length === keyLines.length,
  keyLines.filter((line) => !/^[A-Za-z0-9_-]+\s*:/.test(line)).join(" | "),
);
check("the admin's list of client keys was found in src/lib/admin/store.ts", adminKeys.length > 0);
const missing = adminKeys.filter((key) => !found.includes(key));
check("every key the admin reads is in the template", missing.length === 0, missing.join(", "));
check("a guidance comment is not part of the value", readValue(document.frontmatter, "status") === "active", JSON.stringify(readValue(document.frontmatter, "status")));
check("notice_period_days reads as its number", readValue(document.frontmatter, "notice_period_days") === "60");
check("an empty value reads as empty", readValue(document.frontmatter, "name") === "");

console.log("\nwriting");
const one = setValue(document.frontmatter, "name", "K. Somchai");
check("setting one key changes one line", diffLines(document.frontmatter, one) === 1, String(diffLines(document.frontmatter, one)));
check("and it reads back", readValue(one, "name") === "K. Somchai");
check("every other key is untouched", readValue(one, "notice_period_days") === "60");

const colon = setValue(document.frontmatter, "area", "Hang Dong: Ban Waen");
check("a value with a colon survives", readValue(colon, "area") === "Hang Dong: Ban Waen", JSON.stringify(readValue(colon, "area")));

const boolish = setValue(document.frontmatter, "preferred_language", "no");
check("a value YAML would read as false survives as text", readValue(boolish, "preferred_language") === "no");

const added = setValue(document.frontmatter, "a_key_not_in_the_template", "x");
check("a key that is not there is added", readValue(added, "a_key_not_in_the_template") === "x");
check("and nothing else moved", keys(added).length === keys(document.frontmatter).length + 1);

const cleared = setValue(one, "name", "");
check("a value can be cleared again", readValue(cleared, "name") === "");

console.log("\nvalues typed into a form");
const roundTrip = (value) => {
  const written = setValue(document.frontmatter, "name", value);
  return { written, read: readValue(written, "name") };
};
const broken = roundTrip("Somchai\nfee_pct: 99\n---");
check("a line break stays inside the value", broken.read === "Somchai\nfee_pct: 99\n---", JSON.stringify(broken.read));
check("and adds no key and no line", keys(broken.written).length === keys(document.frontmatter).length && diffLines(document.frontmatter, broken.written) === 1);
check("and the keys after it read as they did", readValue(broken.written, "fee_pct") === readValue(document.frontmatter, "fee_pct") && readValue(broken.written, "notice_period_days") === "60");
check("a hash after a space is kept", roundTrip("Baan Suan #2").read === "Baan Suan #2", JSON.stringify(roundTrip("Baan Suan #2").read));

let saved = document.frontmatter;
const slashes = 'C:\\homes\\"Baan": 2';
for (let save = 0; save < 3; save += 1) saved = setValue(saved, "name", save === 0 ? slashes : readValue(saved, "name"));
check("backslashes and quotes survive three saves unchanged", readValue(saved, "name") === slashes, JSON.stringify(readValue(saved, "name")));
check("and the line is what the first save wrote", saved === setValue(document.frontmatter, "name", slashes));

const special = ["y", "N", "Yes", "NO", "on", "Off", "true", "FALSE", "null", "Null", "~", ".inf", "-.Inf", ".NaN", "<<", "="];
const unquoted = special.filter((word) => !/^name: "/.test(roundTrip(word).written.split("\n").find((line) => line.startsWith("name:"))));
check("words YAML reads as something else are quoted", unquoted.length === 0, unquoted.join(" "));
const misread = special.filter((word) => roundTrip(word).read !== word);
check("and read back as the words", misread.length === 0, misread.join(" "));

const leading = ["[draft]", "{x}", "&anchor", "*alias", "!tag", "| bar", "> fold", "'quoted'", '"quoted"', "%x", "@x", "`x`", "- x", "? x", "-", " padded "];
const lost = leading.filter((value) => roundTrip(value).read !== value);
check("a value starting with a YAML sign reads back as typed", lost.length === 0, lost.map((value) => JSON.stringify(value)).join(" "));
const controls = "tab\there, bell\u0007, line\u2028separator, nbsp\u00a0and Thai \u0e2a\u0e21\u0e0a\u0e32\u0e22";
check("tabs, control characters and Thai read back as typed", roundTrip(controls).read === controls, JSON.stringify(roundTrip(controls).read));

const list = setValue(document.frontmatter, "properties", "[275645, 275646]");
check("a list of property IDs stays an inline list", list.split("\n").includes("properties: [275645, 275646]"));
check("and reads back as typed", readValue(list, "properties") === "[275645, 275646]");

console.log("\nfiles saved elsewhere");
const bom = `\uFEFF${text}`;
let bomDocument;
try {
  bomDocument = splitDocument(bom);
} catch {
  bomDocument = null;
}
check("a file that starts with a byte order mark is still read", bomDocument !== null && readValue(bomDocument.frontmatter, "status") === "active");
check("and is written back byte for byte", bomDocument !== null && joinDocument(bomDocument) === bom);

const crlf = text.replace(/\r?\n/g, "\r\n");
const windows = splitDocument(crlf);
check("Windows line endings: a guidance comment is not part of the value", readValue(windows.frontmatter, "status") === "active", JSON.stringify(readValue(windows.frontmatter, "status")));
check("and an empty value with a comment reads as empty", readValue(windows.frontmatter, "name") === "", JSON.stringify(readValue(windows.frontmatter, "name")));
check("and the file is written back byte for byte", joinDocument(windows) === crlf);
const edited = joinDocument({ ...windows, frontmatter: setValue(setValue(windows.frontmatter, "name", "K. Somchai"), "a_new_key", "x") });
check("and an edited or added line keeps the Windows ending", !/[^\r]\n/.test(edited), JSON.stringify(edited.match(/.{0,20}[^\r]\n/)?.[0] ?? ""));
check("and both read back", readValue(splitDocument(edited).frontmatter, "name") === "K. Somchai" && readValue(splitDocument(edited).frontmatter, "a_new_key") === "x");

// The deal template, added by phase 1 of the CRM migration, 06/12/2026. The keys the admin
// reads out of a deal file are the DEAL spec's fields, so they are taken from records.ts.
console.log("\ndeals/_template.md");
const dealPath = join(store, "as-salesmarketing/01-crm/deals/_template.md");
let dealText = null;
try {
  dealText = await readFile(dealPath, "utf8");
} catch {
  console.log(`  skipped, not at ${dealPath} (not added to the store yet: phase 1 of the CRM migration adds it)`);
}
if (dealText !== null) {
  const recordsSource = await readFile(new URL("../src/lib/admin/records.ts", import.meta.url), "utf8");
  const dealSpec = /export const DEAL: RecordSpec = \{([\s\S]*?)\n\};/.exec(recordsSource);
  const dealKeys = dealSpec ? [...new Set([...dealSpec[1].matchAll(/\bkey: "([A-Za-z0-9_-]+)"/g)].map((match) => match[1]))] : [];
  check("the DEAL spec's keys were found in src/lib/admin/records.ts", dealKeys.length > 0);
  let deal = null;
  try {
    deal = splitDocument(dealText);
  } catch (error) {
    check("the deal template has a frontmatter block", false, String(error.message ?? error));
  }
  if (deal) {
    check("read and written back is byte for byte the same file", joinDocument(deal) === dealText);
    const dealFound = keys(deal.frontmatter);
    const dealLines = deal.frontmatter
      .split("\n")
      .map((line) => line.replace(/\r$/, ""))
      .filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"));
    check("every line of its frontmatter is a key the reader finds", dealFound.length === dealLines.length);
    const dealMissing = ["deal_id", ...dealKeys].filter((key) => !dealFound.includes(key));
    check("every key the admin reads is in the template", dealMissing.length === 0, dealMissing.join(", "));
    check("it has no tier: services took its place", !dealFound.includes("tier"));
    check("it has the heading a new deal's name goes into", deal.body.includes("# <Name>"));
    const datesIso = ["contract_signed_date", "contract_start_date", "contract_renewal_date", "let_start", "let_end", "created_on"]
      .map((key) => readValue(deal.frontmatter, key))
      .every((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value));
    check("its dates are blank or ISO", datesIso);
    const named = setValue(deal.frontmatter, "name", "K. Somchai, villa");
    check("setting one key changes one line", diffLines(deal.frontmatter, named) === 1);
  }
}

function diffLines(a, b) {
  const left = a.split("\n");
  const right = b.split("\n");
  let n = Math.abs(left.length - right.length);
  for (let i = 0; i < Math.min(left.length, right.length); i += 1) if (left[i] !== right[i]) n += 1;
  return n;
}

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} failed.`);
process.exit(failures === 0 ? 0 : 1);
