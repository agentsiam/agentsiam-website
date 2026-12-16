/*
 * The issue log: what is kept, for how long, and what a change may not touch.
 *
 *   npm run test:issues
 *
 * Runs the app's own module against a throwaway local store. It does not prove the photographs,
 * which need the real private store, or anything on a screen.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "test-issues-"));
process.env.CLEANING_LOCAL_PATH = join(out, "documents.json");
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
  execFileSync("npx", ["tsc", "src/lib/issues/issues.ts", "--outDir", out, "--module", "commonjs",
    "--moduleResolution", "node", "--target", "es2022", "--esModuleInterop", "--skipLibCheck"],
    { cwd: repo, stdio: "inherit" });
  const { addIssue, changeIssue, claimSource, cleanIssue, listIssues } = createRequire(join(out, "t.cjs"))(join(out, "issues", "issues.js"));
  const state = () => JSON.parse(readFileSync(join(out, "documents.state.json"), "utf8"));
  const typed = cleanIssue({ what: " Tap leaks ", where: "Kitchen", fixer: "", cost: "1,500" });

  check("what was typed is tidied", typed, { what: "Tap leaks", where: "Kitchen", fixer: "", cost: 1500 });
  check("an issue says what is wrong", typeof cleanIssue({ what: "  " }), "string");
  check("a cost is whole baht", typeof cleanIssue({ what: "x", cost: "about 500" }), "string");
  check("no cost is not zero", cleanIssue({ what: "x" }).cost, null);

  const a = await addIssue({ ...typed, property: 1, booking: 77, by: "paul", photos: ["issues/2026-12-16/a"] });
  const b = await addIssue({ ...typed, what: "Second on the same stay", property: 1, booking: 77, by: "nils" });
  await addIssue({ ...typed, what: "Empty house", property: 1, booking: null, by: "paul" });
  check("one stay holds several, and one can have no stay", (await listIssues()).map((i) => i.booking).sort(), [77, 77, null].sort());
  check("nothing in the log expires", Object.entries(state()).filter(([k, v]) => k.startsWith("guests:issue:") && v.expires).length, 0);
  check("the log is outside the prefix the wipe empties", Object.keys(state()).filter((k) => k.includes(a.id))[0].startsWith("cleaning:"), false);

  const closed = await changeIssue(a.id, { ...typed, fixer: "Plumber" }, true);
  check("closing keeps who, when, the stay and the photos", [closed.by, closed.at, closed.booking, closed.photos], [a.by, a.at, 77, a.photos]);
  check("a closed one sorts last", (await listIssues()).at(-1).id, a.id);
  check("saving again keeps the day it closed", (await changeIssue(a.id, typed, true)).closedAt, closed.closedAt);
  check("it can be reopened", (await changeIssue(a.id, typed, false)).closedAt, null);
  check("an unknown issue is not created", [await changeIssue("1234567890123-abcdef", typed, true), (await listIssues()).length], [null, 3]);
  check("a crafted id reaches no key", await changeIssue("../x", typed, true), null);
  check("one message is claimed once", [await claimSource("s:1"), await claimSource("s:1")], [true, false]);

  const broken = state();
  broken[`guests:issue:${b.id}`] = { value: "{}" };
  writeFileSync(join(out, "documents.state.json"), JSON.stringify(broken));
  check("one that cannot be read stops the list rather than vanishing", await listIssues().then(() => "listed", () => "refused"), "refused");
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.log(`\n${ran - failures} passed, ${failures} failed`);
process.exit(failures || !ran ? 1 : 0);
