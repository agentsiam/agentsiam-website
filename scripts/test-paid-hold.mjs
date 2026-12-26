/**
 * What happens when a payment clears: an open hold is confirmed, and a released one only if its
 * nights are still free. Beds24 is a stand-in here, so nothing reaches the live account.
 * Run with `npm run test:paid-hold`.
 */
process.env.BEDS24_REFRESH_TOKEN = "stand-in";
process.env.BEDS24_ALLOW_WRITES = "1";

import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("paid-hold", ["src/lib/beds24.ts", "node_modules/next/types/global.d.ts"], { images: true, strict: true });
const { confirmPaidBooking } = built.load("lib/beds24.js");
const { check, failures } = checker();

const paidLine = { description: "Stripe pi_1" };

/** One run against a stand-in Beds24. `free` is the nights it says are free. */
async function run({ booking, free = [], refuse = false }) {
  const writes = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    const answer = (body) => new Response(JSON.stringify(body), { status: 200 });
    if (url.pathname.endsWith("/authentication/token")) return answer({ token: "t", expiresIn: 86400 });
    if (url.pathname.endsWith("/inventory/rooms/calendar")) {
      const calendar = free.map((date) => ({ from: date, to: date, numAvail: 1 }));
      return answer({ success: true, data: [{ calendar }] });
    }
    if (init?.method === "POST") {
      writes.push(...JSON.parse(init.body));
      return answer([refuse ? { success: false, errors: "not available" } : { success: true, modified: { id: 7 } }]);
    }
    return answer({ success: true, data: booking ? [booking] : [] });
  };
  const outcome = await confirmPaidBooking({
    bookingId: 7,
    paymentIntentId: "pi_1",
    amount: 7000,
    chargeDescription: "Stay",
    arrival: "2027-04-01",
    departure: "2027-04-03",
  }).catch(() => "threw");
  return { outcome, writes };
}

const both = ["2027-04-01", "2027-04-02"];
let r = await run({ booking: { id: 7, status: "new" } });
check("an open hold is confirmed, though its own nights read as taken", r.outcome === "confirmed" && r.writes[0]?.status === "confirmed");
check("with a charge line and a payment line", r.writes[0]?.invoiceItems?.length === 2);

r = await run({ booking: { id: 7, status: "cancelled" }, free: both });
check("a released hold with free nights is confirmed", r.outcome === "confirmed");
check("and Beds24 is asked to check them again on the write", r.writes[0]?.actions?.checkAvailability === true);

r = await run({ booking: { id: 7, status: "cancelled" }, free: both.slice(0, 1) });
check("a released hold with one night gone is not written", r.outcome === "nights_gone" && r.writes.length === 0);

r = await run({ booking: { id: 7, status: "cancelled" }, free: both, refuse: true });
check("nights that go between the read and the write are caught", r.outcome === "nights_gone");

r = await run({ booking: undefined });
check("a booking Beds24 does not return is not confirmed on taken nights", r.outcome === "nights_gone" && r.writes.length === 0);

r = await run({ booking: { id: 7, status: "new" }, refuse: true });
check("a refused write on an open hold throws, so Stripe calls again", r.outcome === "threw");

r = await run({ booking: { id: 7, status: "confirmed", invoiceItems: [paidLine] } });
check("a repeated call writes nothing", r.outcome === "already_done" && r.writes.length === 0);

r = await run({ booking: { id: 7, status: "cancelled", invoiceItems: [paidLine] }, free: both });
check("a paid stay called off later is not revived", r.outcome === "already_done" && r.writes.length === 0);

built.done();
console.log(failures() ? `\n${failures()} failed` : "\nall passed");
process.exit(failures() ? 1 : 0);
