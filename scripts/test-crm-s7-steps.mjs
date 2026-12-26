/**
 * Where a renter introduction with an owner stands (Paul, 07/12/2026): read off the renter's
 * shortlist entry, the pool row's terms and the guest lead. Run with `npm run test:crm-s7-steps`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("crm-s7-steps", ["src/lib/admin/s7-steps.ts"]);
const s7 = built.load("lib/admin/s7-steps.js");
const { check, failures } = checker();

const house = { property_id: "P-0015", name: "Townhouse", g2_terms_agreed: "no" };
const renter = { lead_id: "G-0006", name: "J", stage: "engaged", next_action: "x", dates_requested: "2027-02-01 to 2027-02-21" };
const candidate = (over) => ({ asked_on: "", available: "unknown", total_price_thb: null, status: "to contact", ...over });
const kind = (h, r, c) => s7.s7StepFor(h, r, "G-0006", c).kind;

check("offered with no shortlist entry says so", kind(house, renter, null) === "not on shortlist");
check("not yet asked: ask", kind(house, renter, candidate({})) === "ask");
const waiting = s7.s7StepFor(house, renter, "G-0006", candidate({ asked_on: "2026-12-07" }));
check("asked, no answer: waiting, chased three days later", waiting.kind === "waiting" && waiting.chaseOn === "2026-12-10");
check("not available ends it", kind(house, renter, candidate({ asked_on: "2026-12-07", available: "no" })) === "not available");
check("available, no rent: rent", kind(house, renter, candidate({ asked_on: "2026-12-07", available: "yes" })) === "rent");
check("available and priced, terms not agreed: terms", kind(house, renter, candidate({ available: "yes", total_price_thb: 42000 })) === "terms");
check("terms agreed: ready", kind({ ...house, g2_terms_agreed: "yes" }, renter, candidate({ available: "yes", total_price_thb: 42000 })) === "ready");
check("a closed renter ends it", kind(house, { ...renter, stage: "lost" }, candidate({})) === "renter closed");
check("a rejected candidate ends it", kind(house, renter, candidate({ status: "rejected" })) === "ruled out");
check("the renter's dates read as prose", s7.s7StepFor(house, renter, "G-0006", candidate({})).says.includes("01/02/2027"));

const said = (over) => ({
  availability_id: "AV-0001", property_id: "P-0015", from_date: "2027-01-20", to_date: "2027-02-10", state: "booked",
  source: "owner", channel: "LINE", told_on: "2026-12-26", recorded_by: "Paul", note: "", ...over,
});
const answer = (over, dates = renter.dates_requested) => s7.ownerAnswer([said(over)], "P-0015", dates, "2026-12-26");
const answered = (c, a) => s7.s7StepFor(house, renter, "G-0006", candidate(c), a);
const booked = answered({}, answer({}));
check("the owner already said it is booked: nobody is asked again", booked.kind === "not available" && !booked.open);
check("and the step says until when", booked.says.includes("10/02/2027"));
check("the owner already said it is free: the rent is next", answered({}, answer({ from_date: "2027-01-01", to_date: "2027-03-01", state: "free" })).kind === "rent");
check("a listing's calendar never answers for the owner", answer({ source: "listing calendar" }) === null);
check("an answer about one other house is not this one's", answer({ property_id: "P-0016" }) === null);
check("a renter with loose dates is not turned down", answer({}, "2027-02-01 to 2027-02-21 (a few days either way)") === null);
check("the shortlist's own yes stands", answered({ available: "yes" }, answer({})).kind === "rent");

const steps = s7.s7Steps(
  [{ ...house, offered_to: "G-0006, G-0099" }],
  [renter],
  new Map([["G-0006", [{ ...candidate({}), property_id: "P-0015" }]]]),
);
check("one step per renter offered, open first", steps.length === 2 && steps[0].kind === "ask" && steps[1].kind === "renter closed");

const partnerHouses = s7.housesOf("PT-0001", [
  { property_id: "P-0028", owner_lead_id: "", partner_id: "PT-0001" },
  { property_id: "P-0029", owner_lead_id: "L-0004", partner_id: "PT-0001" },
  { property_id: "P-0030", owner_lead_id: "L-0004", partner_id: "" },
]);
check("a partner's introductions are read by partner_id", partnerHouses.map((row) => row.property_id).join() === "P-0028,P-0029");
check(
  "an owner lead's are still read by owner_lead_id",
  s7.housesOf("L-0004", [
    { property_id: "P-0029", owner_lead_id: "L-0004", partner_id: "PT-0001" },
    { property_id: "P-0031", owner_lead_id: "", partner_id: "" },
  ]).map((row) => row.property_id).join() === "P-0029",
);
const partnerSteps = s7.s7Steps(
  [{ ...house, property_id: "P-0028", partner_id: "PT-0001", offered_to: "G-0006" }],
  [renter],
  new Map([["G-0006", [{ ...candidate({ asked_on: "2026-12-07" }), property_id: "P-0028" }]]]),
);
check("and a partner's house steps as an owner's does", partnerSteps.length === 1 && partnerSteps[0].kind === "waiting");

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
