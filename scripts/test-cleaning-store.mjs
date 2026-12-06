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
 * five tries checked seventeen wrong PINs when twenty came at once.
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

/** Each key's value and when it expires, in epoch ms or null for never. Strings only, which
 * is all the app stores. */
const data = new Map();
/** Every command run, as "NAME key", so a check can ask what was written after a failure. */
const log = [];
/** One-shot failures: { name, key, kind } where kind is "error" (the store answers with an
 * error) or "throw" (the request never arrives). Matched in order, each used once. */
let faults = [];
/** The most a command waits before it runs, in ms. Above zero, two requests interleave. */
let latency = 0;
/** Something to do just before or just after one chosen command runs, which is how a check
 * lands another request in the middle of this one: { when, name, key, act }, each used once.
 * The command waits for whatever `act` returns. */
let hooks = [];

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
  await hook("before", name, key);
  let result;
  try {
    result = run(command);
  } catch (error) {
    return { error: String(error.message) };
  }
  log.push(`${name} ${key}`);
  await hook("after", name, key);
  return { result };
}

async function hook(when, name, key) {
  const at = hooks.findIndex(
    (h) => h.when === when && h.name === name && (h.key === undefined || h.key === key),
  );
  if (at < 0) return;
  const [found] = hooks.splice(at, 1);
  await found.act();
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

function around(when, name, key, act) {
  hooks.push({ when, name, key, act });
}

function reset() {
  data.clear();
  log.length = 0;
  faults = [];
  hooks = [];
  latency = 0;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
const { acceptState, agreedShape, answerVisit, clearAnswer } = require(join(out, "accept.js"));
const { clearWhen, moveWhen, readWhenMoves } = require(join(out, "when.js"));
const { pastVisits, recordHistory } = require(join(out, "history.js"));
const {
  checkPin,
  createEnrolToken,
  listDevices,
  resolveDevice,
  revokeDevice,
  setDeviceLabel,
  setPin,
  spendEnrolToken,
} = require(join(out, "devices.js"));
const { MAX_COMMENTS, addComment } = require(join(out, "comments.js"));
const { sinceLastSeen } = require(join(out, "seen.js"));
const { CleaningStoreError, get, incr } = require(join(out, "store.js"));

/** How many PINs have been compared with a stored one. Every comparison derives a key, so
 * counting the derivations counts the guesses that were actually checked. */
let compared = 0;
const deriveBits = crypto.subtle.deriveBits.bind(crypto.subtle);
crypto.subtle.deriveBits = async (...args) => {
  compared += 1;
  return deriveBits(...args);
};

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
/** The slug a visit off a schedule is known by, which for a clean moved in time is the one it
 * was published under. */
const slugOf = (one) => one.slug ?? slug(one);

async function shapeOf(person, wanted) {
  const schedule = await scheduleFor(person);
  return agreedShape(schedule.visits.find((one) => slugOf(one) === wanted));
}

/** One job with a cleaner and a laundry run on it, and a second job that Ting shares with Da,
 * which is where Ting's document has Da's name and number. Every number is invented. */
const JOB = visit("2026-12-13", "12.00", "lotus", "อาทิตย์ 13 ธค");
const SHARED = visit("2026-12-14", "10.00", "lotus", "จันทร์ 14 ธค");
const X = slug(JOB);
const beside = (key, name, role, phone) => ({ key, name, role_label: role, phone });

function seedJob() {
  reset();
  put(
    "cleaning:note:aun",
    documentFor("aun", "อัน", "cleaning", [
      { ...JOB, with: [beside("ting", "ติ่ง", "ส่งผ้า:", "000 000 0003")] },
    ]),
  );
  put(
    "cleaning:note:da",
    documentFor("da", "ดา", "cleaning", [
      { ...SHARED, with: [beside("ting", "ติ่ง", "ส่งผ้า:", "000 000 0003")] },
    ]),
  );
  put(
    "cleaning:note:ting",
    documentFor("ting", "ติ่ง", "laundry", [
      { ...JOB, with: [beside("aun", "อัน", "ทำความสะอาด:", "000 000 0001")] },
      { ...SHARED, with: [beside("da", "ดา", "ทำความสะอาด:", "000 000 0002")] },
    ]),
  );
  put("cleaning:note:pa", documentFor("pa", "ป้า", "cleaning", [visit("2026-12-20", "09.00", "lotus", "อาทิตย์ 20 ธค")]));
}

const holdsJob = async (person) =>
  (await scheduleFor(person)).visits.filter((one) => slugOf(one) === X);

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
check("and the lock it was made under is let go", stored("cleaning:lock:assign"), null);
fail("GET", "cleaning:assign");
check("putting one back fails the same way", await outcome(clearMove(slug(AUN[0]), "aun", TODAY)), "store error");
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

/* -------------------------------------------------------------------------- *
 * The clean and the laundry run on one job are moved apart.
 * -------------------------------------------------------------------------- */

console.log("\nthe clean and the laundry run on one job, each given to somebody");
seedJob();
const aunsPart = await shapeOf("aun", X);
const tingsPart = await shapeOf("ting", X);
check("Aun's clean goes to Da", await moveVisit({ slug: X, from: "aun", to: "da", line: aunsPart }, TODAY), "ok");
check("then Ting's laundry run to Aun", await moveVisit({ slug: X, from: "ting", to: "aun", line: tingsPart }, TODAY), "ok");
// One move per slug kept only the second, so Aun had her clean back and Ting kept her run.
check("both moves are kept", (await readAssignments()).size, 2);
check("Da does the cleaning", (await holdsJob("da")).map((one) => one.givenBy).join(), "aun");
check("Aun does the laundry run, once", (await holdsJob("aun")).map((one) => one.givenBy).join(), "ting");
check("and Ting no longer has it", (await holdsJob("ting")).length, 0);
await clearMove(X, "ting", TODAY);
check("giving Ting's back gives her the run", (await holdsJob("ting")).length, 1);
check("and leaves the clean with Da", (await holdsJob("da")).length, 1);
check("so Aun has none of it", (await holdsJob("aun")).length, 0);

console.log("\nwho is named beside her on a job whose other part was given away");
const laundryRun = (await holdsJob("ting"))[0];
// It used to name Aun, with Aun's number, on a clean Da was doing.
check("Ting's run names Da, who cleans it now", laundryRun.with.map((one) => one.name).join(), "ดา");
check("with Da's number, from the job the two of them share", laundryRun.with[0].phone, "000 000 0002");
check("and the part is still the cleaning", laundryRun.with[0].roleLabel, "ทำความสะอาด:");
check("Da's copy names Ting beside her", (await holdsJob("da"))[0].with.map((one) => one.name).join(), "ติ่ง");

console.log("\none person never holds two parts of one job");
let arrived = 0;
const arriving = async () => {
  arrived += 1;
};
check(
  "Ting's run cannot go to Da, who cleans that job",
  await moveVisit({ slug: X, from: "ting", to: "da", line: tingsPart }, TODAY, arriving),
  "holds",
);
check(
  "nor to somebody with nothing published",
  await moveVisit({ slug: X, from: "ting", to: "nobody", line: tingsPart }, TODAY, arriving),
  "unpublished",
);
check("neither writes anything", (await readAssignments()).size, 1);
check("nor forgets anybody's answer", arrived, 0);
check("ป้า can take it", await moveVisit({ slug: X, from: "ting", to: "pa", line: tingsPart }, TODAY, arriving), "ok");
check("and the step for whoever it reaches runs once", arrived, 1);

console.log("\na row from the old record that gives a clean to the person it came from");
seedJob();
put("cleaning:assign", { moved: [[X, "aun", "aun", aunsPart, "2026-12-01T00:00:00.000Z"]] });
check("is read as no move", (await readAssignments()).size, 0);
check("so she has her clean", (await holdsJob("aun")).length, 1);

console.log("\na clean pushed forward past the day it was published for");
seedJob();
const PAST = visit("2026-12-05", "12.00", "lotus", "เสาร์ 5 ธค");
put("cleaning:note:aun", documentFor("aun", "อัน", "cleaning", [PAST]));
await moveWhen({ slug: slug(PAST), date: "2026-12-08", time: "11.00", shape: agreedShape(PAST), label: "" }, TODAY);
const pushed = await shapeOf("aun", slug(PAST));
// Pruned on the published date, this answered "ok" and stored nothing.
check("can be given to Da", await moveVisit({ slug: slug(PAST), from: "aun", to: "da", line: pushed }, TODAY), "ok");
check("and the move is kept", (await readAssignments()).size, 1);
await moveVisit({ slug: X, from: "ting", to: "pa", line: tingsPart }, TODAY);
check("through the next write of anything else", (await readAssignments()).size, 2);
check(
  "so Da has it, on the day it moved to",
  (await scheduleFor("da")).visits.find((one) => slugOf(one) === slug(PAST))?.date,
  "2026-12-08",
);

console.log("\nher answer and Paul giving the clean away, at the same moment");
for (const order of ["her answer first", "Paul's move first"]) {
  seedJob();
  const herVisits = async () => (await scheduleFor("aun")).visits;
  const daVisits = async () => (await scheduleFor("da")).visits;
  // What the admin route does: forget Da's answer as the clean reaches her, under the lock the
  // move is written under, then tidy away Aun's.
  const paul = async () => {
    await moveVisit({ slug: X, from: "aun", to: "da", line: aunsPart }, TODAY, () =>
      clearAnswer("da", daVisits, X),
    );
    await clearAnswer("aun", herVisits, X);
  };
  let moving = null;
  if (order === "Paul's move first") {
    // Her tap has taken her lock and not read her schedule yet when the move is written.
    around("after", "SET", "cleaning:lock:accept:aun", () => {
      moving = paul();
      return sleep(80);
    });
  }
  const told = await answerVisit("aun", herVisits, X, "yes");
  if (moving) await moving;
  else await paul();
  check(`${order}: she is told`, told, order === "her answer first");
  const kept = JSON.parse(stored("cleaning:accept:aun") ?? '{"taken":[]}');
  check(`${order}: her record holds no yes for a clean that is Da's`, kept.taken.some(([one]) => one === X), false);
  const da = await scheduleFor("da");
  check(`${order}: the clean is Da's, waiting for her`, (await acceptState("da", da.visits)).waiting.has(X), true);
}

/* -------------------------------------------------------------------------- *
 * Requests that arrive together each keep their change.
 * -------------------------------------------------------------------------- */

console.log("\nsix answers tapped at once");
seed();
const SIX = [5, 6, 7, 8, 9, 10].map((day) =>
  visit(`2026-12-${String(day + 10).padStart(2, "0")}`, "12.00", "lotus", `วัน ${day + 10}`),
);
latency = 20;
const tapped = await Promise.all(SIX.map((one) => answerVisit("mai", SIX, slug(one), "yes")));
latency = 0;
check("every one is told it was taken", tapped.every((one) => one === true), true);
// Each read the record, added its own row and wrote it all back: the record kept one or two.
check("and the record keeps all six", JSON.parse(stored("cleaning:accept:mai")).taken.length, 6);

console.log("\nPaul giving cleans away, four at once");
seed();
const shapes = await Promise.all(AUN.map((one) => shapeOf("aun", slug(one))));
latency = 20;
await Promise.all(
  AUN.map((one, at) => moveVisit({ slug: slug(one), from: "aun", to: "da", line: shapes[at] }, TODAY)),
);
latency = 0;
check("all four moves are kept", (await readAssignments()).size, 4);
check("and all four are on da's schedule", (await scheduleFor("da")).visits.length, DA.length + 4);

console.log("\nPaul moving cleans in time, four at once");
seed();
latency = 20;
await Promise.all(
  AUN.map((one, at) =>
    moveWhen({ slug: slug(one), date: one.date, time: `1${at}.30`, shape: agreedShape(one), label: "" }, TODAY),
  ),
);
latency = 0;
check("all four moves are kept", (await readWhenMoves()).size, 4);

console.log("\nher ledger, written from two phones at once");
seed();
await recordHistory("aun", [visit("2026-12-01", "12.00", "lotus", "อังคาร 1 ธค")], () => "Lotus House", "2026-12-01");
let otherPhone = null;
// Her second phone opens the app just after the first one has read the ledger.
around("after", "GET", "cleaning:history:aun", () => {
  otherPhone = recordHistory(
    "aun",
    [visit("2026-12-03", "12.00", "lotus", "พฤหัส 3 ธค")],
    () => "Lotus House",
    "2026-12-03",
  );
  return sleep(60);
});
await recordHistory("aun", [visit("2026-12-02", "12.00", "lotus", "พุธ 2 ธค")], () => "Lotus House", "2026-12-02");
await otherPhone;
check("the ledger holds all three days", (await pastVisits("aun")).length, 3);

console.log("\na thread five short of its cap, and fifteen comments at once");
seed();
const THREAD = "2026-12-20-1200-lotus";
for (let at = 0; at < MAX_COMMENTS - 5; at += 1) {
  const written = new Date(Date.UTC(2026, 11, 1, 0, 0, at)).toISOString();
  put(`cleaning:comment:${THREAD}:${Date.parse(written)}-seed${at}`, {
    at: written,
    by: "team",
    name: "ดา",
    body: `comment ${at}`,
    images: [],
    to: null,
  });
}
latency = 20;
const sent = await Promise.all(
  Array.from({ length: 15 }, (_, at) =>
    addComment(THREAD, { by: "agentsiam", name: "AgentSiam", body: `at once ${at}`, to: null }),
  ),
);
latency = 0;
check("five are stored", sent.filter((one) => one === "ok").length, 5);
check("ten are told the thread is full", sent.filter((one) => one === "full").length, 10);
// Counted apart from the write, the same fifteen left threads of 62 and 65.
check(
  "and the thread stops at the cap",
  [...data.keys()].filter((key) => key.startsWith(`cleaning:comment:${THREAD}:`)).length,
  MAX_COMMENTS,
);

console.log("\nfour phones enrolled at once");
seed();
await setPin("da", "4821");
const shared = await createEnrolToken("da");
latency = 20;
const enrolled = await Promise.all(
  ["one", "two", "three", "four"].map((agent) => spendEnrolToken(shared, "4821", agent)),
);
latency = 0;
check("all four are enrolled", enrolled.filter((one) => one.state === "ok").length, 4);
// Each read the index, added its own phone and wrote it back, so the last write won and the
// other phones opened the app from no screen Paul could revoke them on.
check("and Paul's screen lists all four", (await listDevices("da")).length, 4);

console.log("\nthe list tidying up while a phone is being enrolled");
seed();
await setPin("da", "4821");
const tidyLink = await createEnrolToken("da");
await spendEnrolToken(tidyLink, "4821", "first");
let listing = null;
// The list is opened between the enrolment's write of the index and its write of the record,
// the moment the new id is in the index and has no record yet, so it reads as a dead one.
around("after", "SET", "cleaning:devices:da", () => {
  listing = listDevices("da");
  return sleep(60);
});
const secondPhone = (await spendEnrolToken(tidyLink, "4821", "second")).device;
await listing;
check(
  "the new phone is still in the index after the tidy-up",
  JSON.parse(stored("cleaning:devices:da")).includes(secondPhone),
  true,
);
check("and both phones are listed", (await listDevices("da")).length, 2);

console.log("\na phone revoked while its last-seen time is being written");
seed();
await setPin("da", "4821");
const revoked = (await spendEnrolToken(await createEnrolToken("da"), "4821", "lost")).device;
const lost = JSON.parse(stored(`cleaning:device:${revoked}`));
put(`cleaning:device:${revoked}`, { ...lost, lastSeenAt: "2026-12-01T00:00:00.000Z" });
// Paul's revoke lands between the visit's read of the record and its write.
around("before", "SET", `cleaning:device:${revoked}`, () => revokeDevice("da", revoked));
check("the visit that was already let in is answered", (await resolveDevice("da", revoked))?.person, "da");
check("but the record is not written back", stored(`cleaning:device:${revoked}`), null);
check("so the phone stays revoked", await resolveDevice("da", revoked), null);

console.log("\na phone revoked while Paul is naming it");
seed();
await setPin("da", "4821");
const named = (await spendEnrolToken(await createEnrolToken("da"), "4821", "named")).device;
around("before", "SET", `cleaning:device:${named}`, () => revokeDevice("da", named));
check("the name is not saved", await setDeviceLabel("da", named, "kitchen phone"), false);
check("and the phone stays revoked", await resolveDevice("da", named), null);

console.log("\ntwenty wrong PINs at once from one phone");
seed();
await setPin("da", "4821");
const guessed = (await spendEnrolToken(await createEnrolToken("da"), "4821", "guessed")).device;
compared = 0;
latency = 20;
const guesses = await Promise.all(
  Array.from({ length: 20 }, (_, at) => checkPin("da", guessed, String(100000 + at))),
);
latency = 0;
// Each used to read the count, find it under five, and be checked.
check("five are checked", compared, 5);
check("four are told wrong", guesses.filter((one) => one === "wrong").length, 4);
check("and the rest are told the phone is locked", guesses.filter((one) => one === "locked").length, 16);
check("then the right PIN is refused too", await checkPin("da", guessed, "4821"), "locked");
check("without being checked", compared, 5);

console.log("\nPINs one at a time, which answer as they always did");
seed();
await setPin("da", "4821");
const careful = (await spendEnrolToken(await createEnrolToken("da"), "4821", "careful")).device;
const oneByOne = [];
for (let at = 0; at < 4; at += 1) oneByOne.push(await checkPin("da", careful, "1111"));
check("four wrong PINs are each told wrong", oneByOne.join(","), "wrong,wrong,wrong,wrong");
check("the right one after them opens the codes", await checkPin("da", careful, "4821"), "ok");
check("and clears the count", stored(`cleaning:pinfail:da:${careful}`), null);
for (let at = 0; at < 4; at += 1) await checkPin("da", careful, "1111");
check("the fifth wrong one locks the phone", await checkPin("da", careful, "1111"), "locked");
check("and the right one after it is refused", await checkPin("da", careful, "4821"), "locked");
seed();
check("with no PIN set, a try is not counted", await checkPin("da", careful, "4821"), "unset");
check("so no count is left behind", stored(`cleaning:pinfail:da:${careful}`), null);

console.log("\nposts with no PIN in them");
seed();
await setPin("da", "4821");
const blank = (await spendEnrolToken(await createEnrolToken("da"), "4821", "blank")).device;
const notPins = [];
for (const sent of ["", "12", "abcd", "123456789", "48 21", "4821\n"]) notPins.push(await checkPin("da", blank, sent));
check("anything that is not four to eight digits is told wrong", notPins.join(","), "wrong,wrong,wrong,wrong,wrong,wrong");
check("and is not counted", stored(`cleaning:pinfail:da:${blank}`), null);
check("so the right PIN after them still opens the codes", await checkPin("da", blank, "4821"), "ok");

console.log("\ntwelve wrong PINs at once against one enrolment link");
seed();
await setPin("ting", "5150");
const guessedLink = await createEnrolToken("ting");
compared = 0;
latency = 20;
const tries = await Promise.all(
  Array.from({ length: 12 }, (_, at) => spendEnrolToken(guessedLink, String(200000 + at), "guess")),
);
latency = 0;
check("five are checked", compared, 5);
check("four are told wrong", tries.filter((one) => one.state === "wrong").length, 4);
check("the rest find the link dead", tries.filter((one) => one.state === "dead").length, 8);
check("the link is gone", stored(`cleaning:enrol:${guessedLink}`), null);
check("so the right PIN no longer enrols a phone", (await spendEnrolToken(guessedLink, "5150", "late")).state, "dead");

console.log("\na counter always has a window");
for (const failing of ["EXPIRE", "SET"]) {
  seed();
  fail(failing, "cleaning:commentrate:aun");
  await outcome(incr("cleaning:commentrate:aun", 60));
  faults = [];
  await incr("cleaning:commentrate:aun", 60);
  check(
    `when the first count's ${failing} fails, the next count leaves it a window`,
    data.get("cleaning:commentrate:aun")?.expires !== null,
    true,
  );
}
seed();
// What the old code could leave behind: a counter past the limit with no window at all.
put("cleaning:commentrate:ting", "12");
check("a counter found with no window is counted on", await incr("cleaning:commentrate:ting", 60), 13);
const healed = data.get("cleaning:commentrate:ting")?.expires ?? null;
check("and given its window", healed !== null && healed - Date.now() <= 60_000, true);

console.log("\na lock nobody lets go of");
seed();
put("cleaning:lock:assign", "a request that never finished");
const stuck = Date.now();
check(
  "a move waits, then fails with a store error rather than writing without it",
  await outcome(moveVisit({ slug: slug(AUN[0]), from: "aun", to: "da", line: "x" }, TODAY)),
  "store error",
);
check("after waiting a few seconds", Date.now() - stuck >= 4000, true);
check("and nothing was moved", stored("cleaning:assign"), null);

rmSync(out, { recursive: true, force: true });

console.log(`\n${ran - failures}/${ran} passed`);
if (failures > 0) process.exit(1);
