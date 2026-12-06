/*
 * Drives a clean moved to another date or hour against a real store, which here is a
 * throwaway file.
 *
 *   npm run test:cleaning-when
 *
 * **Why this file exists.** Paul, 20/11/2026: he wants to move a clean to a new date and
 * time; moving it asks him again who to assign it to; if the hour moved the laundry run has
 * to accept it again; and if the hour did not move, only the cleaner changed, so the laundry
 * run does not. Those are four rules about one record and they pull against each other, which
 * is what this file is for.
 *
 * **The hour was never in the accepted shape**, because it was in the slug, and a moved clean
 * keeps the slug it was published under. So the hour it moved to is what goes into the shape,
 * and only when there is one: every clean nobody has moved keeps the shape it already had, so
 * nobody is asked again for a change of format. That is the second and fourth rules together,
 * and the checks below are what hold them apart.
 *
 * **A move ends a standing assignment**, which is the third rule and is not written anywhere
 * as an instruction: it falls out of the shape carrying the hour, so a clean whose hour moved
 * is a different clean and goes back to whoever the skill published it to, waiting to be
 * given out again.
 *
 * The other half is what a move must not do. It must not change the slug, because the thread,
 * the answers and the ledger row all hang off it. It must not outlive the clean it was made
 * against: a cot added to that clean puts the hour back. And it must never print a Thai date
 * this app composed, so a clean moved to another day loses the published Thai day rather than
 * carrying one that names the wrong date.
 *
 * **What it does not prove.** Anything on a screen: that the control appears under a clean,
 * that the warning about the Thai date is readable, or that Paul's own screen refreshes.
 * /admin/cleaning is behind the admin passphrase and was not opened.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "..");
const cache = join(repo, "node_modules", ".cache");
mkdirSync(cache, { recursive: true });
const out = mkdtempSync(join(cache, "cleaning-when-"));

const DATE = "2026-12-16";
const MOVED = "2026-12-17";
const TODAY = "2026-11-20";
const SLUG = "2026-12-16-1200-275645";

/** One visit as a published document carries one. The Thai is the skill's own and is only
 * ever copied here, never composed. */
function visit(extra = {}) {
  return {
    date: DATE,
    time: "12.00",
    type: "turnover",
    booking: "B1",
    line: "พุธ 16 ธค - 12.00 (ดา)",
    property: "275645",
    day_label: "พุธ 16 ธค",
    with: [],
    note: null,
    ...extra,
  };
}

function documents(extra = {}) {
  return {
    built_at: "2026-11-20T00:00:00Z",
    people: {
      da: { key: "da", name: "ดา", lang: "th", role: "cleaning", title: "คิวทำความสะอาด", visits: [visit()] },
      ting: {
        key: "ting",
        name: "ติ๋ง",
        lang: "th",
        role: "laundry",
        title: "คิวส่งผ้า",
        visits: [visit({ line: "พุธ 16 ธค - 12.00 (ติ๋ง)" })],
      },
      aun: { key: "aun", name: "อัน", lang: "th", role: "cleaning", title: "คิวทำความสะอาด", visits: [] },
      ...extra,
    },
  };
}

const path = join(out, "documents.json");
writeFileSync(path, JSON.stringify(documents()));
process.env.CLEANING_LOCAL_PATH = path;
process.env.KV_REST_API_URL = "";
process.env.KV_REST_API_TOKEN = "";
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";

try {
  execFileSync(
    "npx",
    [
      "tsc",
      "src/lib/cleaning/assign.ts",
      "--outDir",
      out,
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "--target",
      "es2022",
      "--esModuleInterop",
      "--skipLibCheck",
    ],
    { cwd: repo, stdio: "inherit" },
  );
} catch {
  console.error("the modules did not compile, so nothing below was run");
  rmSync(out, { recursive: true, force: true });
  process.exit(1);
}

const require = createRequire(join(out, "test.cjs"));
const { clearMove, moveVisit, scheduleFor } = require(join(out, "assign.js"));
const { acceptState, agreedShape, answerVisit } = require(join(out, "accept.js"));
const { calendarDate, cleanDayLabel, cleanTime, clearWhen, moveWhen, readWhenMoves } = require(
  join(out, "when.js"),
);
const { WHEN_KEY, set } = require(join(out, "store.js"));
const { visitSlug } = require(join(out, "document.js"));
const { plainLine } = require(join(out, "english.js"));
const { thaiDate, wordsAgree } = require(join(out, "thai-date.js"));

/** The skill's own tables, copied from date_label in build_note.py: Monday first, January
 * first, no leading zero on the day and no year. */
const WORDS = {
  days: ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"],
  months: ["มค", "กพ", "มีค", "เมย", "พค", "มิย", "กค", "สค", "กย", "ตค", "พย", "ธค"],
};

let failures = 0;
let ran = 0;

function check(name, actual, expected) {
  const ok = actual === expected;
  ran += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}  (${String(actual)})`);
}

async function hers(person) {
  const document = await scheduleFor(person);
  return document?.visits ?? [];
}

async function waitingFor(person) {
  const visits = await hers(person);
  const state = await acceptState(person, visits);
  return state.waiting.size;
}

/**
 * Move the clean, the way the admin route does: from the screen of whoever holds it now, and
 * the shape stored is the published one rather than the one carrying the last move.
 */
async function move(date, time, person = "da", label = "") {
  const mine = await hers(person);
  const one = mine.find((v) => visitSlug(v) === SLUG);
  if (!one) throw new Error(`${person} has no ${SLUG} to move`);
  await moveWhen(
    { slug: SLUG, date, time, shape: agreedShape({ ...one, movedTo: undefined }), label },
    TODAY,
  );
}

console.log("\nthe hour comes from the document until somebody moves it");
check("da has the clean at noon", (await hers("da"))[0]?.time, "12.00");
check("so does ting, on the same slug", visitSlug((await hers("ting"))[0]), SLUG);
check("both accepted", await answerVisit("da", await hers("da"), SLUG, "yes"), true);
await answerVisit("ting", await hers("ting"), SLUG, "yes");
check("nothing is waiting", (await waitingFor("da")) + (await waitingFor("ting")), 0);

console.log("\nmoving the hour moves it for both of them, and asks both again");
await move(DATE, "15.00");
check("da reads the new hour", (await hers("da"))[0]?.time, "15.00");
check("ting reads it too", (await hers("ting"))[0]?.time, "15.00");
check("the slug did not move", visitSlug((await hers("da"))[0]), SLUG);
check("da is asked again", await waitingFor("da"), 1);
check("ting is asked again", await waitingFor("ting"), 1);
check("and her Thai day is still the skill's", (await hers("da"))[0]?.dayLabel, "พุธ 16 ธค");
check("the line reads the new hour", plainLine((await hers("da"))[0]), "พุธ 16 ธค - 15.00");

console.log("\nputting it back restores the hour and the answers with it");
await clearWhen(SLUG, TODAY);
check("da reads noon again", (await hers("da"))[0]?.time, "12.00");
check("nothing is waiting", (await waitingFor("da")) + (await waitingFor("ting")), 0);

console.log("\nchanging the cleaner alone leaves the laundry run's answer standing");
const mine = await hers("da");
await moveVisit({ slug: SLUG, from: "da", to: "aun", line: agreedShape(mine[0]) }, TODAY);
check("it left da", (await hers("da")).length, 0);
check("ting still has it", (await hers("ting")).length, 1);
check("and ting is not asked again", await waitingFor("ting"), 0);

console.log("\nmoving the hour ends the assignment, so Paul is asked who it goes to");
await move(DATE, "16.00", "aun");
check("it is back with da", (await hers("da")).length, 1);
check("at the moved hour", (await hers("da"))[0]?.time, "16.00");
check("aun does not have it", (await hers("aun")).length, 0);
check("and ting is asked again", await waitingFor("ting"), 1);

console.log("\nanother day drops the Thai date rather than printing the wrong one");
await move(MOVED, "09.00");
const moved = (await hers("da"))[0];
check("it lands on the new day", moved?.date, MOVED);
check("the slug is still the published one", visitSlug(moved), SLUG);
check("the Thai day is gone", moved?.dayLabel, null);
check("and the line is the hour alone", plainLine(moved), "09.00");

console.log("\nthe day Paul types is the day she reads, in his words exactly");
await move(MOVED, "09.00", "da", "  อังคาร 15 ธค  ");
const said = (await hers("da"))[0];
check("his words head the day", said?.dayLabel, "อังคาร 15 ธค");
check("and the line is built from them", plainLine(said), "อังคาร 15 ธค - 09.00");
check("ting reads the same day", (await hers("ting"))[0]?.dayLabel, "อังคาร 15 ธค");
check("the day is still the real one", said?.date, MOVED);

console.log("\ncorrecting the words does not put the clean back in front of anybody");
const beforeWords = await waitingFor("ting");
await move(MOVED, "09.00", "da", "อังคาร 15 ธันวาคม");
check("ting was waiting", beforeWords, 1);
check("and is waiting no differently", await waitingFor("ting"), 1);
await answerVisit("ting", await hers("ting"), SLUG, "yes");
check("once she answers she is done", await waitingFor("ting"), 0);
await move(MOVED, "09.00", "da", "อังคาร 15 ธค");
check("and rewording it again leaves her answer alone", await waitingFor("ting"), 0);

console.log("\nwhat he types is kept, not tidied");
check("ends trimmed", cleanDayLabel("  อังคาร 15 ธค "), "อังคาร 15 ธค");
check("his own spacing left alone", cleanDayLabel("อังคาร  15  ธค"), "อังคาร  15  ธค");
check("a line break is a space", cleanDayLabel("อังคาร\n15 ธค"), "อังคาร 15 ธค");
check("capped", cleanDayLabel("ก".repeat(60)).length, 40);
check("not a string is nothing", cleanDayLabel(null), "");

console.log("\na row written before the box existed still reads");
await set(WHEN_KEY, JSON.stringify({ moved: [[SLUG, MOVED, "11.00", "turnover\u0001", "2026-11-20T00:00:00Z"]] }));
const old = (await readWhenMoves()).get(SLUG);
check("it is kept", Boolean(old), true);
check("with no words on it", old?.label, "");
check("and the clean still moves", (await hers("da"))[0]?.time, "11.00");
check("reading the hour alone", plainLine((await hers("da"))[0]), "11.00");

console.log("\na second move works, which it would not if the shape carried the first");
await move(MOVED, "10.00");
check("the hour moved again", (await hers("da"))[0]?.time, "10.00");

console.log("\na clean that changes puts the hour back");
writeFileSync(
  path,
  JSON.stringify(
    documents({
      da: { key: "da", name: "ดา", lang: "th", role: "cleaning", title: "คิวทำความสะอาด", visits: [visit({ note: "เพิ่มเตียงเด็ก" })] },
    }),
  ),
);
check("the move lapsed", (await hers("da"))[0]?.time, "12.00");
check("and the day came back with it", (await hers("da"))[0]?.date, DATE);
writeFileSync(path, JSON.stringify(documents()));

console.log("\nan hour is read the way a person types it and written the way a document does");
check("with a colon", cleanTime("15:30"), "15.30");
check("with nothing", cleanTime("1530"), "15.30");
check("with a dot", cleanTime("09.00"), "09.00");
check("twenty five o'clock is not an hour", cleanTime("25.00"), null);
check("nor is half of one", cleanTime("15"), null);

console.log("\na move for a clean that has been and gone is pruned");
await moveWhen({ slug: "2026-01-01-1200-275645", date: "2026-01-02", time: "09.00", shape: "x" }, TODAY);
check("it is not kept", (await readWhenMoves()).has("2026-01-01-1200-275645"), false);
check("and the live one still is", (await readWhenMoves()).has(SLUG), true);

console.log("\na day that is not on the calendar is not a day to move to");
check("the thirty second of December", calendarDate("2026-12-32"), null);
check("the thirteenth month", calendarDate("2026-13-01"), null);
check("the tester's far future", calendarDate("9999-99-99"), null);
check("the twenty ninth of February in a year without one", calendarDate("2026-02-29"), null);
check("and in a year with one", calendarDate("2028-02-29"), "2028-02-29");
check("an ordinary day", calendarDate(MOVED), MOVED);
check("not a string is nothing", calendarDate(20261217), null);

console.log("\na move stored to such a day before 06/12/2026 is read as no move");
// The shape is the clean's own, so the row would apply if it were read: a row that did not
// match the clean would pass this check whatever the reader did.
const before = (await hers("da")).find((one) => visitSlug(one) === SLUG);
const shape = agreedShape({ ...before, movedTo: undefined });
// The clean given to aun earlier was given at its published hour, so with the hour back that
// would stand again and the clean would be hers. Cleared, so the clean stays on da's screen.
await clearMove(SLUG, "da", TODAY);
await set(
  WHEN_KEY,
  JSON.stringify({
    moved: [
      [SLUG, "9999-99-99", "10.00", shape, "2026-11-20T00:00:00Z", ""],
      ["2026-12-20-1200-275645", "2026-12-21", "25.00", "x", "2026-11-20T00:00:00Z", ""],
      ["2026-12-22-1200-275645", "2026-12-23", "09.00", "x", "2026-11-20T00:00:00Z", ""],
    ],
  }),
);
check("the impossible day is not read", (await readWhenMoves()).has(SLUG), false);
check("so the clean is at its published hour", (await hers("da"))[0]?.time, "12.00");
check("on its published day", (await hers("da"))[0]?.date, DATE);
check("an hour that is not one is not read either", (await readWhenMoves()).has("2026-12-20-1200-275645"), false);
check("a sound row beside them still is", (await readWhenMoves()).has("2026-12-22-1200-275645"), true);
await move(MOVED, "10.00");
check("and moving it again works", (await hers("da"))[0]?.time, "10.00");

console.log("\nwith the run's own words published, nobody types a date");
function withWords(words) {
  const one = (key, line) => ({
    key,
    name: key,
    lang: "th",
    role: key === "ting" ? "laundry" : "cleaning",
    title: "คิว",
    visits: [visit({ line })],
    day_words: words,
  });
  return {
    built_at: "2026-11-20T00:00:00Z",
    people: {
      da: one("da", "พุธ 16 ธค - 12.00 (ดา)"),
      ting: one("ting", "พุธ 16 ธค - 12.00 (ติ๋ง)"),
      aun: { key: "aun", name: "aun", lang: "th", role: "cleaning", title: "คิว", visits: [], day_words: words },
    },
  };
}

writeFileSync(path, JSON.stringify(withWords(WORDS)));
// Both overrides cleared, so this section starts from the published clean. Putting the hour
// back on its own would revive the assignment made earlier: that was held against the shape
// without a moved hour in it, and restoring the hour restores the shape.
await clearWhen(SLUG, TODAY);
await clearMove(SLUG, "da", TODAY);
await move(MOVED, "09.00");
const spoken = (await hers("da"))[0];
check("the new day is said in Thai", spoken?.dayLabel, "พฤหัส 17 ธค");
check("and the line is built from it", plainLine(spoken), "พฤหัส 17 ธค - 09.00");
check("ting reads the same", (await hers("ting"))[0]?.dayLabel, "พฤหัส 17 ธค");

console.log("\nwhat Paul types still wins, because he typed it on purpose");
await move(MOVED, "09.00", "da", "วันพฤหัสหน้า");
check("his words stand", (await hers("da"))[0]?.dayLabel, "วันพฤหัสหน้า");

console.log("\nwords that disagree with the run's own labels are not used");
// The word corrupted is Wednesday, which is the day this document's own published label
// names, so composing that label is what catches it. Corrupting a word no label exercises
// would prove nothing, which is the point of checking against the labels rather than a list.
writeFileSync(
  path,
  JSON.stringify(
    withWords({ ...WORDS, days: WORDS.days.map((d, i) => (i === 2 ? "ไม่ใช่" : d)) }),
  ),
);
await move(MOVED, "09.00");
check("nothing is composed", (await hers("da"))[0]?.dayLabel, null);
check("and the hour stands alone", plainLine((await hers("da"))[0]), "09.00");

console.log("\nthe composer itself, against the script's own examples");
check("the script's docstring example", thaiDate("2026-08-05", WORDS), "พุธ 5 สค");
check("no leading zero on the day", thaiDate("2026-12-05", WORDS), "เสาร์ 5 ธค");
check("a Sunday, which is last in the table", thaiDate("2026-12-20", WORDS), "อาทิตย์ 20 ธค");
check("the published label for the 16th", thaiDate("2026-12-16", WORDS), "พุธ 16 ธค");
check("a date that will not parse", thaiDate("not-a-date", WORDS), null);
check("agreement with a real label", wordsAgree([{ date: DATE, dayLabel: "พุธ 16 ธค" }], WORDS), true);
check("disagreement with a wrong one", wordsAgree([{ date: DATE, dayLabel: "x" }], WORDS), false);
check("a visit with no label says nothing either way", wordsAgree([{ date: DATE, dayLabel: null }], WORDS), true);

rmSync(out, { recursive: true, force: true });
console.log(`\n${ran - failures}/${ran} passed`);
process.exit(failures === 0 ? 0 : 1);
