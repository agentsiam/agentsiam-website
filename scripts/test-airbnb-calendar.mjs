/**
 * Reading a pool house's Airbnb calendar for one stay (Paul, 12/12/2026), without the network:
 * the answer is built here in the shape Airbnb returned for P-0016 on 12/12/2026. Run with
 * `npm run test:airbnb-calendar`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("airbnb-calendar", ["src/lib/admin/airbnb-calendar.ts", "src/lib/admin/availability.ts", "src/lib/admin/ota-links.ts"]);
const cal = built.load("lib/admin/airbnb-calendar.js");
const ota = built.load("lib/admin/ota-links.js");
const { check, failures } = checker();

// The link, wherever sourcing wrote it.
check("finds the id in source", cal.airbnbListingId({ source: "Airbnb https://www.airbnb.com/rooms/1795026395388295579?adults=2" }) === "1795026395388295579");
check("no longer reads the contact cell", cal.airbnbListingId({ source: "Facebook group", contact_handle: "airbnb.co.th/rooms/31216047" }) === null);
check("reads a Plus listing", cal.airbnbListingId({ notes: "https://airbnb.com/rooms/plus/16212298" }) === "16212298");
check("airbnb_url comes first", cal.airbnbListingId({ airbnb_url: "https://www.airbnb.com/rooms/31216047", notes: "https://airbnb.com/rooms/16212298" }) === "31216047");
check("no link is null", cal.airbnbListingId({ source: "Facebook", notes: "" }) === null);

// Months covering a stay.
const m = cal.monthsFor("2026-12-29", "2027-01-05");
check("a stay across new year asks two months from December", m.year === 2026 && m.month === 12 && m.count === 2);
check("never more than twelve months", cal.monthsFor("2026-12-01", "2028-06-01").count === 12);

// An answer in Airbnb's shape: P-0016 as read on 12/12/2026.
const iso = (d) => d.toISOString().slice(0, 10);
function answer(blockedRanges, from = "2026-12-01", to = "2027-03-01", extra = {}) {
  const days = [];
  for (let d = new Date(from + "T00:00:00Z"); iso(d) < to; d.setUTCDate(d.getUTCDate() + 1)) {
    const date = iso(d);
    const blocked = blockedRanges.some(([a, b]) => date >= a && date <= b);
    days.push({ __typename: "MerlinCalendarDay", calendarDate: date, available: !blocked, availableForCheckin: !blocked, availableForCheckout: true, minNights: 1, maxNights: 1125, price: { localPriceFormatted: null }, ...(extra[date] ?? {}) });
  }
  return { data: { merlin: { pdpAvailabilityCalendar: { calendarMonths: [{ month: 12, year: 2026, days }] } } } };
}
const p16 = cal.readCalendarResponse(answer([["2026-12-01", "2026-12-13"], ["2026-12-30", "2027-01-02"]]));
check("reads every day", p16.length === 90);

const over = cal.stayOnCalendar(p16, "2026-12-29", "2027-01-05");
check("a stay over the booking is booked", over.state === "booked");
check("the blocked run ends the day after its last night", over.blocked.length === 1 && over.blocked[0].from === "2026-12-30" && over.blocked[0].to === "2027-01-03");
check("the reason names the dates", over.says.includes("30/12/2026") && over.says.includes("03/01/2027"));

const before = cal.stayOnCalendar(p16, "2026-12-14", "2026-12-30");
check("checking out on the first blocked day is free", before.state === "free");
const after = cal.stayOnCalendar(p16, "2027-01-03", "2027-02-01");
check("a stay after the booking is free", after.state === "free");
const beyond = cal.stayOnCalendar(p16, "2027-02-20", "2027-03-10");
check("nights past what was returned are unknown, not free", beyond.state === "unknown");

// Airbnb's own rules are remarks, never a booking.
const rules = cal.readCalendarResponse(answer([], "2027-01-01", "2027-02-01", { "2027-01-10": { availableForCheckin: false, minNights: 7 } }));
const short = cal.stayOnCalendar(rules, "2027-01-10", "2027-01-13");
check("a check-in day Airbnb refuses is still free", short.state === "free");
check("and is remarked", short.remarks.some((r) => r.includes("check-in")) && short.remarks.some((r) => r.includes("7 nights")));

// Rows for property-availability.csv.
const booked = cal.rowsFromCheck("P-0016", "1795026395388295579", "2026-12-29", "2027-01-05", over, "2026-12-12");
check("one booked row per blocked run", booked.length === 1 && booked[0].state === "booked" && booked[0].from_date === "2026-12-30" && booked[0].to_date === "2027-01-03");
check("source and channel say where it came from", booked[0].source === "listing calendar" && booked[0].channel === "Airbnb" && booked[0].told_on === "2026-12-12");
check("the note links the listing and says blocked is not always booked", booked[0].note.includes("airbnb.com/rooms/1795026395388295579") && booked[0].note.includes("closed by the owner"));
const free = cal.rowsFromCheck("P-0016", "1795026395388295579", "2027-01-03", "2027-02-01", after, "2026-12-12");
check("a free stay is one row for the whole stay", free.length === 1 && free[0].state === "free" && free[0].from_date === "2027-01-03" && free[0].to_date === "2027-02-01");
check("and tells the reader to confirm with the owner", free[0].note.includes("confirm with the owner"));
check("unknown adds nothing", cal.rowsFromCheck("P-0016", "1", "2027-02-20", "2027-03-10", beyond, "2026-12-12").length === 0);

// An owner's booking stands over a free calendar (P-0015, 12/12/2026).
const said = { availability_id: "AV-0003", property_id: "P-0015", from_date: "2026-12-07", to_date: "2026-12-31", state: "booked", source: "owner", channel: "LINE", told_on: "2026-12-07", recorded_by: "Paul", note: "" };
check("an owner's booking overlapping the stay is found", cal.ownerBooking([said], "P-0015", "2026-12-29", "2027-01-05") === said);
check("one with no end is found for any later stay", cal.ownerBooking([{ ...said, to_date: "" }], "P-0015", "2027-06-01", "2027-06-05") !== null);
check("one ending on check-in day is not", cal.ownerBooking([said], "P-0015", "2026-12-31", "2027-01-05") === null);
check("another house's is not", cal.ownerBooking([said], "P-0016", "2026-12-29", "2027-01-05") === null);
check("a calendar's own booked row is not an owner's", cal.ownerBooking([{ ...said, source: "listing calendar" }], "P-0015", "2026-12-29", "2027-01-05") === null);
check("an owner's free answer is not a booking", cal.ownerBooking([{ ...said, state: "free" }], "P-0015", "2026-12-29", "2027-01-05") === null);
check("the line says why it is not free", cal.ownerBookingSays(said).includes("owner said booked 07/12/2026 to 31/12/2026"));

// A changed or broken answer is never read as free.
const throwsKind = (json, kind) => {
  try {
    cal.readCalendarResponse(json);
    return false;
  } catch (error) {
    return error.kind === kind;
  }
};
check("an unknown query hash is 'changed'", throwsKind({ errors: [{ message: "PersistedQueryNotFound" }] }, "changed"));
check("a different shape is 'changed'", throwsKind({ data: { somethingElse: {} } }, "changed"));
check("days without dates are 'changed'", throwsKind({ data: { merlin: { pdpAvailabilityCalendar: { calendarMonths: [{ days: [{ available: true }] }] } } } }, "changed"));
check("a listing with no calendar is 'not_found'", throwsKind({ data: { merlin: { pdpAvailabilityCalendar: null } } }, "not_found"));
check("any other error is 'refused'", throwsKind({ errors: [{ message: "Too many requests" }] }, "refused"));

// Booking.com and Agoda links with the dates filled in, for a person to check.
{
  const house = {
    airbnb_url: "https://www.airbnb.com/rooms/31216047",
    booking_url: "https://www.booking.com/hotel/th/the-nordic-house-pool-villa-chiangmai.html?label=x#map",
    agoda_url: "https://www.agoda.com/the-nordic-house/hotel/chiang-mai-th.html?cid=1",
  };
  const links = ota.otaCheckLinks(house, { checkIn: "2027-01-10", checkOut: "2027-01-17", adults: 4 });
  const booking = new URL(links.find((l) => l.site === "Booking.com").url);
  const agoda = new URL(links.find((l) => l.site === "Agoda").url);
  check("no Airbnb link: its calendar is read automatically", links.length === 2 && !links.some((l) => l.site === "Airbnb"));
  check("Booking.com keeps its path, drops its own query", booking.pathname === "/hotel/th/the-nordic-house-pool-villa-chiangmai.html" && !booking.searchParams.has("label") && booking.hash === "");
  check("Booking.com carries the dates and adults", booking.searchParams.get("checkin") === "2027-01-10" && booking.searchParams.get("checkout") === "2027-01-17" && booking.searchParams.get("group_adults") === "4");
  check("Agoda carries the dates and nights", agoda.searchParams.get("checkIn") === "2027-01-10" && agoda.searchParams.get("los") === "7" && agoda.searchParams.get("adults") === "4");
  const plain = ota.otaCheckLinks(house, { checkIn: "2027-01-17", checkOut: "2027-01-10" });
  check("dates out of order: plain links, no dates", plain.length === 2 && plain.every((l) => !new URL(l.url).search));
  check("no stay: plain links", ota.otaCheckLinks(house, null).every((l) => !new URL(l.url).search));
  check("a link to another site is not used", ota.otaCheckLinks({ booking_url: "https://evil.example/hotel/x" }, null).length === 0);
  check("a house with neither link gets none", ota.otaCheckLinks({ airbnb_url: "https://www.airbnb.com/rooms/1" }, null).length === 0);
}

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
