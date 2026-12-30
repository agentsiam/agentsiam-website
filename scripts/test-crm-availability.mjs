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
const after = verdict([row({})], "2026-12-31", "2027-01-05");
check("the day a booking ends is free, and the owner is still asked", after.state === "free" && after.byOwner === false && after.says.includes("not confirmed by the owner"));
check("the last booked night is not free", verdict([row({})], "2026-12-30", "2027-01-05").state === "booked");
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
check("newest first", av.entriesOf([row({ told_on: "2026-11-01" }), row({ told_on: "2026-12-01" })], "P-0015")[0].told_on === "2026-12-01");

// One calendar per house.
const lines = (entries, day = today) =>
  av.periodsOf(entries, "P-0015", day).map((p) => `${p.kind} ${p.from} ${p.to}`).join(", ");
const airbnb = (from, to, read, told, over) =>
  row({
    from_date: from, to_date: to, source: "listing calendar", channel: "Airbnb", told_on: told,
    note: `Blocked on the Airbnb calendar: booked. ${av.readForStay(...read)}.`, ...over,
  });
check("a booking that ended today leaves the house free", lines([row({ from_date: "2026-11-01", to_date: "2026-12-07" })]) === "after 2026-12-07 ");
check("a booking that ended 8 days ago says nothing", lines([row({ from_date: "2026-11-01", to_date: "2026-11-29" })]) === "");
check("a listing's booking says nothing about after it", lines([airbnb("2026-12-07", "2026-12-20", ["2026-12-07", "2026-12-20"], "2026-12-06")]) === "booked 2026-12-07 2026-12-20");
check("the owner's free range that ended later stops it", lines([row({ to_date: "2026-12-10" }), free({ from_date: "2026-12-10", to_date: "2026-12-14" })]) === "booked 2026-12-07 2026-12-10, free 2026-12-10 2026-12-14");
check("a running booking starts from today", lines([row({ from_date: "2026-11-01", to_date: "2026-12-20" })]) === "booked 2026-12-07 2026-12-20, after 2026-12-20 ");
check("bookings that touch or overlap are one", lines([row({ to_date: "2026-12-20" }), row({ from_date: "2026-12-18", to_date: "2026-12-31" })]) === "booked 2026-12-07 2026-12-31, after 2026-12-31 ");
check("free inside a booking splits it", lines([row({ told_on: "2026-12-01" }), free({ from_date: "2026-12-10", to_date: "2026-12-12" })]) === "booked 2026-12-07 2026-12-10, free 2026-12-10 2026-12-12, booked 2026-12-12 2026-12-31, after 2026-12-31 ");
check("a gap between two bookings is free after the first", lines([row({ to_date: "2026-12-10" }), row({ from_date: "2026-12-12", to_date: "2026-12-14" })]) === "booked 2026-12-07 2026-12-10, after 2026-12-10 2026-12-12, booked 2026-12-12 2026-12-14, after 2026-12-14 ");
check("a check's unblocked nights read as free on the listing", lines([airbnb("2026-12-10", "2026-12-12", ["2026-12-07", "2026-12-20"], "2026-12-06")]) === "listing 2026-12-07 2026-12-10, booked 2026-12-10 2026-12-12, listing 2026-12-12 2026-12-20");
check("a booking gone at the next check stops counting", lines([
  airbnb("2026-12-10", "2026-12-12", ["2026-12-07", "2026-12-20"], "2026-12-05"),
  airbnb("2026-12-15", "2026-12-16", ["2026-12-07", "2026-12-20"], "2026-12-06"),
]) === "listing 2026-12-07 2026-12-15, booked 2026-12-15 2026-12-16, listing 2026-12-16 2026-12-20");
check("two checks on one day add up", lines([
  airbnb("2026-12-10", "2026-12-12", ["2026-12-07", "2026-12-14"], "2026-12-06"),
  airbnb("2026-12-15", "2026-12-20", ["2026-12-07", "2026-12-20"], "2026-12-06"),
]) === "listing 2026-12-07 2026-12-10, booked 2026-12-10 2026-12-12, listing 2026-12-12 2026-12-15, booked 2026-12-15 2026-12-20");
const stands = av.periodsOf([
  row({ to_date: "2026-12-20", told_on: "2026-12-01" }),
  free({ from_date: "2026-12-07", to_date: "2026-12-10", source: "listing calendar", channel: "Airbnb" }),
], "P-0015", today);
check("a free listing never undoes the owner's booking, and is marked", stands.length === 2 && stands[0].kind === "booked" && stands[0].listingOpen[0].to === "2026-12-10");
check("the owner's current free is kept over the listing's", lines([
  free({ from_date: "2026-12-07", to_date: "2026-12-10", told_on: "2026-12-05" }),
  free({ from_date: "2026-12-07", to_date: "2026-12-10", source: "listing calendar" }),
]) === "free 2026-12-07 2026-12-10");
check("a verdict names the whole booking, not one row of it", verdict([row({ to_date: "2026-12-31" }), row({ from_date: "2026-12-31", to_date: "2027-01-20" })]).says.includes("to 20/01/2027"));
check("free on the listing alone says the owner has not confirmed", verdict([free({ source: "listing calendar", channel: "Airbnb" })]).says.includes("not confirmed by the owner"));
check("the headline says where it stands and what is next", av.headline(av.periodsOf([row({})], "P-0015", today)) === "Booked, free from 31/12/2026, ask the owner");
check("no answer, no headline", av.headline([]) === "no current answer");

// Answers with no end.
const onwards = (over) => free({ from_date: "2026-12-31", to_date: "", ...over });
check("an answer with no end passes", problem({ to_date: "" }) === null);
check("a malformed end is still refused", problem({ to_date: "soon" }) !== null);
check("free onwards leaves the last period open", lines([row({}), onwards({})]) === "booked 2026-12-07 2026-12-31, free 2026-12-31 ");
check("free onwards covers a stay far ahead", verdict([onwards({})], "2027-06-01", "2027-07-01").state === "free");
check("free onwards goes stale like any free answer", verdict([onwards({ told_on: "2026-11-01" })], "2027-06-01", "2027-07-01").state === "recheck");
check("a newer booking cuts into it, and it runs on after", lines([onwards({ told_on: "2026-12-05" }), row({ from_date: "2027-01-10", to_date: "2027-01-20" })]) === "unknown 2026-12-07 2026-12-31, free 2026-12-31 2027-01-10, booked 2027-01-10 2027-01-20, free 2027-01-20 ");
const letOut = [row({ to_date: "" })];
check("booked with no end says so", verdict(letOut).says.includes("onwards") && av.headline(av.periodsOf(letOut, "P-0015", today)) === "Booked, no end date given");
check("a far start with no end still shows", lines([onwards({ from_date: "2027-06-01" })]) === "unknown 2026-12-07 2027-06-01, free 2027-06-01 ");

// The longest opening, for the pool list.
const opening = (entries) => av.longestOpening(av.periodsOf(entries, "P-0015", today));
check("the longest opening wins, not the first", opening([free({ from_date: "2026-12-08", to_date: "2026-12-10" }), free({ from_date: "2026-12-20", to_date: "2027-01-10" })]).from === "2026-12-20");
check("free nights of different kinds are one opening", opening([free({ from_date: "2026-12-20", to_date: "2026-12-25" }), free({ from_date: "2026-12-25", to_date: "2026-12-31", source: "listing calendar" })]).to === "2026-12-31");
check("an opening with no end beats any other", opening([free({ from_date: "2026-12-08", to_date: "2027-03-10" }), onwards({ from_date: "2027-04-01" })]).to === "");
check("a booked house opens when its booking ends", opening([row({})]).from === "2026-12-31");
check("a house booked with no end has no opening", opening([row({ to_date: "" })]) === null);

// Correcting an answer, and taking one back.
const wrong = row({ availability_id: "AV-9001", to_date: "2028-01-30" });
const right = row({ availability_id: "AV-9002", to_date: "2027-01-30", replaces: "AV-9001" });
const standing = (rows) => av.standingAnswers(rows);
const ids = (rows) => standing(rows).map((r) => r.availability_id).join(",");
check("a shorter correction ends the booking earlier", lines(standing([wrong, right])) === "booked 2026-12-07 2027-01-30, after 2027-01-30 ");
check("a correction told earlier than the wrong answer still counts", lines(standing([wrong, { ...right, told_on: "2026-11-01" }])) === "booked 2026-12-07 2027-01-30, after 2027-01-30 ");
const gone = { ...wrong, availability_id: "AV-9003", state: "withdrawn", replaces: "AV-9001" };
check("an answer taken back counts for nothing", ids([wrong, gone]) === "");
check("what it covered shows again once it is taken back", lines(standing([free({ availability_id: "AV-9000", told_on: "2026-12-01" }), { ...wrong, from_date: "2026-12-20", to_date: "2027-01-10" }, gone])) === "unknown 2026-12-07 2026-12-20, free 2026-12-20 2027-01-10");
check("a correction can be corrected", ids([wrong, right, { ...right, availability_id: "AV-9004", replaces: "AV-9002" }]) === "AV-9004");
check("taking a correction back does not bring the first answer back", ids([wrong, right, { ...gone, replaces: "AV-9002" }]) === "");
check("rows without the column all count", standing([row({}), row({})]).length === 2);
const fix = (over) => av.correctionProblem({ ...input, to_date: "2027-01-30", replaces: "AV-9001", ...over }, [wrong, row({ availability_id: "AV-9005", property_id: "P-0016" })]);
check("a correction of a standing answer passes", fix({}) === null);
check("a correction that changes nothing is refused", fix({ to_date: "2028-01-30" }) !== null);
check("another house's answer cannot be corrected here", fix({ replaces: "AV-9005" }) !== null);
check("an unknown answer cannot be corrected", fix({ replaces: "AV-9999" }) !== null);
check("an answer already corrected cannot be corrected again", av.correctionProblem({ ...input, replaces: "AV-9001" }, [wrong, right]) !== null);
check("withdrawn needs an answer to take back", problem({ state: "withdrawn" }) !== null && problem({ state: "withdrawn", replaces: "AV-9001" }) === null);

// A note never repeats a date.
for (const note of ["Free from 31/12", "booked to 30/01/2028, not 2027", "told 2026-12-26", "booked out till 9 Jan", "Available from 1st of Feb", "january 9 to 14th", "from January 11th onwards", "until 1 May"])
  check(`refused in a note: ${note}`, problem({ note }) !== null);
for (const note of ["", "property-pool-photos/P-0016/owner-replies/p-0016-2026-12-07-owner-reply-1.png", "https://www.airbnb.com/rooms/31216047?check_in=2027-01-02", "Reception open 24/7, 10% deposit holds it", "You may 2 guests extra", "7.5 baths, 1/2 board", "Only with a co-agent"])
  check(`allowed in a note: ${note || "nothing"}`, problem({ note }) === null);
check("the calendar check's own note is allowed", problem({ source: "listing calendar", note: `Blocked. ${av.readForStay("2026-12-07", "2026-12-20")}.` }) === null);
check("a correction with nothing changed and no note is refused", av.correctionProblem({ ...input, to_date: "2028-01-30", replaces: "AV-9001" }, [{ ...wrong, note: "old words" }]) !== null);

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
