// Which LINE and WhatsApp conversations are enquiries to sort, and which leads are waiting for a
// reply (src/lib/admin/enquiry-match.ts). Run: npm run test:crm-enquiries
import { checker, compile } from "./crm-test-compile.mjs";

const { load, done } = compile("crm-enquiries", ["src/lib/admin/enquiry-match.ts"]);
const m = load("lib/admin/enquiry-match.js");
const { check, failures } = checker();

const at = (iso) => Date.parse(`${iso}+07:00`) / 1000;
const U = (n) => `U${String(n).padStart(32, "0")}`;
const chat = (channel, id, inbound, extra = {}) => ({
  key: m.chatKey(channel, id), channel, id, name: "Someone", lastInboundTs: at(inbound), lastTs: at(inbound), lastBody: "Hello", ...extra,
});
const item = (kind, id, extra = {}) => ({ kind, id, name: id, stage: "contacted", closed: false, lineUserId: "", lastRecorded: "", ...extra });
const none = { owners: [], partners: [], contacts: [] };
const run = (chats, { items = [], people = none, decisions = {}, answered = {}, team = [] } = {}) => {
  const out = m.sortChats(chats, items, people, new Map(Object.entries(decisions)), new Map(Object.entries(answered)), new Set(team));
  return { unsorted: out.unsorted.map((one) => one.chat.key), waiting: out.waiting.map((one) => `${one.item.id}${one.lost ? " lost" : ""}`), raw: out };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const line = chat("line", U(1), "2026-12-20T10:00");
const wa = chat("whatsapp", "66812345678", "2026-12-21T10:00");
check("a stranger on each channel is one entry, oldest first", same(run([wa, line]).unsorted, [line.key, wa.key]));
check("a cleaner is not an enquiry", same(run([line], { team: [line.key] }).unsorted, []));
check("an add with no message is not an enquiry", same(run([{ ...line, lastInboundTs: 0 }]).unsorted, []));
check("a message from before the list began is left alone", same(run([chat("line", U(2), "2026-11-01T10:00")]).unsorted, []));
check("a sender whose number is withheld is still an entry", run([chat("whatsapp", "US.13491208655302741918", "2026-12-20T10:00")]).unsorted.length === 1);

const renter = item("renter", "G-0001", { lineUserId: U(1) });
check("a known LINE account waits on its lead", same(run([line], { items: [renter] }).waiting, ["G-0001"]) && run([line], { items: [renter] }).unsorted.length === 0);
check("our later message clears it", same(run([{ ...line, lastTs: line.lastTs + 60 }], { items: [renter] }).waiting, []));
check("answered elsewhere clears it", same(run([line], { items: [renter], answered: { [line.key]: line.lastInboundTs } }).waiting, []));
check("a message after that waits again", same(run([line], { items: [renter], answered: { [line.key]: line.lastInboundTs - 1 } }).waiting, ["G-0001"]));

const owner = item("owner", "L-0001");
const owners = [{ lead_id: "L-0001", contact_info: "WhatsApp 081 234 5678", email: "" }];
check("an owner is found by their number", same(run([wa], { items: [owner], people: { ...none, owners } }).waiting, ["L-0001"]));
const contacts = [{ contact_id: "CT-0001", name: "Malee", status: "active", phone: "+66 81 234 5678", line_user_id: U(1) }];
const linked = { ...none, contacts, partners: [{ partner_id: "PT-0001", contact_info: "", contact_id: "CT-0001" }] };
check("a partner is found through their contact, on both channels", same(run([wa, line], { items: [item("partner", "PT-0001")], people: linked }).waiting, ["PT-0001", "PT-0001"]));
const alone = run([line], { people: { ...none, contacts } });
check("a contact with no lead is sorted, and named", alone.raw.unsorted[0]?.contact?.id === "CT-0001");
check("an archived contact names nobody", run([line], { people: { ...none, contacts: [{ ...contacts[0], status: "archived" }] } }).raw.unsorted[0]?.contact === null);

const joined = { [wa.key]: { what: "lead", recordId: "G-0002", by: "Paul", ts: at("2026-12-21T11:00"), name: "x" } };
check("a joined number waits on its guest lead", same(run([wa], { items: [item("renter", "G-0002")], decisions: joined }).waiting, ["G-0002"]));
check("joined to a record that is gone, it is a stranger again", same(run([wa], { decisions: joined }).unsorted, [wa.key]));

const aside = (what) => ({ [wa.key]: { what, by: "Paul", ts: at("2026-12-01T10:00"), name: "x" } });
const later = chat("whatsapp", "66812345678", "2027-01-15T10:00");
check("a guest set aside stays off the list for 30 days", same(run([wa], { decisions: aside("guest") }).unsorted, []));
check("and comes back when they write after that", same(run([later], { decisions: aside("guest") }).unsorted, [wa.key]));
check("a supplier does not", same(run([later], { decisions: aside("supplier") }).unsorted, []));

const lost = (lastRecorded) => item("renter", "G-0003", { stage: "lost", closed: true, lineUserId: U(1), lastRecorded });
const again = chat("line", U(1), "2027-01-10T10:00");
check("an old message from a lost lead is settled", same(run([line], { items: [lost("")] }), { ...run([]), raw: run([line], { items: [lost("")] }).raw }));
check("a lost lead who writes again is shown", same(run([again], { items: [lost("2027-01-02")] }).waiting, ["G-0003 lost"]));
check("unless the record is newer than the message", same(run([again], { items: [lost("2027-01-10")] }).waiting, []));
check("a won lead is not", same(run([again], { items: [{ ...lost(""), stage: "won" }] }).waiting, []));
check("an open record is meant over a closed one", same(run([again], { items: [lost(""), item("owner", "L-0009", { lineUserId: U(1) })] }).waiting, ["L-0009"]));

check("the newest day a history names, in either form", m.lastRecordedDay("30/10/2026 Met || 2026-12-09: sent rates, stay 2027-02-01", "") === "2026-12-09");
check("or the last contact when that is later", m.lastRecordedDay("2026-12-09: x", "2026-12-12") === "2026-12-12");
check("a renter's form never holds the number", !JSON.stringify(m.prefillOf("renter", wa)).includes("812345678"));
check("a partner's form opens with the main channel, as an owner's does", m.prefillOf("partner", wa).main_channel === "WhatsApp Official");
check("an owner's does", m.prefillOf("owner", wa).contact_info.includes("+66812345678"));

done();
if (failures()) process.exit(1);
console.log("enquiries: all checks pass");
