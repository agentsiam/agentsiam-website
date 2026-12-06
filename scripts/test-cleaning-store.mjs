/*
 * Drives the cleaning app's store rules against an in-memory copy of the real store.
 *
 *   npm run test:cleaning-store
 *
 * **Why this file exists.** The other suites run the app against a file on this disk, which
 * answers every read and answers one request at a time. The real store does neither, and on
 * 06/12/2026 a stress test found what that hid. One read that failed was treated as "nothing
 * stored", and the write that followed it wiped every clean Paul had given away, every clean
 * he had moved in time, a cleaner's earlier answers and her past cleans, each time answering
 * "ok". Requests that arrived together overwrote each other's answers, and a PIN lockout of
 * five tries let nineteen through when they came at once.
 *
 * So this runs the same modules over the REST backend, with `fetch` answered by a small Redis
 * kept in memory here. It can fail one chosen command, or make every command take a little
 * while so that two requests interleave the way they do on the real store. Nothing leaves
 * this process: no network, no file outside the temporary folder this compiles into.
 *
 * Plain node and the local TypeScript compiler, like every suite beside it.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const repo = join(here, "..");
const cache = join(repo, "node_modules", ".cache");
mkdirSync(cache, { recursive: true });
const out = mkdtempSync(join(cache, "cleaning-store-"));

// The REST backend, pointed at a host that does not exist. `fetch` is replaced below, so no
// request can leave this process whatever the host says.
process.env.KV_REST_API_URL = "https://kv.test.invalid";
process.env.KV_REST_API_TOKEN = "test-token";
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";
process.env.CLEANING_LOCAL_PATH = "";

try {
  execFileSync(
    "npx",
    [
      "tsc",
      "src/lib/cleaning/assign.ts",
      "src/lib/cleaning/history.ts",
      "src/lib/cleaning/devices.ts",
      "src/lib/cleaning/comments.ts",
      "src/lib/cleaning/seen.ts",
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

/* -------------------------------------------------------------------------- *
 * The store, in memory.
 * -------------------------------------------------------------------------- */

/** key -> { value, expires }, expires in epoch ms or null. Strings only, which is all the
 * app stores. */
const data = new Map();
/** Every command run, as "NAME key", so a check can ask what was written after a failure. */
const log = [];
/** One-shot failures: { name, key, kind } where kind is "error" (the store answers with an
 * error) or "throw" (the request never arrives). Matched in order, each used once. */
let faults = [];
/** The most a command waits before it runs, in ms. Above zero, two requests interleave. */
let latency = 0;

function alive(key) {
  const entry = data.get(key);
  if (!entry) return null;
  if (entry.expires !== null && entry.expires <= Date.now()) {
    data.delete(key);
    return null;
  }
  return entry;
}

function glob(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`);
}

function run(command) {
  const [rawName, ...args] = command;
  const name = String(rawName).toUpperCase();
  const key = args.length > 0 ? String(args[0]) : "";
  if (name === "GET") return alive(key)?.value ?? null;
  if (name === "SET") {
    const value = String(args[1]);
    let nx = false;
    let xx = false;
    let ttl = null;
    for (let i = 2; i < args.length; i += 1) {
      const option = String(args[i]).toUpperCase();
      if (option === "NX") nx = true;
      else if (option === "XX") xx = true;
      else if (option === "EX") ttl = Number(args[(i += 1)]) * 1000;
      else if (option === "PX") ttl = Number(args[(i += 1)]);
      else throw new Error(`ERR syntax error in SET ${option}`);
    }
    const existing = alive(key);
    if (nx && existing) return null;
    if (xx && !existing) return null;
    data.set(key, { value, expires: ttl === null ? null : Date.now() + ttl });
    return "OK";
  }
  if (name === "DEL") {
    let gone = 0;
    for (const one of args) if (alive(String(one)) && data.delete(String(one))) gone += 1;
    return gone;
  }
  if (name === "INCR") {
    const entry = alive(key);
    const count = (entry ? Number(entry.value) : 0) + 1;
    data.set(key, { value: String(count), expires: entry ? entry.expires : null });
    return count;
  }
  if (name === "TTL") {
    const entry = alive(key);
    if (!entry) return -2;
    if (entry.expires === null) return -1;
    return Math.ceil((entry.expires - Date.now()) / 1000);
  }
  if (name === "EXPIRE") {
    const entry = alive(key);
    if (!entry) return 0;
    entry.expires = Date.now() + Number(args[1]) * 1000;
    return 1;
  }
  if (name === "SCAN") {
    const at = args.findIndex((one) => String(one).toUpperCase() === "MATCH");
    const pattern = at >= 0 ? glob(String(args[at + 1])) : /.*/;
    return ["0", [...data.keys()].filter((one) => alive(one) && pattern.test(one))];
  }
  throw new Error(`ERR unknown command ${name}`);
}

/** One command through the fault list, the delay and the store. */
async function one(command) {
  const name = String(command[0]).toUpperCase();
  const key = command.length > 1 ? String(command[1]) : "";
  const at = faults.findIndex((f) => f.name === name && (f.key === undefined || f.key === key));
  if (at >= 0) {
    const [fault] = faults.splice(at, 1);
    log.push(`FAILED ${name} ${key}`);
    if (fault.kind === "throw") return { thrown: true };
    return { error: "ERR injected failure" };
  }
  if (latency > 0) await new Promise((resolve) => setTimeout(resolve, Math.random() * latency));
  try {
    const result = run(command);
    log.push(`${name} ${key}`);
    return { result };
  } catch (error) {
    return { error: String(error.message) };
  }
}

function answer(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

globalThis.fetch = async (url, init) => {
  const path = new URL(String(url)).pathname;
  const payload = JSON.parse(init.body);
  if (path === "/pipeline") {
    const answers = [];
    for (const command of payload) {
      const result = await one(command);
      if (result.thrown) throw new TypeError("fetch failed");
      answers.push(result);
    }
    return answer(200, answers);
  }
  const result = await one(payload);
  if (result.thrown) throw new TypeError("fetch failed");
  return answer(result.error ? 400 : 200, result);
};

function fail(name, key, kind = "error") {
  faults.push({ name, key, kind });
}

function reset() {
  data.clear();
  log.length = 0;
  faults = [];
  latency = 0;
}

function put(key, value) {
  data.set(key, { value: typeof value === "string" ? value : JSON.stringify(value), expires: null });
}

function stored(key) {
  return alive(key)?.value ?? null;
}

/** Whether any command after the first failure wrote this key. */
function wroteAfterFailure(key) {
  const failed = log.findIndex((line) => line.startsWith("FAILED"));
  if (failed < 0) return false;
  return log.slice(failed + 1).some((line) => /^(SET|DEL) /.test(line) && line.endsWith(` ${key}`));
}

/* -------------------------------------------------------------------------- *
 * The modules, and a schedule to run them over.
 * -------------------------------------------------------------------------- */

const require = createRequire(join(out, "test.cjs"));
const { clearMove, moveVisit, readAssignments, scheduleFor } = require(join(out, "assign.js"));
const { agreedShape, answerVisit, clearAnswer } = require(join(out, "accept.js"));
const { clearWhen, moveWhen, readWhenMoves } = require(join(out, "when.js"));
const { pastVisits, recordHistory } = require(join(out, "history.js"));
const { createEnrolToken, listDevices, resolveDevice, setPin, spendEnrolToken } = require(
  join(out, "devices.js"),
);
const { sinceLastSeen } = require(join(out, "seen.js"));
const { CleaningStoreError, get } = require(join(out, "store.js"));

let failures = 0;
let ran = 0;

function check(name, actual, expected) {
  const ok = actual === expected;
  ran += 1;
  if (!ok) failures += 1;
  const shown = String(actual);
  console.log(`${ok ? "pass" : "FAIL"}  ${name}  (${shown.length > 60 ? `${shown.slice(0, 57)}...` : shown})`);
}

/** What a promise did: "ok", or the name of the error it threw. */
async function outcome(promise) {
  try {
    await promise;
    return "ok";
  } catch (error) {
    return error instanceof CleaningStoreError ? "store error" : `other error: ${error}`;
  }
}

const TODAY = "2026-12-06";

function visit(date, time, property, label, extra = {}) {
  return {
    date,
    time,
    type: "turnover",
    booking: null,
    property,
    day_label: label,
    with: [],
    note: "",
    line: `${label} - ${time}`,
    ...extra,
  };
}

function documentFor(key, name, role, visits) {
  return {
    key,
    name,
    lang: "th",
    role,
    title: "คิว",
    built_at: "2026-12-06T00:00:00Z",
    properties: [{ id: "lotus", name: "Lotus House", address: "1 Test Rd", map: null }],
    access: [],
    visits,
  };
}

const AUN = [
  visit("2026-12-10", "12.00", "lotus", "พฤหัส 10 ธค"),
  visit("2026-12-13", "12.00", "lotus", "อาทิตย์ 13 ธค"),
  visit("2026-12-15", "12.00", "lotus", "อังคาร 15 ธค"),
  visit("2026-12-17", "12.00", "lotus", "พฤหัส 17 ธค"),
];
const DA = [
  visit("2026-12-11", "10.00", "lotus", "ศุกร์ 11 ธค"),
  visit("2026-12-12", "10.00", "lotus", "เสาร์ 12 ธค"),
  visit("2026-12-14", "10.00", "lotus", "จันทร์ 14 ธค"),
];
const slug = (one) => `${one.date}-${one.time.replace(".", "")}-${one.property}`;

function seed() {
  reset();
  put("cleaning:note:aun", documentFor("aun", "อัน", "cleaning", AUN));
  put("cleaning:note:da", documentFor("da", "ดา", "cleaning", DA));
}

/** The shape a move of one of Aun's cleans is recorded against, as the admin route records it. */
async function shapeOf(person, wanted) {
  const schedule = await scheduleFor(person);
  return agreedShape(schedule.visits.find((one) => slug(one) === wanted));
}

/* -------------------------------------------------------------------------- *
 * A read that fails is never followed by a write.
 * -------------------------------------------------------------------------- */

console.log("\ngiving a clean away, when the read of the moves fails");
seed();
for (const one of AUN.slice(0, 3)) {
  await moveVisit({ slug: slug(one), from: "aun", to: "da", line: await shapeOf("aun", slug(one)) }, TODAY);
}
const threeMoves = stored("cleaning:assign");
check("three cleans are given away", (await readAssignments()).size, 3);
log.length = 0;
fail("GET", "cleaning:assign");
check(
  "the fourth fails with a store error",
  await outcome(moveVisit({ slug: slug(AUN[3]), from: "aun", to: "da", line: "x" }, TODAY)),
  "store error",
);
check("and nothing is written after the failed read", wroteAfterFailure("cleaning:assign"), false);
check("the three moves are untouched", stored("cleaning:assign"), threeMoves);
fail("GET", "cleaning:assign");
check("putting one back fails the same way", await outcome(clearMove(slug(AUN[0]), TODAY)), "store error");
check("and still nothing is lost", stored("cleaning:assign"), threeMoves);
fail("GET", "cleaning:assign", "throw");
check("a request that never arrives is a store error too", await outcome(readAssignments()), "store error");

console.log("\na record that is there and cannot be read is not an empty one");
put("cleaning:assign", "{not json");
check("reading it is an error", await outcome(readAssignments()), "store error");
check(
  "and giving a clean away does not write over it",
  await outcome(moveVisit({ slug: slug(AUN[0]), from: "aun", to: "da", line: "x" }, TODAY)),
  "store error",
);
check("the record is as it was", stored("cleaning:assign"), "{not json");

console.log("\nmoving a clean in time, when the read of the time moves fails");
seed();
for (const [at, one] of AUN.slice(0, 3).entries()) {
  await moveWhen(
    { slug: slug(one), date: one.date, time: `1${at}.30`, shape: agreedShape(one), label: "" },
    TODAY,
  );
}
const threeWhens = stored("cleaning:when");
check("three cleans are moved", (await readWhenMoves()).size, 3);
log.length = 0;
fail("GET", "cleaning:when");
check(
  "the fourth fails with a store error",
  await outcome(
    moveWhen({ slug: slug(AUN[3]), date: "2026-12-18", time: "11.00", shape: "x", label: "" }, TODAY),
  ),
  "store error",
);
check("and nothing is written after the failed read", wroteAfterFailure("cleaning:when"), false);
check("the three moves are untouched", stored("cleaning:when"), threeWhens);
fail("GET", "cleaning:when");
check("putting one back fails the same way", await outcome(clearWhen(slug(AUN[0]), TODAY)), "store error");
check("and still nothing is lost", stored("cleaning:when"), threeWhens);
fail("GET", "cleaning:when");
check("a schedule that cannot read them is an error, not the published hours", await outcome(scheduleFor("aun")), "store error");

console.log("\nher answer, when the read of her earlier answers fails");
seed();
for (const one of DA) await answerVisit("da", DA, slug(one), "yes");
const threeAnswers = stored("cleaning:accept:da");
log.length = 0;
fail("GET", "cleaning:accept:da");
check("a fourth answer fails with a store error", await outcome(answerVisit("da", DA, slug(DA[0]), "no")), "store error");
check("and nothing is written after the failed read", wroteAfterFailure("cleaning:accept:da"), false);
check("her three answers are untouched", stored("cleaning:accept:da"), threeAnswers);
fail("GET", "cleaning:accept:da");
check("Paul asking her again fails the same way", await outcome(clearAnswer("da", DA, slug(DA[0]))), "store error");
check("and still nothing is lost", stored("cleaning:accept:da"), threeAnswers);

console.log("\nher past cleans, when the read of the ledger fails");
seed();
const yesterday = visit("2026-12-05", "12.00", "lotus", "เสาร์ 5 ธค");
await recordHistory("aun", [yesterday, ...AUN], () => "Lotus House", "2026-12-05");
const ledger = stored("cleaning:history:aun");
check("the ledger holds yesterday", (await pastVisits("aun")).some((one) => one.date === "2026-12-05"), true);
log.length = 0;
fail("GET", "cleaning:history:aun");
check("folding today in fails with a store error", await outcome(recordHistory("aun", AUN, () => "Lotus House", TODAY)), "store error");
check("and nothing is written after the failed read", wroteAfterFailure("cleaning:history:aun"), false);
check("yesterday is still there", stored("cleaning:history:aun"), ledger);

console.log("\nher phones, when the read of the index fails");
seed();
await setPin("da", "4821");
const link = await createEnrolToken("da");
await spendEnrolToken(link, "4821", "first");
await spendEnrolToken(link, "4821", "second");
const twoPhones = stored("cleaning:devices:da");
check("two phones are enrolled", (await listDevices("da")).length, 2);
const recordsBefore = [...data.keys()].filter((key) => key.startsWith("cleaning:device:")).length;
log.length = 0;
fail("GET", "cleaning:devices:da");
check("a third fails with a store error", await outcome(spendEnrolToken(link, "4821", "third")), "store error");
check("the index is untouched", stored("cleaning:devices:da"), twoPhones);
check(
  "and no phone was enrolled that Paul's screen could not list",
  [...data.keys()].filter((key) => key.startsWith("cleaning:device:")).length,
  recordsBefore,
);

console.log("\na schedule never quietly drops a clean it could not read");
seed();
await moveVisit({ slug: slug(AUN[0]), from: "aun", to: "da", line: await shapeOf("aun", slug(AUN[0])) }, TODAY);
check("da has the clean given to her", (await scheduleFor("da")).visits.length, DA.length + 1);
fail("GET", "cleaning:note:aun");
// Da's own document is read first, then the moves, then the document of whoever gave her
// work. That last read failing was a clean gone from her screen as if it had never been hers.
check("the giver's document failing is an error", await outcome(scheduleFor("da")), "store error");
fail("GET", "cleaning:seen:da");
check("so is the read of what she last saw", await outcome(sinceLastSeen("da", DA)), "store error");
check("and a plain read reports the store, not a bug", await outcome((fail("GET", "x", "throw"), get("x"))), "store error");

/* -------------------------------------------------------------------------- *
 * A store that did not answer is not a revoked phone.
 * -------------------------------------------------------------------------- */

console.log("\nher phone, when the store does not answer");
seed();
await setPin("da", "4821");
const phone = (await spendEnrolToken(await createEnrolToken("da"), "4821", "phone")).device;
check("her phone resolves", (await resolveDevice("da", phone))?.person, "da");
fail("GET", `cleaning:device:${phone}`);
// The page that asked used to read null here as "revoked", send her to "ask Paul for a new
// link", and the service worker then wiped her saved schedule and door codes.
check("a failed read is a store error, never a revoked phone", await outcome(resolveDevice("da", phone)), "store error");
const record = JSON.parse(stored(`cleaning:device:${phone}`));
put(`cleaning:device:${phone}`, { ...record, lastSeenAt: "2026-12-01T00:00:00.000Z" });
fail("SET", `cleaning:device:${phone}`);
check(
  "a last-seen time that cannot be written does not refuse her",
  (await resolveDevice("da", phone))?.person,
  "da",
);

rmSync(out, { recursive: true, force: true });

console.log(`\n${ran - failures}/${ran} passed`);
if (failures > 0) process.exit(1);
