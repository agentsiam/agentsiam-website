/*
 * Drives the accept record against a real store, which here is a throwaway file.
 *
 *   npm run test:cleaning-accept
 *
 * **Why this file exists.** Paul, 18/11/2026: a new clean, and a clean that has moved, should
 * reach the cleaner as something to accept. What decides whether she is asked is a comparison,
 * and the comparison has two parts that are easy to get wrong in opposite directions. Too
 * strict and she is asked again every run for cleans she already took on, which teaches her to
 * tap without reading. Too loose and a clean that moved to another day counts as the one she
 * agreed to, which is the failure the whole flow exists to prevent.
 *
 * **What counts as the same clean** is the other half, and it changed on 19/11/2026. It was
 * the whole job line, which carries who else is on the clean, so the laundry run was put back
 * in front of Ting for an answer every time the cleaner beside her changed. Paul: moving the
 * cleaning between Da and Aun does not move Ting, and a clean Ting has accepted stands until
 * she cancels it. It is now the slug plus the two fields that say what the work is, the kind
 * of clean and anything asked for on it, and a record written the old way is still compared
 * the old way, which is the second-to-last check below.
 *
 * The case worth the most here is two houses on one day. `visitIdentity`, which the "changed
 * since you looked" marker uses, falls back to the date when a job has no booking id, so two
 * cleans on one date share an identity. Accepting the morning would have accepted the
 * afternoon. The accept record is keyed on the visit slug instead, and that is what the two
 * same-day checks below prove.
 *
 * **A declined clean leaves her screens and stays in the record**, which is the pair of facts
 * this file exists to keep true together. Paul, 18/11/2026: a clean she has rejected is not her
 * schedule. The record is the only thing that knows she said no, because the document still
 * carries that clean on every run until somebody changes the run, so filtering it out of what
 * is written back would bring it straight back as a question.
 *
 * **Both answers are a write to the same record**, which is the other half of what is easy to
 * get wrong. Paul, 18/11/2026: she has to be able to reject the new schedule as well. A clean
 * she declined must leave her waiting list, stay off her accepted list, and come back to
 * waiting if it then moves or gains a cot, because that is a different clean from the one she
 * said no to. And one clean carries one answer: declining and then accepting leaves her having
 * accepted, not both.
 *
 * It writes to a temporary file store, not to a mock, so `acceptState` and `answerVisit` run
 * exactly as they do in production and the record is read back the way the app reads it.
 *
 * **What it does not prove.** Anything about the screens: that the card appears, that the
 * button reaches the route, or that a refresh clears it. Those were checked by hand on a
 * phone-sized browser against the fixture.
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
const out = mkdtempSync(join(cache, "cleaning-accept-"));

// A store of its own, so a run cannot touch the fixture anybody is developing against, and
// cannot reach the real one whatever .env.local happens to say.
const documents = join(out, "documents.json");
writeFileSync(documents, JSON.stringify({ built_at: "2026-11-18T00:00:00Z", people: {} }));
process.env.CLEANING_LOCAL_PATH = documents;
process.env.KV_REST_API_URL = "";
process.env.KV_REST_API_TOKEN = "";
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";

try {
  execFileSync(
    "npx",
    [
      "tsc",
      "src/lib/cleaning/accept.ts",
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
const { acceptState, acceptedBy, answerVisit, clearAnswer, confirmFor, hidingDeclined, sameClean } = require(
  join(out, "accept.js"),
);

let failures = 0;
let ran = 0;

function check(name, actual, expected) {
  const ok = actual === expected;
  ran += 1;
  if (!ok) failures += 1;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}  (${String(actual)})`);
}

/** A visit as the published document carries one, with only the fields this touches. */
function visit(date, time, property, line) {
  return { date, time, property, line, type: null, booking: null, dayLabel: null, with: [], note: null };
}

const morning = visit("2026-11-19", "12.00", "275645", "พฤ 19 พย - 12.00 (ดา)");
const afternoon = visit("2026-11-19", "15.00", "999999", "พฤ 19 พย - 15.00 (ดา)");
const later = visit("2026-11-26", "12.00", "275645", "พฤ 26 พย - 12.00 (ดา)");
const all = [morning, afternoon, later];

const MORNING = "2026-11-19-1200-275645";
const AFTERNOON = "2026-11-19-1500-999999";
const LATER = "2026-11-26-1200-275645";

console.log("\nnothing is accepted until she accepts it");
let state = await acceptState("da", all);
check("all three are waiting", state.waiting.size, 3);
check("and none has a time against it", state.takenAt.size, 0);

console.log("\none tap, one clean");
check("the morning is taken", await answerVisit("da", all, MORNING, "yes"), true);
state = await acceptState("da", all);
check("the morning is no longer waiting", state.waiting.has(MORNING), false);
check("it carries when she took it", typeof state.takenAt.get(MORNING), "string");

console.log("\ntwo houses on one day, which is where a date key would have failed");
check("the afternoon is still waiting", state.waiting.has(AFTERNOON), true);
check("and the later clean too", state.waiting.has(LATER), true);
check("so two of three are waiting", state.waiting.size, 2);

console.log("\na clean that changes goes back to waiting");
const withCot = { ...morning, note: "เพิ่มเตียงเด็ก" };
state = await acceptState("da", [withCot, afternoon, later]);
check("a cot added to the clean asks her again", state.waiting.has(MORNING), true);
const asMidstay = { ...morning, type: "midstay" };
state = await acceptState("da", [asMidstay, afternoon, later]);
check("a turnover that became a mid-stay asks her again", state.waiting.has(MORNING), true);
state = await acceptState("da", all);
check("and the clean as she agreed to it does not", state.waiting.has(MORNING), false);

console.log("\nbut the colleague beside her is not the clean");
const withAun = { ...morning, line: "พฤ 19 พย - 12.00 (Ting) กับ อัน", with: [{ name: "อัน" }] };
state = await acceptState("da", [withAun, afternoon, later]);
check("the cleaner on the job changing does not ask her again", state.waiting.has(MORNING), false);
check("and it still counts as accepted", state.takenAt.has(MORNING), true);

console.log("\na clean that moves is a different clean");
const moved = visit("2026-11-20", "12.00", "275645", "ศ 20 พย - 12.00 (ดา)");
state = await acceptState("da", [moved, afternoon, later]);
check("the day it moved to is waiting", state.waiting.has("2026-11-20-1200-275645"), true);
check("and nothing else was taken with it", state.waiting.size, 3);

console.log("\nwhat a crafted post cannot do");
check("answer a slug that is not on her schedule", await answerVisit("da", all, LATER + "x", "yes"), false);
check("answer an empty slug", await answerVisit("da", all, "", "no"), false);

console.log("\nthe other answer");
check("the later clean is declined", await answerVisit("da", all, LATER, "no"), true);
state = await acceptState("da", all);
check("it is no longer waiting for an answer", state.waiting.has(LATER), false);
check("it does not count as accepted", state.takenAt.has(LATER), false);
check("and it carries when she declined it", typeof state.declinedAt.get(LATER), "string");

console.log("\nand it comes off her screens");
state = await acceptState("da", all);
check(
  "the clean she declined is not in what she is shown",
  hidingDeclined(all, state).some((one) => one.date === "2026-11-26"),
  false,
);
check("the other two still are", hidingDeclined(all, state).length, 2);
check(
  "and the record still holds it, which is what keeps it gone",
  state.declinedAt.has(LATER),
  true,
);

console.log("\na declined clean that moves is asked again");
const movedLater = visit("2026-11-27", "12.00", "275645", "ศ 27 พย - 12.00 (ดา)");
state = await acceptState("da", [morning, afternoon, movedLater]);
check("the day it moved to is waiting", state.waiting.has("2026-11-27-1200-275645"), true);
check("and nothing is declined any more", state.declinedAt.size, 0);

console.log("\none clean, one answer");
check("she changes her mind", await answerVisit("da", all, LATER, "yes"), true);
state = await acceptState("da", all);
check("it is accepted", state.takenAt.has(LATER), true);
check("and no longer declined", state.declinedAt.has(LATER), false);

console.log("\nasked again, which is the admin giving it back to her");
await answerVisit("da", all, MORNING, "no");
state = await acceptState("da", all);
check("she has turned the morning down", state.declinedAt.has(MORNING), true);
await clearAnswer("da", all, MORNING);
state = await acceptState("da", all);
check("her answer is forgotten", state.declinedAt.has(MORNING), false);
check("and it is waiting for one again", state.waiting.has(MORNING), true);
check("it is back in what she is shown", hidingDeclined(all, state).length, 3);
check("and nothing else was touched", state.takenAt.has(LATER), true);
await answerVisit("da", all, MORNING, "yes");

console.log("\na record written before all this still reads");
check(
  "an entry holding the old job line matches the clean it was written for",
  sameClean(morning.line, morning),
  true,
);
check(
  "and not one whose line has moved on",
  sameClean(morning.line, { ...morning, line: "พฤ 19 พย - 13.00 (ดา)" }),
  false,
);

console.log("\nthe record does not grow for ever");
await answerVisit("da", all, AFTERNOON, "yes");
await answerVisit("da", [later], LATER, "yes");
state = await acceptState("da", all);
check(
  "a clean that left the schedule is dropped on the next write",
  state.takenAt.has(MORNING) || state.takenAt.has(AFTERNOON),
  false,
);
check("and the one still on it is kept", state.takenAt.has(LATER), true);

console.log("\na yes she gave out loud, recorded by the admin");
const at = (one) => ({ date: one.date, time: one.time });
check("it is recorded", await confirmFor("ting", all, MORNING, "Paul", at(morning)), "ok");
state = await acceptState("ting", all);
check("she is no longer asked", state.waiting.has(MORNING), false);
check("it counts as accepted", state.takenAt.has(MORNING), true);
check("and says who recorded it", state.confirmedBy.get(MORNING), "Paul");
check("nothing else was answered for her", state.waiting.size, 2);
await answerVisit("ting", all, AFTERNOON, "yes");
state = await acceptState("ting", all);
check("it survives her next answer", state.confirmedBy.get(MORNING), "Paul");
check("her own yes carries no name", state.confirmedBy.has(AFTERNOON), false);
check("confirming over her own yes is fine", await confirmFor("ting", all, AFTERNOON, "Paul", at(afternoon)), "ok");
state = await acceptState("ting", all);
check("and leaves it hers", state.confirmedBy.has(AFTERNOON), false);
await answerVisit("ting", all, LATER, "no");
check("a clean she turned down is refused", await confirmFor("ting", all, LATER, "Paul", at(later)), "declined");
state = await acceptState("ting", all);
check("and stays turned down", state.declinedAt.has(LATER), true);
await clearAnswer("ting", all, LATER);
check("asked again first, it can be", await confirmFor("ting", all, LATER, "Paul", at(later)), "ok");
check("a clean that is not hers is refused", await confirmFor("ting", [later], MORNING, "Paul", at(morning)), "none");
const atOne = { ...morning, slug: MORNING, time: "13.00", movedTo: "2026-11-19 13.00" };
const hourMoved = [atOne, afternoon, later];
state = await acceptState("ting", hourMoved);
check("a new hour asks her again", state.waiting.has(MORNING), true);
check("a page showing the old hour is refused", await confirmFor("ting", hourMoved, MORNING, "Paul", at(morning)), "changed");
check("one showing the new hour is not", await confirmFor("ting", hourMoved, MORNING, "Paul", at(atOne)), "ok");
check("cancelling still sees the yes", (await acceptedBy("ting")).some((one) => one.slug === MORNING && one.time === "13.00"), true);
await clearAnswer("ting", hourMoved, MORNING);
state = await acceptState("ting", hourMoved);
check("asking her again undoes it", state.waiting.has(MORNING), true);

rmSync(out, { recursive: true, force: true });

console.log(`\n${ran - failures}/${ran} passed`);
if (failures > 0) process.exit(1);
