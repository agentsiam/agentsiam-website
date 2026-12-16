/*
 * A clean somebody accepted and lost: that she is told, that it is kept, and what is not one.
 *
 *   npm run test:cleaning-cancelled
 *
 * Runs the app's own modules against a throwaway local store. It does not prove anything on a
 * screen, or that the nightly job is called.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "cleaning-cancelled-"));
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
  execFileSync("npx", ["tsc", "src/lib/cleaning/cancelled.ts", "--outDir", out, "--module", "commonjs",
    "--moduleResolution", "node", "--target", "es2022", "--esModuleInterop", "--skipLibCheck"],
    { cwd: repo, stdio: "inherit" });
  const load = createRequire(join(out, "t.cjs"));
  const { acknowledge, syncCancelled, unseen } = load(join(out, "cancelled.js"));
  const { acceptState, answerVisit, clearAnswer } = load(join(out, "accept.js"));
  const { moveVisit, scheduleFor } = load(join(out, "assign.js"));
  const { agreedShape } = load(join(out, "accept.js"));
  const { before, pastVisits, recordHistory } = load(join(out, "history.js"));
  const { moveWhen } = load(join(out, "when.js"));
  const { addDays, todayInBangkok } = load(join(out, "document.js"));

  const today = todayInBangkok();
  const A = addDays(today, 5);
  const B = addDays(today, 9);
  const visit = (date, time = "12.00") => ({
    date, time, type: "turnover", booking: "1", line: `x ${date}`, property: "1", day_label: `L${date}`, with: [], note: "",
  });
  const person = (key, visits, built) => ({
    key, name: key, lang: "th", role: "cleaning", title: "t", built_at: built,
    properties: [{ id: "1", name: "Test House" }], visits, contact: null, access: [], remarks: null,
  });
  const publish = (people, built = new Date().toISOString()) => writeFileSync(path, JSON.stringify({
    built_at: built, people: Object.fromEntries(Object.entries(people).map(([k, v]) => [k, person(k, v, built)])),
  }));
  const slug = (date, time = "1200") => `${date}-${time}-1`;
  const visits = async (who) => (await scheduleFor(who)).visits;
  const yes = async (who, date, time) => answerVisit(who, await visits(who), slug(date, time), "yes");
  const rows = async (who) => (await syncCancelled(who)).map((one) => [one.slug, one.seenAt !== null]);

  publish({ da: [visit(A), visit(B)], ting: [visit(A)] });
  await yes("da", A);
  await yes("ting", A);
  await recordHistory("da", await visits("da"), () => "Test House", today);
  check("nothing is cancelled while it is on her schedule", await rows("da"), []);

  publish({ da: [visit(B)], ting: [] });
  check("the cleaner is told", await rows("da"), [[slug(A), false]]);
  check("and so is the laundry person, with nothing left on her schedule", await rows("ting"), [[slug(A), false]]);
  const [row] = await syncCancelled("da");
  check("with the day, the hour and the house she knew it by", [row.date, row.time, row.label, row.house], [A, "12.00", `L${A}`, "Test House"]);
  await yes("da", B);
  check("answering something else does not lose it", await rows("da"), [[slug(A), false]]);
  check("it is not waiting to become a clean she did", (await pastVisits("da")).some((one) => one.slug === slug(A)), false);

  check("somebody else's clean cannot be acknowledged", await acknowledge("da", slug(B)), false);
  check("she acknowledges it", await acknowledge("da", slug(A)), true);
  check("twice is once", await acknowledge("da", slug(A)), true);
  check("it stays to be looked up", await rows("da"), [[slug(A), true]]);
  check("her colleague still has to", unseen(await syncCancelled("ting")).length, 1);

  publish({ da: [visit(A), visit(B)], ting: [visit(A)] });
  check("a clean that comes back is not cancelled", [await rows("da"), await rows("ting")], [[], []]);
  check("she is asked again, having let it go", (await acceptState("da", await visits("da"))).waiting.has(slug(A)), true);
  check("and her colleague, who had not, still has it", (await acceptState("ting", await visits("ting"))).takenAt.has(slug(A)), true);

  publish({ da: [visit(A)], ting: [visit(A)] });
  await acknowledge("da", slug(B));
  check("one nobody accepted goes quietly", (await rows("da")).some(([one]) => one === slug(A)), false);
  publish({ da: [], ting: [visit(A)] });
  check("even when it was on her screen", (await rows("da")).some(([one]) => one === slug(A)), false);
  writeFileSync(path, JSON.stringify({ built_at: "x", people: { aun: person("aun", [], "x") } }));
  check("a schedule that expired is not a month of cancellations", await rows("ting"), []);

  // Today: done, or cancelled.
  const early = new Date(Date.parse(`${today}T00:00:00+07:00`) - 3600_000).toISOString();
  const late = new Date(Date.parse(`${today}T23:30:00+07:00`)).toISOString();
  publish({ one: [visit(today)], two: [visit(today)] });
  await yes("one", today);
  await yes("two", today);
  publish({ one: [], two: [] }, late);
  check("a clean left out after its hour today was done", await rows("one"), []);
  publish({ one: [], two: [] }, early);
  check("one left out before its hour today was cancelled", await rows("two"), [[slug(today), false]]);

  // Paul gives a clean away, and moves one before it is cancelled.
  publish({ eve: [visit(A)], fay: [visit(B)] });
  await yes("eve", A);
  await moveVisit({ slug: slug(A), from: "eve", to: "fay", line: agreedShape((await visits("eve"))[0]) }, today);
  check("a clean given to somebody else is told the same way", await rows("eve"), [[slug(A), false]]);
  await clearAnswer("eve", () => visits("eve"), slug(A));
  check("and outlives her answer being tidied away", await rows("eve"), [[slug(A), false]]);

  publish({ gil: [visit(A)] });
  await moveWhen({ slug: slug(A), date: B, time: "15.00", shape: agreedShape(visit(A)), label: "" }, today);
  await yes("gil", A);
  publish({ gil: [] });
  const [late2] = await syncCancelled("gil");
  check("one Paul had moved is cancelled at the day she had agreed to", [late2?.date, late2?.time], [B, "15.00"]);
  check("nothing above became a past clean", before(await pastVisits("da"), addDays(B, 1)).some((one) => one.slug === slug(A)), false);
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.log(`\n${ran - failures} passed, ${failures} failed`);
process.exit(failures || !ran ? 1 : 0);
