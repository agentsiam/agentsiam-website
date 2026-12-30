/**
 * Which pool houses fit a guest lead: the limits, the two lists, the points and the agent route,
 * over the GitHub backend with a contents API kept in memory. Nothing leaves this process. The
 * rule is the CRM README's, "Choosing houses for a guest lead". Run with
 * `npm run test:crm-house-match`. The list of which house goes to whom is tested here too.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const KEY = "k".repeat(40);
Object.assign(process.env, {
  CRM_GITHUB_TOKEN: "test-token", CRM_LOCAL_PATH: "", CRM_REPO: "test/store", CRM_BRANCH: "main",
  AGENT_TOKENS: JSON.stringify({ "Test Agent": KEY }),
});
const files = new Map();
let writes = 0;
const json = (status, body) => new Response(JSON.stringify(body), { status });
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.hostname !== "api.github.com") throw new Error(`no request may leave this test: ${url}`);
  if ((init.method ?? "GET") !== "GET") writes += 1;
  if (url.pathname === "/repos/test/store") return json(200, {});
  const path = decodeURIComponent(url.pathname.slice("/repos/test/store/contents/".length));
  const file = files.get(path);
  return file ? json(200, { content: Buffer.from(file).toString("base64"), encoding: "base64", sha: "x" }) : json(404, {});
};

const built = compile(
  "crm-house-match",
  ["src/lib/admin/types.ts", "src/lib/admin/house-match.ts", "src/lib/admin/owner-delivery.ts", "src/lib/admin/house-board.ts", "src/app/api/agent/house-match/route.ts", "src/app/api/agent/house-board/route.ts"],
  { images: true },
);
const types = built.load("lib/admin/types.js");
const { budgetAsked, matchHouses, needOf } = built.load("lib/admin/house-match.js");
const { requirementOf } = built.load("lib/admin/owner-delivery.js");
const route = built.load("app/api/agent/house-match/route.js");
const boardRoute = built.load("app/api/agent/house-board/route.js");
const { houseBoard } = built.load("lib/admin/house-board.js");
const { check, failures } = checker();

const today = types.today();
const day = (n) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const from = day(10);
const to = day(40);

const inquiry = (over = {}) => ({
  lead_id: "G-0001", check_in: from, check_out: to, nights: 30, date_flexibility: "exact", adults: 2, children: 2,
  budget_amount: 65000, budget_unit: "per month", budget_currency: "THB", area_wanted: "Any", bedrooms_minimum: "2",
  must_haves: ["a pool"], pets: "none", property_ref: "", consent_to_pass_to_owner: "yes", ...over,
});
const lead = (over = {}) => ({ lead_id: "G-0001", name: "Guest", stage: "new", dates_requested: "", nights: "", guests: "", area_wanted: "", budget_thb: "", ...over });
const house = (over) => ({
  ...types.emptyPoolProperty(), property_id: "P-0001", name: "House", bedrooms: "2", pool: "private",
  monthly_short_let_thb: "50000", owner_lead_id: "L-0001", ...over,
});
const answer = (over) => ({
  availability_id: "AV-0001", property_id: "P-0001", from_date: from, to_date: to, state: "free", source: "owner",
  channel: "LINE", told_on: today, recorded_by: "test", note: "", ...over,
});
const budgetOf = (q) => ({ amount: q.budget_amount, unit: q.budget_unit, currency: q.budget_currency });
const need = (over) => needOf(requirementOf(lead(), inquiry(over)), budgetOf(inquiry(over)), inquiry(over));
const run = (one, { ask = {}, availability = [], shortlist = [], refused = new Map() } = {}) =>
  matchHouses({ need: need(ask), houses: [house(one)], shortlist, availability, ratePct: 15, refused, today });
const why = (result) => (result.left_out[0]?.reasons ?? []).join("; ");
const all = (result) => [...result.ask_now, ...result.asked, ...result.next_in_line, ...result.has_problem];
const only = (result) => result.confirmed[0] ?? all(result)[0];

console.log("\nthe limits");
check("one bedroom over is allowed", all(run({ bedrooms: "3" })).length === 1);
check("two over is out, and says so", /too big: 4 bedrooms, needs 2, at most 3/.test(why(run({ bedrooms: "4" }))));
check("too few is out", /too small/.test(why(run({ bedrooms: "1" }))));
check("a studio is one bedroom", /too small: 1 bedroom/.test(why(run({ bedrooms: "studio" }))));
check("bedrooms not recorded is asked, not guessed", only(run({ bedrooms: "" })).to_ask.includes("bedrooms"));
check("5+ has no upper limit", all(run({ bedrooms: "7" }, { ask: { bedrooms_minimum: "5+" } })).length === 1);
check("a booked night in the stay is out", /Booked/.test(why(run({}, { availability: [answer({ state: "booked", to_date: day(12) })] }))));
check("a closed house is out", why(run({ status: "closed 26/12/2026: other, gone" })) === "closed");
check("a blocked operator's house is out", why(run({}, { refused: new Map([["P-0001", "blocked operator: X"]]) })) === "blocked operator: X");
check("a minimum stay longer than the stay is out", /minimum stay 60/.test(why(run({ min_nights: "60" }))));
check("too few beds is out", /sleeps 3, party of 4/.test(why(run({ max_guests: "3" }))));
check("with no guest limit the beds decide, and it says so", /sleeps 2, counted from its beds, party of 4/.test(why(run({ max_guests: "", bed_setup: "1 king" }))));
check("a must-have known to be missing is out", why(run({ pool: "none" })) === "no pool");
{
  const wants = { ask: { must_haves: ["a kitchen", "a washing machine"] } };
  check("so is one the row says it lacks", why(run({ lacks: "washer" }, wants)) === "does not have a washing machine", why(run({ lacks: "washer" }, wants)));
  check("what it lacks and the guest did not ask for changes nothing", why(run({ features: "kitchen, washer", lacks: "parking" }, wants)) === why(run({ features: "kitchen, washer" }, wants)));
}
check("a pool nobody recorded is asked", only(run({ pool: "" })).to_ask.includes("pool"));

console.log("\nthe price the guest pays");
check("at 115% of budget is allowed", all(run({ monthly_short_let_thb: "74750" })).length === 1);
check("over 115% is out", /over budget/.test(why(run({ monthly_short_let_thb: "75000" }))));
check("our share counts where the guest pays it", /over budget/.test(why(run({ monthly_short_let_thb: "70000", fee_paid_by: "renter" }))));
check("and not where the owner pays it", all(run({ monthly_short_let_thb: "70000", fee_paid_by: "owner" })).length === 1);
const added = (rate, over = {}) => run({ monthly_short_let_thb: "", nightly_from_thb: rate, ...over });
check("a nightly rate that adds up within the limit is asked for its monthly price", added("2400").ask_now[0]?.to_ask.includes("monthly price"));
check("one that adds up over it is out", /over budget: no monthly price on record/.test(why(added("2600"))));
check("until a monthly price that fits is recorded", added("2600", { monthly_short_let_thb: "60000" }).ask_now.length === 1);
const quote = [{ ...types.emptyCandidate(), property_id: "P-0001", total_price_thb: 90000 }];
check("the owner's total for this stay beats the row", /over budget/.test(why(run({}, { shortlist: quote }))));
check("a budget in another currency is not converted", need({ budget_currency: "USD" }).notes.some((note) => /USD/.test(note)));

console.log("\nthe two lists");
check("the owner's current yes is confirmed", run({}, { availability: [answer({})] }).confirmed.length === 1);
check("the listing's calendar is not", all(run({}, { availability: [answer({ source: "listing calendar" })] })).length === 1);
check("a yes older than seven days is not", all(run({}, { availability: [answer({ told_on: day(-8) })] })).length === 1);
check("no answer is asked", all(run({})).length === 1);

console.log("\npoints and order");
check("everything met is 100", only(run({})).points === 100);
check("unknown gets half and is lower", only(run({ pool: "" })).points < 100 && only(run({ pool: "" })).points > 80);
const several = matchHouses({
  need: need({}), shortlist: [], availability: [], ratePct: 15, refused: new Map(), today,
  houses: [house({ property_id: "P-0001", owner_lead_id: "" }), house({ property_id: "P-0002", bedrooms: "3" }), house({ property_id: "P-0003" })],
});
check("best first, and a house nobody can ask goes last", all(several).map((one) => one.property_id).join() === "P-0003,P-0002,P-0001");

console.log("\nwho is asked, and when it stops");
const row = (n, over = {}) => house({ property_id: `P-${String(n).padStart(4, "0")}`, ...over });
const pool = Array.from({ length: 12 }, (_, i) => row(i + 1));
const on = (n, over) => ({ ...types.emptyCandidate(), property_id: row(n).property_id, available: "unknown", ...over });
const plan = (shortlist = [], availability = [], houses = pool, ask = {}) =>
  matchHouses({ need: need(ask), houses, shortlist, availability, ratePct: 15, refused: new Map(), today });
const sizes = (r) => [r.confirmed, r.ask_now, r.asked, r.next_in_line, r.has_problem].map((list) => list.length).join();
const ids = (list) => list.map((one) => one.property_id).join();
check("five at once, the rest in line", sizes(plan()) === "0,5,0,7,0", sizes(plan()));
const two = [1, 2].map((n) => on(n, { asked_on: today }));
check("owners asked today hold their places", sizes(plan(two)) === "0,3,2,7,0", sizes(plan(two)));
const late = [1, 2].map((n) => on(n, { asked_on: day(-1) }));
check("from the next day they no longer do, and stay listed", sizes(plan(late)) === "0,5,2,5,0" && ids(plan(late).asked) === "P-0001,P-0002");
const no = [on(1, { asked_on: today, available: "no" })];
check("a no frees its place at once", sizes(plan(no)) === "0,5,0,6,0" && plan(no).left_out.length === 1);
const nine = Array.from({ length: 9 }, (_, i) => on(i + 1, { asked_on: day(-1) }));
check("ten owners at most, whatever they answered", plan(nine).ask_now.length === 1);
const ten = Array.from({ length: 10 }, (_, i) => on(i + 1, { asked_on: day(-1) }));
check("then it goes back to the guest", plan(ten).ask_now.length === 0 && /10 owners have been asked/.test(plan(ten).next_step));
const yes = (n) => answer({ availability_id: `AV-${n}`, property_id: row(n).property_id });
check("one confirmed is not enough", plan([], [yes(1)]).ask_now.length === 5);
check("two confirmed stops it", plan([], [yes(1), yes(2)]).ask_now.length === 0 && /ask nobody else/.test(plan([], [yes(1), yes(2)]).next_step));
const noPrice = pool.map((one, i) => (i < 2 ? { ...one, monthly_short_let_thb: "" } : one));
check("free without a price does not count, and holds a place", plan([], [yes(1), yes(2)], noPrice).ask_now.length === 3);
check("a house with a problem is never asked by itself", sizes(plan([], [], [row(1, { owner_lead_id: "" })])) === "0,0,0,0,1");
const stale = [on(1, { asked_on: day(-20), available: "yes", availability_confirmed_on: day(-19) })];
check("an old yes is asked again", ids(plan(stale).ask_now).startsWith("P-0001"));
check("and once asked again it waits", ids(plan([{ ...stale[0], asked_on: today }]).asked) === "P-0001");
const gone = plan([], [], pool, { check_in: day(-3), check_out: day(27) });
check("an arrival day that has passed, no owner is asked", gone.ask_now.length === 0 && /has passed/.test(gone.next_step));
const undated = plan([], [], pool, { check_in: "", check_out: "", nights: null });
check("no exact dates, no owner is asked", undated.ask_now.length === 0 && /exact dates/.test(undated.next_step));

const noBudget = plan([], [], pool, { budget_amount: null });
check("no budget, no owner is asked", noBudget.ask_now.length === 0 && /Ask the guest for their budget/.test(noBudget.next_step), noBudget.next_step);
const withheld = budgetAsked(lead({ budget_thb: "Not given" }), null);
const notGiven = matchHouses({ need: { ...need({}), budget: needOf(requirementOf(lead(), null), withheld, null).budget }, houses: pool, shortlist: [], availability: [], ratePct: 15, refused: new Map(), today });
check("a guest who will not give a budget does not stop the asking", notGiven.ask_now.length === 5 && /Ask 5 owners now/.test(notGiven.next_step), notGiven.next_step);
const noUnit = plan([], [], pool, { budget_unit: "" });
check("a budget with no unit is written out first", noUnit.ask_now.length === 0 && /with its unit/.test(noUnit.next_step), noUnit.next_step);
const typed = budgetAsked(lead({ budget_thb: "30,000 THB per month" }), null);
check("a budget typed with its unit counts on a lead entered by hand", typed.amount === 30000 && typed.unit === "per month");
check("a range is not guessed", budgetAsked(lead({ budget_thb: "25,000 to 30,000 per month" }), null).unit === "");

console.log("\nhow likely it is to be free");
const told = answer({ property_id: "P-0002", told_on: day(-20) });
check("one the owner said was free goes before a better fit nobody spoke of", ids(plan([], [told], [row(1), row(2, { bedrooms: "3" })]).ask_now) === "P-0002,P-0001");
const after = answer({ property_id: "P-0002", state: "booked", from_date: day(-5), to_date: day(4) });
check("one free after a booking goes before one nobody spoke of", ids(plan([], [after], [row(1), row(2)]).ask_now) === "P-0002,P-0001");
check("the points themselves do not change", plan([], [told], [row(2)]).ask_now[0].points === 100);

console.log("\nfits if the guest can move");
const until = (n, over) => run(over ?? {}, { availability: [answer({ state: "booked", from_date: day(0), to_date: day(10 + n) })] });
check("free 3 days after check-in is named with its day", until(3).if_guest_moves[0]?.move_to === day(13) && until(3).left_out.length === 1);
check("free 7 days after is the last", until(7).if_guest_moves.length === 1 && until(8).if_guest_moves.length === 0);
check("one that also fails another limit is not", until(3, { bedrooms: "5" }).if_guest_moves.length === 0);
const twice = [answer({ state: "booked", from_date: day(0), to_date: day(13) }), answer({ state: "booked", from_date: day(20), to_date: day(22) })];
check("one booked again inside the stay is not", run({}, { availability: twice }).if_guest_moves.length === 0);

console.log("\nwhich house for whom");
{
  const guest = (id, over = {}, shortlist = [], availability = [], houses = pool) => ({
    lead: { lead_id: id, name: id }, need: need(over),
    matches: matchHouses({ need: need(over), houses, shortlist, availability, ratePct: 15, refused: new Map(), today }),
  });
  const people = { leads: [{ lead_id: "L-0001", name: "Khun A", contact_channel: "", main_channel: "", contact_info: "" }], partners: [], contacts: [] };
  const few = [row(1), row(2, { owner_lead_id: "", partner_id: "PT-0001" })];
  const shared = houseBoard([guest("G-0001", {}, [], [], few), guest("G-0002", {}, [], [], few)], few, people);
  check("an owner is listed once, with every guest their house fits", shared.check.length === 2 && shared.check.every((one) => one.asks.length === 2 && one.asks.every((ask) => ask.what === "ask")));
  check("each is an owner or an agent, by name where there is one", shared.check.map((one) => `${one.kind} ${one.id} ${one.name}`).join() === "owner L-0001 Khun A,partner PT-0001 ", JSON.stringify(shared.check.map((one) => one.name)));
  const free = [answer({})];
  const both = houseBoard([guest("G-0001", {}, [], free, few), guest("G-0002", {}, [], free, few)], few, people);
  check("a confirmed house is proposed, and says who else it is confirmed for", both.propose.length === 2 && both.propose[0].houses[0].also_for.join() === "G-0002");
  const apart = houseBoard([guest("G-0001", {}, [], free, few), guest("G-0002", { check_in: day(60), check_out: day(90) }, [], [...free, answer({ from_date: day(60), to_date: day(90) })], few)], few, people);
  check("but not when their nights do not overlap", apart.propose.every((one) => one.houses[0].also_for.length === 0));
  const sent = houseBoard([guest("G-0001", {}, [on(1, { offered_on: today })], free, few)], few, people);
  check("a house already offered is not proposed again, and is named with its day", sent.propose.length === 0 && sent.guests[0].offered.map((one) => `${one.property_id} ${one.offered_on}`).join() === `P-0001 ${today}`, JSON.stringify(sent.guests));
  const byHandSent = houseBoard([guest("G-0001", {}, [on(1, { status: "sent to guest", updated_on: today })], free, few)], few, people);
  check("nor one a person marked as sent", byHandSent.propose.length === 0 && byHandSent.guests[0].offered.length === 1);
  const bare = [row(1, { monthly_short_let_thb: "" })];
  const unpriced = houseBoard([guest("G-0001", {}, [], free, bare)], bare, people);
  check("confirmed without a price is still to check", unpriced.propose.length === 0 && unpriced.check[0].asks[0].what === "price");
  const waits = houseBoard([guest("G-0001", {}, [on(1, { asked_on: today })], [], few)], few, people);
  check("an owner who only has to answer goes below the ones to ask", waits.check.map((one) => one.id).join() === "PT-0001,L-0001");
  const noBudgetYet = houseBoard([guest("G-0001", { budget_amount: null }, [], [], few)], few, people);
  check("a guest whose budget is missing has no owner asked, and says so", noBudgetYet.check.length === 0 && /budget/.test(noBudgetYet.guests[0].next_step));
}

console.log("\nwhat the guest needs");
const page = need({ bedrooms_minimum: "5", property_ref: "somehouse", adults: 2, children: 0 });
check("a house page's own bedroom count is not the guest's", page.bedrooms.fewest === 1 && page.bedrooms.most === 2);
const byHand = needOf(requirementOf(lead({ guests: "9", dates_requested: `${from} to ${to}`, area_wanted: "Old City or Nimman" }), null), { amount: null, unit: "", currency: "THB" }, null);
check("a lead entered by hand is sized on its guests", byHand.bedrooms.fewest === 5 && byHand.bedrooms.most === 6);
check("its dates are read off the row", byHand.checkIn === from && byHand.nights === 30);
check("and its areas by name", Array.isArray(byHand.areas) && byHand.areas.length === 2);

const unsized = needOf(requirementOf(lead({ dates_requested: `${from} to ${to}`, area_wanted: "Not stated (asks about the Old City)" }), null), { amount: null, unit: "", currency: "THB" }, null);
const none = matchHouses({ need: unsized, houses: [house({})], shortlist: [], availability: [], ratePct: 15, refused: new Map(), today });
check("with no guests and no bedrooms, nothing is matched", all(none).length + none.confirmed.length + none.left_out.length === 0 && /Ask the guest/.test(unsized.notes.join()));
check("an area only mentioned is not one asked for", unsized.areas === "any");

console.log("\nthe agent route");
{
  const CRM = "as-salesmarketing/01-crm";
  const csv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const table = (rows) => [Object.keys(rows[0]).join(","), ...rows.map((one) => Object.values(one).map(csv).join(","))].join("\n") + "\n";
  files.set(`${CRM}/renter-leads.csv`, table([lead({ next_action: "" }), lead({ lead_id: "G-0002", stage: "lost" })]));
  files.set(`${CRM}/inquiries/G-0001.json`, JSON.stringify(inquiry()));
  files.set(`${CRM}/leads.csv`, table([{ ...types.emptyOwnerLead(), lead_id: "L-0001", name: "Owner" }]));
  files.set(`${CRM}/partners.csv`, "partner_id,name,contact_channel,contact_info\n");
  files.set(`${CRM}/contacts.csv`, "contact_id,name,status,email,phone,line_id,line_user_id,contact_notes\n");
  files.set(`${CRM}/property-pool.csv`, table([house({}), house({ property_id: "P-0002", bedrooms: "5" })]));
  files.set(`${CRM}/property-availability.csv`, table([answer({})]));
  files.set("as-context/00-company/price-book.md", "");
  const get = async (id, headers = { Authorization: `Bearer ${KEY}` }) => {
    const response = await route.GET(new Request(`http://localhost/api/agent/house-match?lead=${id}`, { headers }));
    return { status: response.status, ...(await response.json()) };
  };
  check("a blocked list that cannot be read answers nothing", (await get("G-0001")).status === 409);
  files.set(`${CRM}/blocked-operators.json`, JSON.stringify({ operators: [] }));
  check("no key, no answer", (await get("G-0001", {})).status === 401);
  const answered = await get("G-0001");
  check("it answers the list", answered.status === 200 && answered.confirmed[0]?.property_id === "P-0001" && answered.left_out[0]?.property_id === "P-0002", JSON.stringify(answered).slice(0, 400));
  check("a closed lead is refused", (await get("G-0002")).status === 400);
  check("a lead that is not there is refused", (await get("G-0099")).status === 404);
  const listed = await boardRoute.GET(new Request("http://localhost/api/agent/house-board", { headers: { Authorization: `Bearer ${KEY}` } }));
  const board = await listed.json();
  check("the list for every guest answers, closed leads left out", listed.status === 200 && board.guests.map((one) => one.lead_id).join() === "G-0001" && board.propose[0]?.houses[0]?.property_id === "P-0001", JSON.stringify(board).slice(0, 400));
  check("and needs the key too", (await boardRoute.GET(new Request("http://localhost/api/agent/house-board"))).status === 401);
  check("it wrote nothing", writes === 0);
}

built.done();
console.log(failures() === 0 ? "\nall passed" : `\n${failures()} failed`);
process.exit(failures() === 0 ? 0 : 1);
