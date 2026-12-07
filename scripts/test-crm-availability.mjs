/**
 * When a pool house is booked or free, read off property-availability.csv for one stay (Paul,
 * 07/12/2026: availability belongs to the house). Run with `npm run test:crm-availability`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("crm-availability", ["src/lib/admin/availability.ts"]);
const av = built.load("lib/admin/availability.js");
const { check, failures } = checker();

const today = "2026-12-07";
let n = 0;
const row = (over) => ({
  availability_id: `AV-${String(++n).padStart(4, "0")}`,
  property_id: "P-0015",
  from_date: "2026-12-07",
  to_date: "2026-12-31",
  state: "booked",
  source: "owner",
  channel: "LINE",
  told_on: "2026-12-06",
  recorded_by: "Paul",
  note: "",
  ...over,
});
const verdict = (entries, from = "2026-12-29", to = "2027-01-05", id = "P-0015") =>
  av.verdictFor(entries, id, from, to, today);

// Flukie: booked until 31/12, Laura from 29/12 to 05/01.
check("a booking overlapping any night makes the house booked", verdict([row({})]).state === "booked");
check("the reason names the range and who said it", verdict([row({})]).says.includes("31/12/2026") && verdict([row({})]).says.includes("owner, LINE"));
check("the check-out day is not a booked night", verdict([row({})], "2026-12-31", "2027-01-05").state === "unknown");
check("no answer at all is unknown", verdict([]).state === "unknown");
check("another house's answer does not count", verdict([row({})], "2026-12-29", "2027-01-05", "P-0016").state === "unknown");

// A day home119: booked 31/12 to 02/01 inside a longer stay.
check("a booking in the middle of the stay makes it booked", verdict([row({ from_date: "2026-12-31", to_date: "2027-01-02" })]).state === "booked");

// Free answers.
const free = (over) => row({ state: "free", from_date: "2026-12-20", to_date: "2027-01-10", ...over });
check("free for every night, told 6 days ago: free", verdict([free({ told_on: "2026-12-01" })]).state === "free");
check("free told 7 days ago is still current", verdict([free({ told_on: "2026-11-30" })]).state === "free");
check("free told 8 days ago: recheck", verdict([free({ told_on: "2026-11-29" })]).state === "recheck");
check("free for only part of the stay is unknown", verdict([free({ to_date: "2027-01-01" })]).state === "unknown");

// Newer answers win, night by night.
check("a newer free answer overrides an older booking", verdict([row({ told_on: "2026-12-01" }), free({ told_on: "2026-12-06" })]).state === "free");
check("a newer booking overrides an older free answer", verdict([free({ told_on: "2026-12-01" }), row({ told_on: "2026-12-06" })]).state === "booked");
check("on the same day, the later row wins", verdict([row({ told_on: "2026-12-06" }), free({ told_on: "2026-12-06" })]).state === "free");

// Unreadable rows count for nothing.
check("a row with a bad date is ignored", verdict([row({ from_date: "2026-13-01" })]).state === "unknown");
check("a row with an unknown state is ignored", verdict([row({ state: "maybe" })]).state === "unknown");

// Input rules.
const input = { property_id: "P-0015", from_date: "2026-12-07", to_date: "2026-12-31", state: "booked", source: "owner", channel: "LINE", told_on: "2026-12-06", note: "" };
const problem = (over) => av.availabilityInputProblem({ ...input, ...over }, today);
check("a good answer passes", problem({}) === null);
check("to before from is refused", problem({ to_date: "2026-12-01" }) !== null);
check("same day is refused: no night", problem({ to_date: "2026-12-07" }) !== null);
check("told in the future is refused", problem({ told_on: "2026-12-08" }) !== null);
check("an unknown channel is refused", problem({ channel: "pigeon" }) !== null);
check("a blank channel is allowed", problem({ channel: "" }) === null);
check("a non-pool id is refused", problem({ property_id: "275645" }) !== null);
check("state must be booked or free", problem({ state: "not available" }) !== null);
check("source defaults to owner from a request", av.availabilityInput({ property_id: "P-0015" }).source === "owner");

// Words.
check("past ranges are past", av.isPast(row({ to_date: "2026-12-07" }), today) && !av.isPast(row({}), today));
check("newest first", av.entriesOf([row({ told_on: "2026-11-01" }), row({ told_on: "2026-12-01" })], "P-0015")[0].told_on === "2026-12-01");

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
