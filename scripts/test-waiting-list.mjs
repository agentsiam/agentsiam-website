/**
 * The one list of what waits for a colleague: what Guest Service Agent may send, what is kept, and
 * what each source puts on Guest Service's Today. Made-up bookings; nothing leaves this process.
 *
 *   npm run test:waiting-list
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, compile } from "./crm-test-compile.mjs";

const store = mkdtempSync(join(tmpdir(), "waiting-list-"));
Object.assign(process.env, {
  CLEANING_LOCAL_PATH: join(store, "documents.json"), WA_BRIDGE_SECRET: "test-secret",
  KV_REST_API_URL: "", KV_REST_API_TOKEN: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
});
writeFileSync(process.env.CLEANING_LOCAL_PATH, "{}");
const built = compile("waiting-list-test", ["src/lib/admin/waiting-list.ts", "src/app/api/guest-waiting/route.ts"], { images: true, strict: true });
const { stayStage, waitingList } = built.load("lib/admin/waiting-list.js");
const { cleanWaits, readWaits, saveWaits } = built.load("lib/guest-waiting.js");
const { PUT } = built.load("app/api/guest-waiting/route.js");
const { check, failures } = checker();

const ask = { booking: 77, job: "TM30", what: "Say the guest has arrived and the filing may be saved." };

console.log("\nwhat the agent may send");
check("a whole list is taken", cleanWaits([ask, { job: "Not a guest yet", what: "Pass it on", urgent: true }]).length === 2);
check("nothing waiting is a list too", cleanWaits([]).length === 0);
check("no list is refused, so nothing is cleared by mistake", typeof cleanWaits(undefined) === "string");
check("a passport number is refused", /passport/.test(cleanWaits([{ ...ask, what: "Passport AB1234567 is unclear" }])));
check("a booking is a number", typeof cleanWaits([{ ...ask, booking: "77" }]) === "string");

console.log("\nthe route and the store");
const send = (body, secret = "test-secret") =>
  PUT(new Request("http://localhost/api/guest-waiting", { method: "PUT", headers: { Authorization: `Bearer ${secret}` }, body: JSON.stringify(body) }));
check("the wrong secret opens nothing", (await send({ items: [ask] }, "other")).status === 401 && (await readWaits()) === null);
check("a bad list keeps the last one", (await send({ items: [ask] })).status === 200 && (await send({ items: "x" })).status === 400 && (await readWaits()).items.length === 1);
const first = await saveWaits(cleanWaits([ask]), new Date("2026-12-28T03:00:00Z"));
const later = await saveWaits(cleanWaits([{ ...ask, what: "Asked again" }, { ...ask, job: "Extras" }]), new Date("2026-12-28T06:00:00Z"));
check("an item still waiting keeps the time it was first asked", later.items[0].since === first.items[0].since && later.items[1].since === later.at);
check("what is not on the next list is gone", (await saveWaits([])).items.length === 0);
check("the list does not outlive a week", JSON.parse(readFileSync(join(store, "documents.state.json"), "utf8"))["guests:waiting"].expires < Date.now() + 8 * 86_400_000);

console.log("\nwhere the guest is in the stay");
const TODAY = "2026-12-28";
const at = (arrival, departure) => stayStage({ arrival, departure }, TODAY);
check("tomorrow's guest is before arrival, today's is in the house", at("2026-12-29", "2027-01-02") === "before" && at(TODAY, "2027-01-02") === "house");
check("the day of check-out is still in the house, the day after is not", at("2026-12-20", TODAY) === "house" && at("2026-12-20", "2026-12-27") === "after");
check("no booking belongs to no stay", stayStage(undefined, TODAY) === "other");

console.log("\nthe list on Today");
const seat = (status, date, person = "da") => ({ slug: `${date}-x`, date, time: "11:00", house: "Lotus House", cancelled: false, seats: [{ person, role: "cleaner", status }] });
const transfer = (over = {}) => ({ transfer: { id: 5, booking: 88, guest: "Second Guest", way: "pickup", date: "2026-12-30", ...over }, missing: ["driver"], bookNow: true });
const input = (over = {}) => ({
  now: new Date("2026-12-28T07:00:00Z"), today: TODAY, waits: { at: "2026-12-28T06:00:00Z", items: [] }, unreadableLines: 0,
  bookings: [{ id: 77, firstName: "Test", lastName: "Guest" }], transfers: [], boards: [{ jobs: [], unread: [] }], issues: [],
  reviews: 0, ...over,
});
const list = (over) => waitingList(input(over));
const waits = (items, at = "2026-12-28T06:00:00Z") => ({ at, items: items.map((one) => ({ booking: null, urgent: false, since: at, ...one })) });
check("nothing waiting is empty and says nothing", list().rows.length === 0 && list().unread.length === 0);
check("the name comes from the booking, the time in Chiang Mai", (() => { const [row] = list({ waits: waits([ask]) }).rows; return row.title === "Test Guest: TM30" && /13:00/.test(row.detail) && row.href === "/admin/bookings/77"; })());
check("urgent comes first", list({ waits: waits([ask, { ...ask, job: "Something is wrong", urgent: true }]) }).rows[0].urgent);
check("a list older than one check is said", /last check is missing/.test(list({ waits: waits([], "2026-12-28T01:00:00Z") }).unread.join()));
check("no list is said, never shown as nothing to do", list({ waits: null }).unread.length === 1 && list({ waits: undefined }).unread.length === 1);
check("a car to book is listed, once", list({ transfers: [transfer()] }).rows.length === 1 && list({ transfers: [transfer()], waits: waits([{ ...ask, booking: 88, job: "Airport transfer" }]) }).rows.length === 1);
check("a transfer that has gone is not", list({ transfers: [transfer({ date: "2026-12-27" })] }).rows.length === 0);
check("a clean turned down is listed whenever it is, no answer only when it is near",
  list({ boards: [{ unread: [], jobs: [seat("declined", "2027-01-20"), seat("waiting", "2026-12-29"), seat("waiting", "2027-01-20"), seat("accepted", "2026-12-29"), seat("declined", "2026-12-20")] }] }).rows.map((row) => row.detail.split(" ").slice(0, 3).join(" ")).join() === "Da turned it,Da has not");
check("issues are one row with the oldest", (() => { const rows = list({ issues: [{ what: "Tap", at: "2026-12-20T00:00:00Z", closedAt: null }, { what: "Door", at: "2026-12-10T00:00:00Z", closedAt: null }, { what: "Old", at: "2026-12-01T00:00:00Z", closedAt: "x" }] }).rows; return rows.length === 1 && rows[0].title === "2 open issues" && /Door/.test(rows[0].detail); })());
check("one is not said in the plural", list({ reviews: 1 }).rows[0].title === "1 guest review to publish or decline");
check("every source that cannot be read is named", list({ waits: undefined, transfers: null, bookings: null, boards: null, issues: null, reviews: null }).unread.length === 5);

rmSync(store, { recursive: true, force: true });
built.done();
console.log(failures() ? `\n${failures()} failed` : "\nall passed");
process.exit(failures() ? 1 : 0);
