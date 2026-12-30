/**
 * The header's Contact goes to the form the page it is on already implies, and asks when it
 * implies nothing. Every house in the property list is covered, so a new one cannot fall
 * through to the question. Run with `npm run test:contact-route`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("contact-route", ["src/lib/contact-route.ts", "src/lib/property.ts"], {
  images: true,
});
const { contactTarget, carrySearch, chosenSide } = built.load("lib/contact-route.js");
const { PROPERTIES } = built.load("lib/property.js");
const { check, failures } = checker();

const slugs = (managed) => PROPERTIES.filter((p) => Boolean(p.beds24) === managed).map((p) => p.slug);
const houses = { withForm: slugs(false), bookable: slugs(true) };
const goes = (route, to) => check(`${route} -> ${to}`, contactTarget(route, houses) === to);

for (const route of ["/", "/contact", "/privacy-policy", "/terms-and-conditions", "/business-services", "/nope"]) {
  goes(route, "/contact");
}
goes("/how-it-works", "/how-it-works#owner-form");
goes("/management/phuket", "/contact?for=owner&city=phuket");
goes("/host-newsletter/anything", "/contact?for=owner");
goes("/short-term-rental-licence-chiang-mai", "/contact?for=owner");
goes("/house-for-rent-chiang-mai", "/house-for-rent-chiang-mai#request");
goes("/family-houses-chiang-mai", "/family-houses-chiang-mai#request");
goes("/destinations", "/contact?for=guest");
goes("/destinations/nimman", "/contact?for=guest&area=nimman");
goes("/properties", "/contact?for=guest");
goes("/journal/anything", "/contact?for=guest");
for (const slug of houses.withForm) goes(`/${slug}`, `/${slug}#request`);
for (const slug of houses.bookable) {
  goes(`/${slug}`, `/contact?for=guest&house=${slug}`);
  goes(`/${slug}/local-guide`, `/contact?for=guest&house=${slug}`);
}

const search = "?from=2027-01-10&to=2027-02-10&sort=price&utm_source=x";
check("a search keeps its dates and nothing else",
  carrySearch("/contact?for=guest", search) === "/contact?for=guest&from=2027-01-10&to=2027-02-10");
check("an area page's own area wins",
  carrySearch("/contact?for=guest&area=nimman", "?area=old-city") === "/contact?for=guest&area=nimman");
check("an owner link carries no search", carrySearch("/contact?for=owner", search) === "/contact?for=owner");
check("a form on the page is left alone", carrySearch("/x#request", search) === "/x#request");
check("the bare question is left alone", carrySearch("/contact", search) === "/contact");

const side = (query) => chosenSide(new URLSearchParams(query));
check("no side: ask", side("") === null);
check("an unknown side: ask", side("for=nobody") === null);
check("a city alone is an owner", side("city=phuket") === "owner");
check("a side beats a city", side("for=guest&city=phuket") === "guest");

if (failures()) {
  console.error(`${failures()} failed`);
  process.exit(1);
}
console.log("all passed");
