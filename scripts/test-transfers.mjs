/*
 * The airport transfers: what an invoice line becomes, what is refused, and what is kept.
 *
 *   npm run test:transfers
 *
 * Runs the app's own modules against a throwaway local store. The invoice wording is owned by
 * agentsiam-consulting's cleaning-schedule skill, so a change there changes the cases here.
 * It does not prove the live booking read, or anything on a screen.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const cache = join(repo, ".next", "test-transfers");
mkdirSync(cache, { recursive: true });
const out = mkdtempSync(join(cache, "run-"));
const local = join(out, "documents.json");
process.env.CLEANING_LOCAL_PATH = local;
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
  execFileSync("npx", ["tsc", "src/lib/transfers/details.ts", "--outDir", out, "--module", "commonjs",
    "--moduleResolution", "node", "--target", "es2022", "--esModuleInterop", "--skipLibCheck"],
    { cwd: repo, stdio: "inherit" });
  const require = createRequire(join(out, "test.cjs"));
  const { readTransfers } = require(join(out, "transfers", "lines.js"));
  const d = require(join(out, "transfers", "details.js"));

  const TODAY = "2026-12-16";
  const stay = (description, extra = {}, booking = {}) => ({
    id: 7, status: "confirmed", arrival: "2027-01-15", departure: "2027-01-20", firstName: "Test",
    lastName: "Guest", numAdult: 2, numChild: 0,
    invoiceItems: [{ id: 70, type: "charge", description: "[ROOMNAME1] [FIRSTNIGHT]", qty: 1, amount: 9 },
      { id: 71, type: "charge", description, qty: 1, amount: 0, ...extra }], ...booking });
  const read = (...args) => readTransfers([stay(...args)], TODAY);
  const shape = (r) => [r.transfers.map((t) => [t.id, t.way, t.date, t.charge]), r.unreadable.length];

  check("a free pickup", shape(read("Airport pickup, complimentary, 15/01/2027")), [[[71, "pickup", "2027-01-15", 0]], 0]);
  check("a paid drop-off, any capitals", shape(read("airport Drop-off, 20/01/2027", { amount: 500 })), [[[71, "drop-off", "2027-01-20", 500]], 0]);
  check("a night flight the day after checkout", shape(read("Airport drop-off, 21/01/2027"))[0].length, 1);
  check("a bare shuttle fee has no way and no date", shape(read("Shuttle fee", { amount: 500 })), [[[71, null, null, 500]], 0]);
  check("a clean is not a transfer", shape(read("Extra clean, no laundry, 16/01/2027")), [[], 0]);
  check("a cot is neither", shape(read("cot")), [[], 0]);
  for (const [why, ...args] of [["other wording", "Taxi from airport"], ["no such date", "Airport pickup, 31/02/2027"],
    ["free with a charge", "Airport pickup, complimentary, 15/01/2027", { amount: 500 }],
    ["far from arrival", "Airport pickup, 19/01/2027"], ["two trips on a line", "Airport pickup, 15/01/2027", { qty: 2 }]]) {
    check(`${why} is shown as unreadable, never dropped`, shape(read(...args)), [[], 1]);
  }
  check("a cancelled booking has none", shape(read("Airport pickup, 15/01/2027", {}, { status: "cancelled" })), [[], 0]);

  const pickup = read("Airport pickup, complimentary, 15/01/2027").transfers[0];
  const shuttle = read("Shuttle").transfers[0];
  const typed = { flight: "tg 102", time: "14:35", car: "sedan", driver: " Somchai ", phone: "081 234 5678" };
  const clean = d.cleanDetails(typed, pickup);
  check("details are tidied", [clean.flight, clean.driver], ["TG102", "Somchai"]);
  check("a line that says its day ignores a typed one", d.cleanDetails({ ...typed, way: "drop-off", date: "2027-01-20" }, pickup).date, "");
  for (const [what, bad] of [["flight", "hello"], ["time", "25:00"], ["phone", "call me"]]) {
    check(`a bad ${what} is refused`, typeof d.cleanDetails({ ...typed, [what]: bad }, pickup), "string");
  }
  check("a shuttle takes a way and a day", d.cleanDetails({ way: "pickup", date: "2027-01-15" }, shuttle).date, "2027-01-15");
  check("a shuttle day far from the stay is refused", typeof d.cleanDetails({ way: "pickup", date: "2027-01-19" }, shuttle), "string");

  check("nothing saved reads as empty", await d.readDetails(71), d.NO_DETAILS);
  await d.saveDetails(pickup, clean, TODAY);
  check("what was saved reads back", await d.readDetails(71), clean);
  const kept = JSON.parse(readFileSync(join(out, "documents.state.json"), "utf8"))["cleaning:transfer:71"];
  check("it is kept 30 days past checkout", Math.round((kept.expires - Date.now()) / 86_400_000), 65);
  check("no guest name is stored", kept.value.includes("Guest"), false);

  check("ready once everything is known", d.standing(pickup, clean, TODAY).missing, []);
  check("nothing known", d.standing(pickup, d.NO_DETAILS, TODAY).missing, ["flight number", "landing time", "driver"]);
  check("book now from three days before", [d.standing(pickup, d.NO_DETAILS, "2027-01-11").bookNow, d.standing(pickup, d.NO_DETAILS, "2027-01-12").bookNow], [false, true]);
  check("not once there is a driver", d.standing(pickup, clean, "2027-01-14").bookNow, false);
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.log(`\n${ran - failures} passed, ${failures} failed`);
process.exit(failures || !ran ? 1 : 0);
