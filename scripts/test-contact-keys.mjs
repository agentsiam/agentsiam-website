// How contact cells are compared (src/lib/admin/contact-keys.ts): the cases the CRM stress test
// of 06/12/2026 found wrong, kept so they stay right. Run: node scripts/test-contact-keys.mjs
// Node runs the module's TypeScript as it is; it imports nothing but a type.
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const m = await import(join(here, "..", "src", "lib", "admin", "contact-keys.ts"));
const eq = (a, b, what) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? "ok  " : "FAIL", what, ok ? "" : `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); if (!ok) process.exitCode = 1; };
const k = (t) => m.handleKeys(t).sort();
eq(k("053 777 888"), k("+66 53 777 888"), "landline local and international match");
eq(k("081 234 5678"), k("+66 81 234 5678"), "mobile local and international match");
eq(k("+66 (0)81 234 5678"), k("0812345678"), "+66 (0) form matches");
eq(k("081 234 5678 - 089 999 9999").length, 2, "two numbers either side of a dash");
eq(k("081 234 5678 (24h)"), k("0812345678"), "(24h) does not corrupt the number");
eq(k("05.12.2026"), [], "DD.MM.YYYY is not a phone");
eq(k("2026-12-05"), [], "ISO date is not a phone");
eq(k("10.00-12.00"), [], "a time range is not a phone");
eq(k("airbnb.com/users/profile/1469375351526673858"), [], "a profile id is not a phone");
eq(k("planpan2@gmail.com; on the admin LINE"), ["email:planpan2@gmail.com"], "email in text, no stray phone");
eq(k("Facebook Messenger only"), [], "words are not handles");
eq(k("083-4488 789; LINE adayhome119"), k("0834488789"), "hyphen and space separated number");
const long = "x".repeat(40000);
let t = Date.now(); m.handleKeys(long); const ms1 = Date.now() - t;
t = Date.now(); m.handleKeys("a@" + "b".repeat(40000)); const ms2 = Date.now() - t;
eq(ms1 < 100 && ms2 < 300, true, `40,000-character cells are quick (${ms1} ms, ${ms2} ms)`);
eq(m.nameWords("Khun Somchai"), ["somchai"], "Khun is an honorific");
eq(m.nameWords("คุณสมชาย ใจดี").length > 0, true, "a Thai name keeps its words");
eq(m.nameWords("José Pérez"), m.nameWords("Jose Perez"), "accents fold");
const leads = [
  { lead_id: "L-0001", name: "Somchai", stage: "new", contact_info: "Facebook: Tanat Pun", line_user_id: "" },
  { lead_id: "L-0002", name: "Malee", stage: "new", contact_info: "+66 53 777 888", line_user_id: "" },
];
eq(m.ownerDuplicates(leads, { name: "Someone New", contact: "Facebook Messenger only", line: "" }), [], "a word in the contact box matches nobody");
eq(m.ownerDuplicates(leads, { name: "Khun Other", contact: "053 777 888", line: "" }).map((x) => x.id), ["L-0002"], "the landline finds its lead");
// The LINE ID field (06/12/2026): compared on its own, never with the words of a contact cell.
eq(m.lineIdKey("LINE: @Somchai_99"), "somchai_99", "a LINE ID loses the word LINE and the @");
eq(m.lineIdKey("ask on facebook"), null, "a sentence is not a LINE ID");
eq(m.lineIdKey("abc"), null, "three characters is not a LINE ID to match on");
eq(m.lineIdAsWritten("LINE ID somchai.1"), "somchai.1", "written as given, without the label");
eq(m.lineIdAsWritten("Facebook Messenger only"), "", "a sentence is not written as a LINE ID");
const withIds = [
  { lead_id: "L-0003", name: "Anan", stage: "new", contact_info: "LINE somchai_99", line_user_id: "", line_id: "" },
  { lead_id: "L-0004", name: "Ploy", stage: "new", contact_info: "", line_user_id: "", line_id: "@Somchai_99", email: "ploy@example.com" },
];
eq(m.ownerDuplicates(withIds, { name: "Nobody", contact: "", line: "", lineId: "somchai_99" }).map((x) => [x.id, x.why]), [["L-0004", "the same LINE ID"]], "a LINE ID matches the LINE ID field only");
eq(m.ownerDuplicates(withIds, { name: "Nobody", contact: "", line: "", email: "PLOY@example.com" }).map((x) => x.id), ["L-0004"], "the Email field is compared, in any case");
// A renter's own words lose their handles before they are stored (stay form, 06/12/2026).
eq(m.withoutHandles("Call me on 089 111 2222 or write to Other.Renter@Example.com please"), "Call me on [phone number removed] or write to [email address removed] please", "handles leave the message");
eq(m.withoutHandles("+66 (0)81 234 5678, from 2027-01-10 for 2 adults, budget 40000 THB"), "[phone number removed], from 2027-01-10 for 2 adults, budget 40000 THB", "a date and a budget stay");
if (!process.exitCode) console.log("contact keys: all checks pass");
