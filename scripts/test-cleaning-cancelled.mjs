/*
 * A clean somebody accepted and lost: that she is told, that it is kept, and what is not one.
 *
 *   npm run test:cleaning-cancelled
 *
 * Runs the app's own modules against a throwaway local store. It does not prove anything on a
 * screen, that the hourly job is called, or that LINE delivers anything: LINE is stood in for here.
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
process.env.LINE_CHANNEL_ACCESS_TOKEN = "test";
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
  writeFileSync(join(out, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      outDir: out, rootDir: join(repo, "src/lib"), module: "commonjs", moduleResolution: "node", target: "es2022",
      esModuleInterop: true, skipLibCheck: true, strict: true, types: ["node"],
      typeRoots: [join(repo, "node_modules/@types")], paths: { "@/*": [join(repo, "src/*")] },
    },
    files: [join(repo, "src/lib/cleaning/line.ts")],
  }));
  execFileSync("npx", ["tsc", "-p", join(out, "tsconfig.json")], { cwd: repo, stdio: "inherit" });
  const load = createRequire(join(out, "t.cjs"));
  const { acknowledge, syncCancelled, unseen } = load(join(out, "cleaning/cancelled.js"));
  const { acceptState, answerVisit, clearAnswer } = load(join(out, "cleaning/accept.js"));
  const { moveVisit, scheduleFor } = load(join(out, "cleaning/assign.js"));
  const { agreedShape } = load(join(out, "cleaning/accept.js"));
  const { before, pastVisits, recordHistory } = load(join(out, "cleaning/history.js"));
  const { moveWhen } = load(join(out, "cleaning/when.js"));
  const { addDays, todayInBangkok } = load(join(out, "cleaning/document.js"));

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

  // LINE, stood in for. Dates of its own: Paul moved a clean on A above.
  const C = addDays(today, 12);
  const D = addDays(today, 14);
  const { askedWords, tellCancelled, tellNew } = load(join(out, "cleaning/line.js"));
  const { set } = load(join(out, "cleaning/store.js"));
  const sent = [];
  let answer = () => new Response(JSON.stringify({ sentMessages: [{ id: "1" }] }), { status: 200 });
  globalThis.fetch = async (url, init) => {
    sent.push({ ...JSON.parse(init.body), key: init.headers["X-Line-Retry-Key"] });
    return answer();
  };
  const app = "https://example.test/cleaning";
  publish({ hom: [visit(C), visit(D)] });
  await yes("hom", C);
  await yes("hom", D);
  await recordHistory("hom", await visits("hom"), () => "Test House", today);
  check("nothing is sent while nothing is cancelled", [await tellCancelled("hom", app), sent.length], ["nothing", 0]);
  publish({ hom: [] });
  check("somebody not linked is not told", [await tellCancelled("hom", app), sent.length], ["unlinked", 0]);
  await set("cleaning:line:hom", JSON.stringify({ userId: "U1", name: "Hom", linkedAt: "x" }));
  answer = () => new Response(JSON.stringify({ message: "monthly limit" }), { status: 429 });
  check("a refusal is kept for the board", [await tellCancelled("hom", app), (await syncCancelled("hom"))[0].tellError], ["failed", "monthly limit"]);
  answer = () => new Response("{}", { status: 409 });
  check("one LINE had already taken counts as told", await tellCancelled("hom", app), "told");
  check("the retry carried the same key, and a UUID", [sent[0].key === sent[1].key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/.test(sent[0].key)], [true, true]);
  check("both cleans in one message, to her", [sent[1].to, sent[1].messages.length, sent[1].messages[0].text],
    ["U1", 1, `งานที่กดรับไว้นี้ถูกยกเลิกแล้ว กรุณากดรับทราบ\n\n- L${C} - 12.00, Test House\n- L${D} - 12.00, Test House\n\n${app}`]);
  check("and never twice", [await tellCancelled("hom", app), sent.length], ["nothing", 2]);
  check("being told is not acknowledging", unseen(await syncCancelled("hom")).length, 2);
  publish({ hom: [visit(C)] });
  await syncCancelled("hom");
  check("a clean that comes back after she was told is asked again", (await acceptState("hom", await visits("hom"))).waiting.has(slug(C)), true);

  // New work, and one reminder.
  const E = addDays(today, 20);
  const F = addDays(today, 21);
  const G = addDays(today, 22);
  const HOUR = 3600_000;
  const now = Date.now();
  const last = () => sent[sent.length - 1]?.messages[0].text;
  const good = () => new Response(JSON.stringify({ sentMessages: [{ id: "1" }] }), { status: 200 });
  answer = good;
  publish({ ivy: [visit(E), { ...visit(F), type: "midstay" }] });
  let n = sent.length;
  check("new: somebody not linked is not told", [await tellNew("ivy", app, now), sent.length - n], ["unlinked", 0]);
  check("new: the admin says why", (await askedWords("ivy"))(slug(E)), "no LINE linked");
  await set("cleaning:line:ivy", JSON.stringify({ userId: "U2", name: "Ivy", linkedAt: "x" }));
  answer = () => new Response(JSON.stringify({ message: "monthly limit" }), { status: 429 });
  check("new: a refusal is kept for the admin", [await tellNew("ivy", app, now), (await askedWords("ivy"))(slug(E))], ["failed", "LINE not sent: monthly limit"]);
  answer = good;
  check("new: told on the next run, under the same key", [await tellNew("ivy", app, now), sent.at(-1).key === sent.at(-2).key], ["told", true]);
  check("new: one message, every clean, and the guest staying", last(),
    `งานใหม่รอคำตอบ\n\n- L${E} - 12.00, Test House\n- L${F} - 12.00, Test House, มีแขกพักอยู่\n\n${app}`);
  n = sent.length;
  check("new: nothing more within the day", [await tellNew("ivy", app, now + 5 * HOUR), sent.length - n], ["nothing", 0]);
  await yes("ivy", E);
  publish({ ivy: [visit(E), { ...visit(F), type: "midstay" }, visit(G)] });
  check("new: a later clean goes alone", [await tellNew("ivy", app, now + 6 * HOUR), last().includes(`L${G}`), last().includes(`L${F}`)], ["told", true, false]);
  check("new: a day later, one reminder about what is unanswered", [await tellNew("ivy", app, now + 24 * HOUR), last().includes(`L${F}`), last().includes(`L${E}`), last().includes(`L${G}`)], ["told", true, false, false]);
  await tellNew("ivy", app, now + 30 * HOUR);
  n = sent.length;
  check("new: and only one", [await tellNew("ivy", app, now + 72 * HOUR), sent.length - n], ["nothing", 0]);
  check("new: every message had its own key", new Set(sent.slice(-4).map((one) => one.key)).size, 4);
  publish({ ivy: [visit(E), { ...visit(F), type: "midstay", note: "cot" }, visit(G)] });
  check("new: a clean that changed is asked about again", [await tellNew("ivy", app, now + 73 * HOUR), last().includes("cot")], ["told", true]);
  await answerVisit("ivy", await visits("ivy"), slug(F), "no");
  n = sent.length;
  check("new: one she turned down is left alone", [await tellNew("ivy", app, now + 200 * HOUR), sent.length - n], ["nothing", 0]);
  const start = Date.parse(`${E}T12:00:00+07:00`);
  publish({ joy: [visit(E)] });
  await set("cleaning:line:joy", JSON.stringify({ userId: "U3", name: "Joy", linkedAt: "x" }));
  check("new: nothing about a clean that has started", await tellNew("joy", app, start + 1000), "nothing");
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.log(`\n${ran - failures} passed, ${failures} failed`);
process.exit(failures || !ran ? 1 : 0);
