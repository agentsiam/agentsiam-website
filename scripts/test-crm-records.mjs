/*
 * The rules phase 1 of the CRM migration adds, without a store: the Contact, Opportunity and
 * Deal specs as cleanChanges reads them, the opportunity stage moves and what each stage
 * needs, what a deal needs by its kind, the contact duplicate check, and that none of the new
 * kinds is served yet.
 *
 *   npm run test:crm-records
 *
 * Design: agentsiam-consulting as-work/crm/2026-12-06-crm-target-architecture/.
 */

import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("crm-records", ["src/lib/admin/records.ts", "src/lib/admin/contact-keys.ts"]);
const records = built.load("lib/admin/records.js");
const keys = built.load("lib/admin/contact-keys.js");
const { check, failures } = checker();

const clean = (spec, input, options) => records.cleanChanges(spec, input, options);

console.log("served from phase 3a");
check('recordSpec("contact") answers, so the admin rows route and the agent API take it', records.recordSpec("contact")?.kind === "contact");
for (const kind of ["opportunity", "deal"]) {
  check(`recordSpec("${kind}") is null, so neither the admin rows route nor the agent API takes it`, records.recordSpec(kind) === null);
}
for (const kind of ["renter", "owner", "property", "client", "partner", "registration"]) {
  check(`recordSpec("${kind}") still answers`, records.recordSpec(kind)?.kind === kind);
}

console.log("\nthe pool's fixed fields");
{
  const pool = records.recordSpec("property");
  const ok = (input) => "changes" in clean(pool, input);
  check("run_by takes owner", ok({ run_by: "owner" }));
  check("run_by takes agentsiam", ok({ run_by: "agentsiam" }));
  check("run_by refuses a name", !ok({ run_by: "owner, Kritsada" }));
  check("owner_lead_id takes L-0004", ok({ owner_lead_id: "L-0004" }));
  check("owner_lead_id refuses a name", !ok({ owner_lead_id: "Kritsada" }));
  check("partner_id takes PT-0001", ok({ partner_id: "PT-0001" }));
  check("partner_id refuses an agency's name", !ok({ partner_id: "Nimman Property" }));
  check("property_type takes villa", ok({ property_type: "villa" }));
  check("property_type refuses free words", !ok({ property_type: "private pool villa, whole house" }));
  check("bedrooms takes 3 and studio", ok({ bedrooms: "3" }) && ok({ bedrooms: "studio" }));
  check("bathrooms takes 2.5, refuses words", ok({ bathrooms: "2.5" }) && !ok({ bathrooms: "2 (showers)" }));
  check("the rates keep their words", ok({ monthly_rate_thb: "16000 for 1 month; 14000 for 3 months" }));
  check("airbnb_url takes a listing link", ok({ airbnb_url: "https://www.airbnb.com/rooms/31216047" }));
  check("airbnb_url refuses a Booking.com link", !ok({ airbnb_url: "https://www.booking.com/hotel/th/x.html" }));
  check("booking_url takes a hotel link", ok({ booking_url: "https://www.booking.com/hotel/th/the-nordic-house-pool-villa-chiangmai.html" }));
  check("agoda_url takes an agoda link", ok({ agoda_url: "https://www.agoda.com/some-villa/hotel/chiang-mai-th.html" }));

  // The commission a house carries where its terms are not the standard let. All three blank
  // is the standard, so every one of them takes a blank and none is filled in by a save.
  check("the fee shares take a bare percentage", ok({ fee_pct_owner: "5", fee_pct_renter: "10" }));
  check("a fee share takes a half percent", ok({ fee_pct_owner: "12.5" }));
  check("a fee share refuses the per-cent sign", !ok({ fee_pct_owner: "5%" }));
  check("a fee share refuses more than the whole rent", !ok({ fee_pct_renter: "150" }));
  check("fee_basis takes on_top and inside_rent", ok({ fee_basis: "on_top" }) && ok({ fee_basis: "inside_rent" }));
  check("fee_basis refuses the words", !ok({ fee_basis: "on top of the rent" }));
  const blanked = clean(pool, { fee_pct_owner: "", fee_pct_renter: "", fee_basis: "" });
  check(
    "all three stay blank, which is the price book's rate",
    "changes" in blanked &&
      blanked.changes.fee_pct_owner === "" &&
      blanked.changes.fee_pct_renter === "" &&
      blanked.changes.fee_basis === "",
  );
}

console.log("\nan owner lead with a contact");
const contactKeys = new Set(records.CONTACT.fields.map((field) => field.key));
check(
  "every moved owner column lands on a contact column",
  Object.values(records.OWNER_CONTACT_COLUMNS).every((key) => contactKeys.has(key)),
);
check("the Contact cell becomes contact_notes", records.OWNER_CONTACT_COLUMNS.contact_info === "contact_notes");
check("contact_channel stays on the lead", !("contact_channel" in records.OWNER_CONTACT_COLUMNS));
const linked = records.ownerSpecWithContact();
const linkedKeys = new Set(linked.fields.map((field) => field.key));
check("the linked owner form leaves out the moved columns", Object.keys(records.OWNER_CONTACT_COLUMNS).every((key) => !linkedKeys.has(key)));
check(
  "and keeps every other owner column",
  records.OWNER.fields.every((field) => field.key in records.OWNER_CONTACT_COLUMNS || linkedKeys.has(field.key)),
);
check(
  "no section names a column the form no longer has",
  (linked.sections ?? []).every((section) => section.keys.every((key) => linkedKeys.has(key))),
);
check("the owner spec itself is unchanged", records.OWNER.fields.some((field) => field.key === "contact_info"));

console.log("\ncontact spec");
const contact = clean(records.CONTACT, { name: "K. Somchai", roles: "owner", status: "active", assigned_to: "" }, { adding: true });
check("a contact with a name and a role is added", "changes" in contact, contact.error);
check("a new contact needs its roles", "error" in clean(records.CONTACT, { name: "K. Somchai" }, { adding: true }));
const roles = clean(records.CONTACT, { name: "x", roles: "partner; owner" });
check("roles are written in list order", roles.changes?.roles === "owner; partner", JSON.stringify(roles));
check("an unknown role is refused", "error" in clean(records.CONTACT, { roles: "landlord" }));
check("an unknown status is refused", "error" in clean(records.CONTACT, { status: "deleted" }));
check("a phone number is taken", "changes" in clean(records.CONTACT, { phone: "+66 81 234 5678" }));
check("words in the phone field are refused", "error" in clean(records.CONTACT, { phone: "call me" }));
const mergedByHand = clean(records.CONTACT, { merged_into: "CT-0001", notes: "x" });
check("merged_into is not written by hand, even with a contact ID", !("merged_into" in (mergedByHand.changes ?? {})), JSON.stringify(mergedByHand));
check("merged_into is read only in the contact spec", records.CONTACT.fields.find((field) => field.key === "merged_into").readOnly === true);
check("created_on is not written by a save", !("created_on" in (clean(records.CONTACT, { created_on: "2026-01-01" }).changes ?? {})));

console.log("\nopportunity spec");
const opportunity = {
  contact_id: "CT-0001",
  properties: "P-0003; 275645",
  services: "S1",
  stage: "qualified",
  assigned_to: records.CONTACT.fields.find((field) => field.key === "assigned_to").options[0],
};
const added = clean(records.OPPORTUNITY, opportunity, { adding: true });
check("an opportunity with every required field is added", "changes" in added, added.error);
check("a new opportunity needs its contact", "error" in clean(records.OPPORTUNITY, { ...opportunity, contact_id: "" }, { adding: true }));
check("properties take pool IDs and Beds24 IDs", "changes" in clean(records.OPPORTUNITY, { properties: "P-0001; 275645" }));
check("properties refuse anything else", "error" in clean(records.OPPORTUNITY, { properties: "the villa" }));
check("an unknown stage is refused", "error" in clean(records.OPPORTUNITY, { stage: "negotiation" }));
check("an owner lead's stage is not an opportunity's", "error" in clean(records.OPPORTUNITY, { stage: "engaged" }));

console.log("\nopportunity moves");
const moves = [
  ["", "qualified", true],
  ["", "won", false],
  ["qualified", "proposal", true],
  ["qualified", "won", false],
  ["proposal", "won", true],
  ["proposal", "qualified", true],
  ["nurture", "proposal", true],
  ["nurture", "won", false],
  ["won", "lost", false],
  ["won", "qualified", false],
  ["lost", "qualified", true],
  ["lost", "won", false],
  ["proposal", "proposal", true],
];
for (const [from, to, allowed] of moves) {
  const problem = records.opportunityMoveProblem(from, to);
  check(`${from || "(new)"} to ${to} is ${allowed ? "allowed" : "refused"}`, (problem === null) === allowed, problem ?? "");
}

console.log("\nwhat each stage needs");
const row = (values, changes) => records.opportunityRowProblem(values, changes);
check("lost needs its reason", row({ stage: "lost" }, { stage: "lost" }) !== null);
check("lost with a reason passes", row({ stage: "lost", lost_reason: "price" }, { stage: "lost" }) === null);
check("nurture needs a date", row({ stage: "nurture" }, { stage: "nurture" }) !== null);
check("proposal needs the proposal file", row({ stage: "proposal", est_monthly_revenue_thb: "30000" }, { stage: "proposal" }) !== null);
check("proposal needs the estimate", row({ stage: "proposal", proposal_file: "x.html" }, { stage: "proposal" }) !== null);
check("proposal with both passes", row({ stage: "proposal", proposal_file: "x.html", est_monthly_revenue_thb: "30000" }, { stage: "proposal" }) === null);
check("won needs its deal", row({ stage: "won" }, { stage: "won" }) !== null);
check("a note on an older row that breaks the rule still saves", row({ stage: "lost" }, { notes: "x" }) === null);

console.log("\nlost reasons are codes from the README's lists");
const lost = (spec, value) => clean(spec, { lost_reason: value });
check("an owner lead takes not_icp", lost(records.OWNER, "not_icp").changes?.lost_reason === "not_icp");
check("an owner lead takes two codes, written in list order", lost(records.OWNER, "no_reply; not_icp").changes?.lost_reason === "not_icp; no_reply");
check("an owner lead refuses free text", "error" in lost(records.OWNER, "Not ICP: property not up to standard"));
check("an owner lead refuses a renter code", "error" in lost(records.OWNER, "budget"));
check("a guest lead takes booked_elsewhere", lost(records.RENTER, "booked_elsewhere").changes?.lost_reason === "booked_elsewhere");
check("a guest lead refuses an owner code", "error" in lost(records.RENTER, "not_icp"));
check("an opportunity takes the owner codes", lost(records.OPPORTUNITY, "price").changes?.lost_reason === "price");
check("blank is still allowed, for a lead that is not lost", lost(records.OWNER, "").changes?.lost_reason === "");

console.log("\ndeal spec and kinds");
check("a management deal needs its opportunity", records.dealProblem({ kind: "management" }) !== null);
check("a management deal with its opportunity passes", records.dealProblem({ kind: "management", opportunity_id: "O-0001" }) === null);
check(
  "a renter let names what it is missing",
  /renter_lead_id.*let_start.*monthly_rent_thb/.test(records.dealProblem({ kind: "renter-let" }) ?? ""),
);
check(
  "a renter let with its lead, start and rent passes",
  records.dealProblem({ kind: "renter-let", renter_lead_id: "G-0001", let_start: "2027-01-01", monthly_rent_thb: "25000" }) === null,
);
check("a deal's contract date must be ISO", "error" in clean(records.DEAL, { contract_signed_date: "05/12/2026" }));
check("an unknown kind is refused", "error" in clean(records.DEAL, { kind: "sale" }));
check("fee_paid_by is owner or renter", "error" in clean(records.DEAL, { fee_paid_by: "agent" }));
check("a deal has no tier field", !records.DEAL.fields.some((field) => field.key === "tier"));

console.log("\ncontact duplicates");
const people = [
  { contact_id: "CT-0001", name: "A", status: "active", email: "a@example.com", phone: "081 234 5678", line_id: "", line_user_id: "" },
  { contact_id: "CT-0002", name: "B", status: "archived", email: "b@example.com", phone: "", line_id: "", line_user_id: "" },
  { contact_id: "CT-0003", name: "C", status: "active", email: "", phone: "", line_id: "@baansuan", line_user_id: "U123" },
];
const sharing = (candidate, except) => keys.contactsSharingHandle(people, { email: "", phone: "", line_id: "", line_user_id: "", ...candidate }, except);
check("the same phone written another way is found", sharing({ phone: "+66812345678" })[0]?.contact_id === "CT-0001");
check("and says it is the phone", sharing({ phone: "+66812345678" })[0]?.shared.join() === "phone number");
check("the same email in another case is found", sharing({ email: "A@Example.com" }).length === 1);
check("an archived contact does not block", sharing({ email: "b@example.com" }).length === 0);
check("a LINE ID with or without the @ is found", sharing({ line_id: "BaanSuan" })[0]?.contact_id === "CT-0003");
check("a LINE account is found", sharing({ line_user_id: "U123" })[0]?.contact_id === "CT-0003");
check("a contact never matches itself", sharing({ email: "a@example.com" }, "CT-0001").length === 0);
check("no handles, no matches", sharing({}).length === 0);

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
