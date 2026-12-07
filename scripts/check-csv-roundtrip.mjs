/**
 * Holds the CSV writer to the real CRM files.
 *
 * The admin edits rows in renter-leads.csv, leads.csv, property-pool.csv, partners.csv,
 * partner-registrations.csv, and from phase 1 of the CRM migration contacts.csv and
 * opportunities.csv, files that are also worked by hand and by Claude. The rule it has to keep is narrow and absolute: a cell
 * nobody edited comes back out byte for byte. So this reads each real file, writes it
 * straight back out and compares the bytes, then changes one cell and checks that the diff
 * is exactly that one cell.
 *
 * Then the same writer on small made-up files, each holding one thing a hand edit leaves
 * behind: a quotation mark inside a cell, a quote that is never closed, two rows with one id,
 * Windows line endings, quoted cells, a cell past the header, a file with no newline at the
 * end. The real files may hold none of these today, and the writer must not lose a row the
 * day one of them does.
 *
 * Reads only. Nothing here writes to the document store.
 *
 *   node scripts/check-csv-roundtrip.mjs [path-to-agentsiam-consulting]
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  parseCsv,
  formatCsv,
  updateCsvRow,
  appendCsvRow,
  csvColumn,
  linesOfId,
  nextId,
  scanCsv,
} from "../src/lib/admin/csv.ts";

const store =
  process.argv[2] ??
  process.env.CRM_LOCAL_PATH ??
  "/Users/paulb/code/agentsiam/agentsiam-consulting";

const FILES = [
  { path: "as-salesmarketing/01-crm/renter-leads.csv", idColumn: "lead_id", prefix: "G" },
  { path: "as-salesmarketing/01-crm/leads.csv", idColumn: "lead_id", prefix: "L" },
  { path: "as-salesmarketing/01-crm/property-pool.csv", idColumn: "property_id", prefix: "P" },
  { path: "as-salesmarketing/01-crm/partners.csv", idColumn: "partner_id", prefix: "PT" },
  {
    path: "as-salesmarketing/01-crm/partner-registrations.csv",
    idColumn: "registration_id",
    prefix: "RG",
  },
  // Added by phase 1 of the CRM migration, 06/12/2026. Code ships before the files, so a
  // store without them yet is said out loud and skipped, not failed.
  { path: "as-salesmarketing/01-crm/contacts.csv", idColumn: "contact_id", prefix: "CT", addedLater: true },
  { path: "as-salesmarketing/01-crm/opportunities.csv", idColumn: "opportunity_id", prefix: "O", addedLater: true },
  // Only ever appended to, from a pool house's page and the agent API.
  { path: "as-salesmarketing/01-crm/property-availability.csv", idColumn: "availability_id", prefix: "AV", addedLater: true },
];

let failures = 0;
const check = (name, condition, detail = "") => {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `\n        ${detail}` : ""}`);
  }
};

for (const file of FILES) {
  const full = join(store, file.path);
  let text;
  try {
    text = await readFile(full, "utf8");
  } catch {
    console.log(
      `\n${file.path}\n  skipped, not at ${full}` +
        (file.addedLater ? " (not added to the store yet: phase 1 of the CRM migration adds it)" : ""),
    );
    continue;
  }
  console.log(`\n${file.path}`);

  const rewritten = formatCsv(parseCsv(text), text.endsWith("\n"));
  const firstDifference = () => {
    for (let i = 0; i < Math.max(text.length, rewritten.length); i += 1) {
      if (text[i] !== rewritten[i]) {
        return `at byte ${i}: original ${JSON.stringify(text.slice(i - 20, i + 20))} became ${JSON.stringify(rewritten.slice(i - 20, i + 20))}`;
      }
    }
    return "lengths differ only at the end";
  };
  check("read and written back is byte for byte the same file", rewritten === text, rewritten === text ? "" : firstDifference());

  // A cell that goes on after its closing quotation mark is a hand edit to put right in the
  // file, not a fault in the writer: the admin refuses to save that one row and says why.
  for (const record of scanCsv(text).filter((each) => each.ragged.length > 0)) {
    console.log(`  note  line ${record.ragged[0]}: a quoted cell goes on after its closing mark, so the admin will not save this row`);
  }

  // A file with its header and no rows yet has nothing to edit, so the edit checks run on
  // one appended row: the writer is still held to the file's real header.
  let base = text;
  let ids = csvColumn(text, file.idColumn);
  if (ids.length === 0) {
    base = appendCsvRow(text, { [file.idColumn]: `${file.prefix}-0001` });
    ids = csvColumn(base, file.idColumn);
    console.log("  note  no rows yet, so the edit checks run on one appended row");
  }
  if (ids.length === 0) {
    check("has at least one row to edit", false, "no ids in the file");
    continue;
  }

  const header = parseCsv(base)[0];
  const target = ids[0];
  const column = header.find((name) => name !== file.idColumn && name !== "");
  const marker = 'edited, with a comma, a "quote" and a trailing space ';
  const edited = updateCsvRow(base, file.idColumn, target, { [column]: marker });

  const before = parseCsv(base);
  const after = parseCsv(edited);
  check("the edit keeps the row count", before.length === after.length);
  const changedCells = [];
  after.forEach((row, r) =>
    row.forEach((cell, c) => {
      if ((before[r]?.[c] ?? "") !== cell) changedCells.push(`${r}:${header[c]}`);
    }),
  );
  check(
    "exactly one cell changed",
    changedCells.length === 1,
    `changed: ${changedCells.join(", ") || "nothing"}`,
  );
  check(
    "the edited cell survives a round trip with its comma, quote and trailing space",
    after.find((row) => row[header.indexOf(file.idColumn)] === target)?.[header.indexOf(column)] ===
      marker,
  );

  const added = appendCsvRow(base, { [file.idColumn]: "Z-9999" });
  check("appending adds one row", parseCsv(added).length === before.length + 1);
  check(
    "an appended row has every column the header names",
    parseCsv(added).at(-1).length === header.length,
  );
  check("appending leaves the original rows untouched", added.startsWith(base));

  let refused = false;
  try {
    updateCsvRow(base, file.idColumn, target, { not_a_real_column: "x" });
  } catch {
    refused = true;
  }
  check("a column the header does not name is refused", refused);

  let missingRefused = false;
  try {
    updateCsvRow(base, file.idColumn, "NOPE-0000", { [column]: "x" });
  } catch {
    missingRefused = true;
  }
  check("updating an id that is not there is refused rather than appended", missingRefused);

  const next = nextId(ids, file.prefix);
  check(
    `nextId gives ${next}, which is not already taken`,
    !ids.includes(next) && /^[A-Z]+-\d{4,}$/.test(next),
  );
}

/** The message a call refuses with, or null when it does not refuse. */
const refusal = (run) => {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

console.log("\nmade-up files, each with one thing a hand edit leaves behind");

{
  // A quotation mark inside a cell that did not start with one is part of the text, as in a
  // spreadsheet. Read the other way, it opened a quoted cell that ran to the next quote and
  // took every row in between with it, and the next save wrote the file without them.
  const text = 'lead_id,name,notes\nL-0001,A,"x, y"\nL-0002,B,55" TV\nL-0003,C,plain\nL-0004,D,"q, r"\n';
  const rows = parseCsv(text);
  check("a quote inside a cell is read as text, and every row stays a row", rows.length === 5);
  check('the cell reads 55" TV', rows[2]?.[2] === '55" TV');
  const saved = updateCsvRow(text, "lead_id", "L-0003", { name: "C2" }, { file: "leads.csv" });
  check("a save after it keeps every row", parseCsv(saved).length === 5);
  check(
    "and leaves every other line byte for byte",
    saved === text.replace("L-0003,C,plain", "L-0003,C2,plain"),
  );
}

{
  // A cell that opens with a quote and never closes it on its line runs on into the rows
  // below. Saving would fold them into it for good, so the save is refused, naming the file,
  // the line the quote opens on, and the rows it swallows.
  const text = 'lead_id,name,notes\nL-0001,A,ok\nL-0002,B,"55 TV\nL-0003,C,plain\nL-0004,D,"q, r"\nL-0005,E,end\n';
  const own = refusal(() => updateCsvRow(text, "lead_id", "L-0002", { name: "B2" }, { file: "leads.csv" }));
  check(
    "saving the row whose quote runs on is refused, naming the file, the line and the rows inside",
    own !== null && own.includes("leads.csv") && own.includes("line 3") && own.includes("L-0003"),
    own ?? "it was written",
  );
  const hidden = refusal(() => updateCsvRow(text, "lead_id", "L-0003", { name: "C2" }, { file: "leads.csv" }));
  check(
    "saving a row the open quote swallowed is refused, naming where the quote opens",
    hidden !== null && hidden.includes("L-0003") && hidden.includes("line 4") && hidden.includes("line 3"),
    hidden ?? "it was written",
  );
  const other = updateCsvRow(text, "lead_id", "L-0005", { name: "E2" }, { file: "leads.csv" });
  check(
    "a row clear of it still saves, and the run-on text is left exactly as it was",
    other === text.replace("L-0005,E,end", "L-0005,E2,end"),
  );
}

{
  // A quotation mark typed at the start of a cell, with a quoted cell later on the line: the
  // later cell's opening mark closes the first, the cells between are read as one, and every
  // cell after sits a column early. A value written by column would land under the wrong
  // heading, so that row's save is refused, naming the line. The other rows still save.
  const text = 'lead_id,name,notes,next_action\nL-0001,A,ok,call\nL-0002,"Mike (55 TV),plain,"call, then email"\nL-0003,C,plain,visit\n';
  const own = refusal(() => updateCsvRow(text, "lead_id", "L-0002", { next_action: "x" }, { file: "leads.csv" }));
  check(
    "saving a row whose quoted cell closes early is refused, naming the file and the line",
    own !== null && own.includes("leads.csv") && own.includes("line 3") && own.includes("L-0002"),
    own ?? "it was written",
  );
  const other = updateCsvRow(text, "lead_id", "L-0003", { next_action: "y" }, { file: "leads.csv" });
  check(
    "a row clear of it still saves, and the misread row is left exactly as it was",
    other === text.replace("L-0003,C,plain,visit", "L-0003,C,plain,y"),
  );
  const quoted = 'lead_id,name,notes\nL-0001,"A, B","x"\r\nL-0002,"C",d';
  check(
    "a quoted cell followed by a comma, a line break or the end of the file is not taken for one",
    scanCsv(quoted).every((record) => record.ragged.length === 0),
  );
}

{
  // Two rows with one id: nothing can tell which the save means, so neither is written, and
  // the lines are named for whoever puts the file right.
  const text = "lead_id,name\nL-0001,A\nL-0002,B\nL-0001,C\n";
  const message = refusal(() => updateCsvRow(text, "lead_id", "L-0001", { name: "Z" }, { file: "leads.csv" }));
  check(
    "an id on two rows is refused, naming both lines",
    message !== null && message.includes("lines 2 and 4") && message.includes("leads.csv"),
    message ?? "it was written",
  );
  const lines = linesOfId(text, "lead_id", "L-0001");
  check("linesOfId finds both lines", lines.length === 2 && lines[0] === 2 && lines[1] === 4, JSON.stringify(lines));
}

{
  // Windows line endings, cells quoted that need not be, and a cell past the header: all are
  // the file's own, and a save to one row keeps them everywhere else and in that row.
  const text = 'lead_id,name,notes\r\n"L-0001","A","x"\r\nL-0002,B,c,extra\r\nL-0003,C,d\r\n';
  const saved = updateCsvRow(text, "lead_id", "L-0002", { name: "B2" });
  check(
    "a save keeps CRLF, the quoted row and the cell past the header",
    saved === text.replace("L-0002,B,c,extra", "L-0002,B2,c,extra"),
    JSON.stringify(saved),
  );
  const quoted = updateCsvRow(text, "lead_id", "L-0001", { notes: "y" });
  check("a cell that was quoted stays quoted", quoted.includes('"L-0001","A","y"\r\n'), JSON.stringify(quoted));
  const multiline = updateCsvRow(text, "lead_id", "L-0003", { notes: "one\r\ntwo" });
  check(
    "a line break inside a value is written as LF, inside quotes",
    multiline.includes('L-0003,C,"one\ntwo"\r\n'),
    JSON.stringify(multiline),
  );
  const appended = appendCsvRow(text, { lead_id: "L-0004", name: "D" }, { idColumn: "lead_id" });
  check("a row appended to a CRLF file ends in CRLF", appended === `${text}L-0004,D,\r\n`, JSON.stringify(appended));
}

{
  const text = "a,b\n1,2";
  check("a file with no newline at the end gains one before the new row", appendCsvRow(text, { a: "3", b: "4" }) === "a,b\n1,2\n3,4");
  check(
    "NUL is dropped from a value, so git never takes the file for binary",
    !updateCsvRow("a,b\n1,2\n", "a", "1", { b: "x\u0000y" }).includes("\u0000"),
  );
  check("a short row is padded to the column written", updateCsvRow("a,b,c\n1,2\n", "a", "1", { c: "x" }) === "a,b,c\n1,2,x\n");
  const open = 'lead_id,name,notes\nL-0001,A,"never closed';
  const message = refusal(() => appendCsvRow(open, { lead_id: "L-0002", name: "B" }, { idColumn: "lead_id", file: "leads.csv" }));
  check(
    "a row added after a quote that never closes is refused, naming its line",
    message !== null && message.includes("leads.csv") && message.includes("line 2"),
    message ?? "it was written",
  );
  check("nextId goes past 9999", nextId(["G-9999"], "G") === "G-10000");
}

console.log(
  failures === 0 ? "\nAll checks passed." : `\n${failures} check${failures === 1 ? "" : "s"} failed.`,
);
process.exit(failures === 0 ? 0 : 1);
