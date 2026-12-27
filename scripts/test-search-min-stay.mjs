/**
 * A date search drops a house whose minimum stay is longer than the nights asked for, and
 * never one with no minimum on record (Nils, 07/12/2026). Run with `npm run test:search-min-stay`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("search-min-stay", ["src/lib/search.ts", "src/lib/property.ts"], {
  images: true,
});
const search = built.load("lib/search.js");
const property = built.load("lib/property.js");
const { check, failures } = checker();

const slugs = (query) => search.searchProperties(search.parseSearch(query)).map((p) => p.slug);
const all = slugs({});

check("no dates: every house", all.length === property.PROPERTIES.length);
check("nights between the dates", search.stayNights({ from: "2027-01-10", to: "2027-01-13" }) === 3);
check("dates out of order are no dates", search.stayNights({ from: "2027-01-13", to: "2027-01-10" }) === null);
check("one date is no dates", search.stayNights({ from: "2027-01-10", to: "" }) === null);

const three = slugs({ from: "2027-01-10", to: "2027-01-13" });
check("3 nights keeps a 2 night house", three.includes("lotushouse") && three.includes("courtyardvilla"));
check("3 nights drops the monthly houses", !three.includes("gardenpavilion") && !three.includes("thaigardenhouse") && !three.includes("arisecharoenmueang"));
check("3 nights keeps houses with no minimum on record", three.includes("changkhlanpoolvilla") && three.includes("maerimhouse"));

const one = slugs({ from: "2027-01-10", to: "2027-01-11" });
check("1 night drops the K. Mike villas", !one.includes("courtyardvilla") && !one.includes("gardenvilla"));
check("1 night keeps houses with no minimum on record", one.includes("changkhlanpoolvilla") && one.includes("maerimhouse"));

const month = slugs({ from: "2027-01-10", to: "2027-02-10" });
check("31 nights keeps every house", month.length === all.length);

const thirty = slugs({ from: "2027-01-01", to: "2027-01-31" });
check("exactly 30 nights keeps the monthly houses", thirty.includes("gardenpavilion") && thirty.includes("arisecharoenmueang"));

// The one apartment, in the one area it is in, needs a month: two nights empty the list,
// and only the dates bring it back.
const tight = search.parseSearch({
  from: "2027-01-10",
  to: "2027-01-12",
  area: "charoen-mueang",
  type: "apartment",
});
check("the dates alone empty the list", search.searchProperties(tight).length === 0);
const relax = search.loosestFilter(tight);
check("the dates are named as the filter to relax", relax?.key === "dates" && relax.count === 1, JSON.stringify(relax));
check("no dates, nothing to name", search.loosestFilter(search.parseSearch({ area: "charoen-mueang", type: "villa" }))?.key !== "dates");

check("Thai Garden House carries no price of Garden Pavilion's", property.listedHouse("thaigardenhouse").fromPrice === null && property.listedHouse("thaigardenhouse").monthlyPrice === undefined);
check("Garden Pavilion reads 960 a night", property.listedHouse("gardenpavilion").fromPrice === 960);
check("Arise reads 850 a night", property.listedHouse("arisecharoenmueang").fromPrice === 850);
check("monthly figure: total over 30, up to the next 10", [property.listedHouse("gardenpavilion"), property.listedHouse("arisecharoenmueang")].every((p) => p.fromPrice === Math.ceil(p.monthlyPrice / 30 / 10) * 10));

built.done();
if (failures()) {
  console.error(`${failures()} failed`);
  process.exit(1);
}
console.log("all passed");
