/**
 * Which pool houses fit a guest lead: the limits, the two lists, the points and the agent route,
 * over the GitHub backend with a contents API kept in memory. Nothing leaves this process. The
 * rule is the CRM README's, "Choosing houses for a guest lead". Run with
 * `npm run test:crm-house-match`.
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
  ["src/lib/admin/types.ts", "src/lib/admin/house-match.ts", "src/lib/admin/owner-delivery.ts", "src/app/api/agent/house-match/route.ts"],
  { images: true },
);
const types = built.load("lib/admin/types.js");
const { matchHouses, needOf } = built.load("lib/admin/house-match.js");
const { requirementOf } = built.load("lib/admin/owner-delivery.js");
const route = built.load("app/api/agent/house-match/route.js");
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
const only = (result) => result.confirmed[0] ?? result.ask[0];

console.log("\nthe limits");
check("one bedroom over is allowed", run({ bedrooms: "3" }).ask.length === 1);
check("two over is out, and says so", /too big: 4 bedrooms, needs 2, at most 3/.test(why(run({ bedrooms: "4" }))));
check("too few is out", /too small/.test(why(run({ bedrooms: "1" }))));
check("a studio is one bedroom", /too small: 1 bedroom/.test(why(run({ bedrooms: "studio" }))));
check("bedrooms not recorded is asked, not guessed", only(run({ bedrooms: "" })).to_ask.includes("bedrooms"));
check("5+ has no upper limit", run({ bedrooms: "7" }, { ask: { bedrooms_minimum: "5+" } }).ask.length === 1);
check("a booked night in the stay is out", /Booked/.test(why(run({}, { availability: [answer({ state: "booked", to_date: day(12) })] }))));
check("a closed house is out", why(run({ status: "closed 26/12/2026: other, gone" })) === "closed");
check("a blocked operator's house is out", why(run({}, { refused: new Map([["P-0001", "blocked operator: X"]]) })) === "blocked operator: X");
check("a minimum stay longer than the stay is out", /minimum stay 60/.test(why(run({ min_nights: "60" }))));
check("too few beds is out", /sleeps 3, party of 4/.test(why(run({ max_guests: "3" }))));
check("a must-have known to be missing is out", why(run({ pool: "none" })) === "no pool");
check("a pool nobody recorded is asked", only(run({ pool: "" })).to_ask.includes("pool"));

console.log("\nthe price the guest pays");
check("at 115% of budget is allowed", run({ monthly_short_let_thb: "74750" }).ask.length === 1);
check("over 115% is out", /over budget/.test(why(run({ monthly_short_let_thb: "75000" }))));
check("our share counts where the guest pays it", /over budget/.test(why(run({ monthly_short_let_thb: "70000", fee_paid_by: "renter" }))));
check("and not where the owner pays it", run({ monthly_short_let_thb: "70000", fee_paid_by: "owner" }).ask.length === 1);
const nightly = only(run({ monthly_short_let_thb: "", nightly_from_thb: "9000" }));
check("a nightly rate alone never rules a month out", nightly.to_ask.includes("monthly price") && /probably too expensive/.test(nightly.doubts[0]));
const quote = [{ ...types.emptyCandidate(), property_id: "P-0001", total_price_thb: 90000 }];
check("the owner's total for this stay beats the row", /over budget/.test(why(run({}, { shortlist: quote }))));
check("a budget in another currency is not converted", need({ budget_currency: "USD" }).notes.some((note) => /USD/.test(note)));

console.log("\nthe two lists");
check("the owner's current yes is confirmed", run({}, { availability: [answer({})] }).confirmed.length === 1);
check("the listing's calendar is not", run({}, { availability: [answer({ source: "listing calendar" })] }).ask.length === 1);
check("a yes older than seven days is not", run({}, { availability: [answer({ told_on: day(-8) })] }).ask.length === 1);
check("no answer is asked", run({}).ask.length === 1);

console.log("\npoints and order");
check("everything met is 100", only(run({})).points === 100);
check("unknown gets half and is lower", only(run({ pool: "" })).points < 100 && only(run({ pool: "" })).points > 80);
const several = matchHouses({
  need: need({}), shortlist: [], availability: [], ratePct: 15, refused: new Map(), today,
  houses: [house({ property_id: "P-0001", owner_lead_id: "" }), house({ property_id: "P-0002", bedrooms: "3" }), house({ property_id: "P-0003" })],
});
check("best first, and a house nobody can ask goes last", several.ask.map((one) => one.property_id).join() === "P-0003,P-0002,P-0001");

console.log("\nwhat the guest needs");
const page = need({ bedrooms_minimum: "5", property_ref: "somehouse", adults: 2, children: 0 });
check("a house page's own bedroom count is not the guest's", page.bedrooms.fewest === 1 && page.bedrooms.most === 2);
const byHand = needOf(requirementOf(lead({ guests: "9", dates_requested: `${from} to ${to}`, area_wanted: "Old City or Nimman" }), null), { amount: null, unit: "", currency: "THB" }, null);
check("a lead entered by hand is sized on its guests", byHand.bedrooms.fewest === 5 && byHand.bedrooms.most === 6);
check("its dates are read off the row", byHand.checkIn === from && byHand.nights === 30);
check("and its areas by name", Array.isArray(byHand.areas) && byHand.areas.length === 2);

const unsized = needOf(requirementOf(lead({ dates_requested: `${from} to ${to}`, area_wanted: "Not stated (asks about the Old City)" }), null), { amount: null, unit: "", currency: "THB" }, null);
const none = matchHouses({ need: unsized, houses: [house({})], shortlist: [], availability: [], ratePct: 15, refused: new Map(), today });
check("with no guests and no bedrooms, nothing is matched", none.ask.length + none.confirmed.length + none.left_out.length === 0 && /Ask the guest/.test(unsized.notes.join()));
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
  check("it wrote nothing", writes === 0);
}

built.done();
console.log(failures() === 0 ? "\nall passed" : `\n${failures()} failed`);
process.exit(failures() === 0 ? 0 : 1);
