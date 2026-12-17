/*
 * The month view of everybody's cleans: who is on it, where, and how they answered.
 *
 *   npm run test:cleaning-month
 *
 * Runs the app's own modules against a throwaway local store. It does not prove the drawing.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "cleaning-month-"));
const path = join(out, "documents.json");
process.env.CLEANING_LOCAL_PATH = path;
for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
  process.env[name] = "";
}
let failures = 0;
let ran = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  ran += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${ok ? "" : `\n      got ${JSON.stringify(actual)}`}`);
}
try {
  execFileSync("npx", ["tsc", "src/lib/cleaning/month.ts", "--outDir", out, "--module", "commonjs",
    "--moduleResolution", "node", "--target", "es2022", "--esModuleInterop", "--skipLibCheck"],
    { cwd: repo, stdio: "inherit" });
  const load = createRequire(join(out, "t.cjs"));
  const { monthBoard } = load(join(out, "month.js"));
  const { answerVisit, agreedShape } = load(join(out, "accept.js"));
  const { moveVisit, scheduleFor } = load(join(out, "assign.js"));
  const { addDays, addMonths, monthOf, todayInBangkok } = load(join(out, "document.js"));
  const { historyKey, set } = load(join(out, "store.js"));

  const today = todayInBangkok();
  const month = addMonths(monthOf(today), 2);
  const day = (n) => `${month}-${String(n).padStart(2, "0")}`;
  const visit = (date, property = "1", time = "12.00") => ({
    date, time, type: "turnover", booking: "1", line: `x ${date}`, property, day_label: `L${date}`, with: [], note: "",
  });
  const person = (key, role, visits) => ({
    key, name: key, lang: "th", role, title: "t", built_at: new Date().toISOString(),
    properties: [{ id: "1", name: "House A" }, { id: "2", name: "House B" }], visits, contact: null, access: [], remarks: null,
  });
  const publish = (da, ting, aun = []) => writeFileSync(path, JSON.stringify({ built_at: "x", people: {
    da: person("da", "cleaning", da), ting: person("ting", "laundry", ting), aun: person("aun", "cleaning", aun),
  } }));
  const brief = (board) => board.jobs.map((job) =>
    `${job.date.slice(8)} ${job.time} ${job.house}${job.cancelled ? " X" : ""}: ${job.seats.map((s) => `${s.person} ${s.status}`).join(", ")}`);
  const answer = async (who, slug, word) => answerVisit(who, (await scheduleFor(who)).visits, slug, word);

  publish([visit(day(3)), visit(day(9)), visit(day(9), "2", "9.00"), visit(addDays(today, 3))], [visit(day(3)), visit(day(9))]);
  await answer("da", `${day(3)}-1200-1`, "yes");
  await answer("da", `${day(9)}-1200-1`, "yes");
  await answer("ting", `${day(9)}-1200-1`, "no");
  check("everybody on one job, in order, and no other month", brief(await monthBoard(month)), [
    "03 12.00 House A: da accepted, ting waiting",
    "09 9.00 House B: da waiting",
    "09 12.00 House A: da accepted, ting declined",
  ]);
  check("one person", brief(await monthBoard(month, { person: "ting" })), ["03 12.00 House A: ting waiting", "09 12.00 House A: ting declined"]);
  check("one house", brief(await monthBoard(month, { house: "2" })), ["09 9.00 House B: da waiting"]);
  const filtered = await monthBoard(month, { person: "ting", house: "2" });
  check("the choices do not shrink with the filter", [filtered.people, filtered.houses.map((h) => h.name)], [["aun", "da", "ting"], ["House A", "House B"]]);
  check("how far the schedules reach", filtered.publishedUntil, day(9));

  await moveVisit({ slug: `${day(9)}-900-2`, from: "da", to: "aun", line: agreedShape((await scheduleFor("da")).visits.find((v) => v.property === "2")) }, today);
  check("a clean given away is under the person who has it", brief(await monthBoard(month, { house: "2" })), ["09 9.00 House B: aun waiting"]);

  publish([visit(day(9))], [visit(day(9))]);
  check("a cancelled clean is shown as cancelled, for who had accepted it", brief(await monthBoard(month))[0], "03 12.00 House A X: da cancelled");

  const gone = addDays(today, -40);
  await set(historyKey("da"), JSON.stringify({ done: [[`${gone}-1200-1`, gone, "L", "12.00", "House A"]] }));
  check("a past clean is there, and claims no answer", brief(await monthBoard(monthOf(gone))).slice(-1), [`${gone.slice(8)} 12.00 House A: da past`]);
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.log(`\n${ran - failures} passed, ${failures} failed`);
process.exit(failures || !ran ? 1 : 0);
