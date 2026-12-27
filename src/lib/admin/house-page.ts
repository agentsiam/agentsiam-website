import { LOCALES, type Locale } from "@/i18n/config";
import {
  QUESTIONS, RULES, STANDARD_ANSWERS,
  type HousePage, type HouseQuestion, type HouseRule, type HouseWords, type ListedHouse,
} from "@/lib/listed-house";
import type { PublicFacts } from "@/lib/property-facts";
import { factsChanged, metres, NOT_IN_TEXT, publicFacts, textToCheck } from "./public-facts";
import { TERMS_LABEL } from "./key-facts";
import type { PoolProperty } from "./types";

/**
 * page.json in a house's photo folder: whether the house is on agentsiam.com, at which address,
 * and every word and detail its page shows that is not a fact in its row. The photo list in the
 * same file is page-photos.ts.
 *
 * One bad value must never stop a build or empty a live page. A detail that cannot be used is left
 * off and named; a house that cannot be read whole keeps the page it has.
 *
 * Pure: the store reads and writes the file, scripts/build-listed-houses.mjs builds from it, and
 * the ten-minute check compares it with what is live.
 */

/** Paths under agentsiam.com that are not houses. A test compares this with the site's folders. */
export const RESERVED_ADDRESSES = [
  "admin", "api", "business-services", "chiang-mai-for-remote-work", "cleaning", "contact", "destinations", "en",
  "host-newsletter", "house-for-rent-chiang-mai", "how-it-works", "journal", "lotushouse", "management", "pdf",
  "privacy-policy", "properties", "review", "short-term-rental-licence-chiang-mai", "terms-and-conditions", "th", "zh",
];

export const MOST = { tagline: 200, paragraph: 1500, title: 90, summary: 300, line: 600, label: 40, card: 160 } as const;

const LANGUAGE: Record<Locale, string> = { en: "English", th: "Thai", zh: "Chinese" };
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const object = (value: unknown) =>
  (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
const list = (value: unknown) => (Array.isArray(value) ? value : []);

export function addressProblem(address: string): string | null {
  if (!/^[a-z][a-z0-9-]{2,59}$/.test(address)) return "the page address needs 3 to 60 small letters, numbers or dashes, starting with a letter";
  return RESERVED_ADDRESSES.includes(address) ? `the address /${address} is another page of the site` : null;
}

export type PageDetails = {
  show: boolean;
  address: string;
  /** The day the page was first shown, as YYYY-MM-DD. Houses are listed in this order. */
  since: string;
  /** What a person last confirmed may be public, and the facts the words were read against. */
  checked: { name: string; point: string; facts: Partial<PublicFacts> | null };
  mapRadius?: number;
  rating?: ListedHouse["rating"];
  page: HousePage;
  /** Why the page cannot be shown. */
  missing: string[];
  /** Details left off, and why. */
  leftOff: string[];
};

function readWords(value: unknown, language: string, missing: string[], leftOff: string[]): HouseWords {
  const from = object(value);
  const short: string[] = [];
  const need = (key: "tagline" | "title" | "summary", says: string, most: number) => {
    const found = text(from[key]);
    if (!found) short.push(says);
    else if (found.length > most) short.push(`${says} under ${most} characters`);
    return found;
  };
  const lines = (entries: unknown[], most: number, says: string) =>
    entries.map(text).filter((one) => {
      if (one.length > most) leftOff.push(`${says} in ${language}, longer than ${most} characters`);
      return one !== "" && one.length <= most;
    });
  const tagline = need("tagline", "the line under the name", MOST.tagline);
  const description = lines(list(from.description), MOST.paragraph, "a paragraph of the description");
  if (description.length === 0) short.push("the description");
  const answers: HouseWords["answers"] = {};
  for (const question of QUESTIONS) {
    const [own] = lines([object(from.answers)[question]], MOST.line, `the answer on ${question}`);
    if (own) answers[question] = own;
  }
  const facts = list(from.facts).flatMap((one) => {
    const fact = { label: text(object(one).label), value: text(object(one).value) };
    if (fact.label && fact.value && fact.label.length <= MOST.label && fact.value.length <= MOST.label) return [fact];
    leftOff.push(`an extra fact in ${language}`);
    return [];
  });
  const title = need("title", "the Google title", MOST.title);
  const summary = need("summary", "the Google description", MOST.summary);
  if (short.length > 0) missing.push(`words in ${language}: ${short.join(", ")}`);
  return {
    tagline,
    description,
    title,
    summary,
    answers,
    limits: lines(list(from.limits), MOST.line, "a limit"),
    facts,
    price_note: lines([from.price_note], MOST.line, "the price note")[0] ?? "",
  };
}

/** The file's own value, read piece by piece. It is edited by hand too. */
export function readPageDetails(value: unknown): PageDetails {
  const from = object(value);
  const missing: string[] = [];
  const leftOff: string[] = [];
  const address = text(from.address);
  const wrong = addressProblem(address);
  if (wrong) missing.push(wrong);
  const checked = object(from.checked);
  const name = text(checked.name);
  if (!name) missing.push("a person's check of the name guests see");
  const point = text(checked.point);
  if (!readPoint(point)) missing.push("a person's check of the map point");

  const words = Object.fromEntries(
    LOCALES.map((locale) => [locale, readWords(object(from.words)[locale], LANGUAGE[locale], missing, leftOff)]),
  ) as HousePage["words"];
  // A list or an answer in one language only would leave the others short, so all have it or none.
  const even = (says: string, count: (one: HouseWords) => number, drop: (one: HouseWords) => void) => {
    if (new Set(LOCALES.map((locale) => count(words[locale]))).size === 1) return;
    leftOff.push(`${says}, because the three languages do not match`);
    for (const locale of LOCALES) drop(words[locale]);
  };
  for (const question of QUESTIONS) {
    even(`the answer on ${question}`, (one) => (one.answers[question] ? 1 : 0), (one) => delete one.answers[question]);
  }
  even("the limits", (one) => one.limits.length, (one) => { one.limits = []; });
  even("the extra facts", (one) => one.facts.length, (one) => { one.facts = []; });
  even("the price note", (one) => (one.price_note ? 1 : 0), (one) => { one.price_note = ""; });

  const rules = list(from.rules).filter((one): one is HouseRule => {
    const known = (RULES as readonly unknown[]).includes(one);
    if (!known) leftOff.push(`the house rule "${String(one).slice(0, 40)}", which the site has no words for`);
    return known;
  });
  const answers: HousePage["answers"] = {};
  for (const [question, answer] of Object.entries(object(from.answers))) {
    const known = (STANDARD_ANSWERS as Record<string, readonly unknown[]>)[question]?.includes(answer);
    if (known) answers[question as HouseQuestion] = String(answer);
    else leftOff.push(`the answer on ${question.slice(0, 40)}, which the site has no words for`);
  }

  const details: PageDetails = {
    show: from.show === true,
    address,
    since: /^\d{4}-\d{2}-\d{2}$/.test(text(from.since)) ? text(from.since) : "9999-12-31",
    checked: { name, point, facts: checked.facts ? (object(checked.facts) as Partial<PublicFacts>) : null },
    page: { card: text(from.card).slice(0, MOST.card), rules, answers, words },
    missing,
    leftOff,
  };
  if (from.map_radius !== undefined) {
    const radius = from.map_radius;
    if (typeof radius === "number" && Number.isInteger(radius) && radius >= 300 && radius <= 5000) details.mapRadius = radius;
    else leftOff.push("the map circle's size, which is not between 300 and 5000 metres");
  }
  if (from.rating !== undefined) {
    const { value: stars, count, source, read_on: readOn } = object(from.rating);
    const good =
      typeof stars === "number" && stars >= 1 && stars <= 5 && text(source) !== "" &&
      /^\d{4}-\d{2}-\d{2}$/.test(text(readOn)) && (count === undefined || (Number.isInteger(count) && Number(count) > 0));
    if (good) {
      details.rating = { value: stars, ...(count === undefined ? {} : { count: Number(count) }), source: text(source), givenOn: text(readOn) };
    } else leftOff.push("the rating, which needs a figure from 1 to 5, its source and the day it was read");
  }
  return details;
}

export function readPoint(value: string): [number, number] | null {
  const found = value.match(/^(\d{1,2}\.\d+), ?(\d{2,3}\.\d+)$/);
  return found ? [Number(found[1]), Number(found[2])] : null;
}

/** The facts the words may repeat, kept with them so a later change to one is noticed. */
export function factsBesideWords(facts: PublicFacts): Partial<PublicFacts> {
  return Object.fromEntries(Object.entries(facts).filter(([key]) => !NOT_IN_TEXT.includes(key as keyof PublicFacts)));
}

/** One house as the site has it: `row` is its P-id, which stays on the server. */
export type SiteHouse = { row: string; house: ListedHouse; page: HousePage; since: string };

/** What a house's page would show if it were built now. */
export type NextHouse = {
  site: SiteHouse | null;
  /** What the store says that the page does not take, and why. */
  held: string[];
  /** Facts the words may still say the old way. */
  text: string[];
};

/**
 * One house, from its row and its page.json. `live` is what its page shows now: whatever cannot be
 * read whole leaves that standing, and a house with no page yet stays off until it can be.
 *
 * `file` is null when there is no page.json, and a string when the file could not be read.
 */
export function nextHouse(
  row: PoolProperty | undefined,
  file: unknown,
  ratePct: number | null,
  live: SiteHouse | null,
): NextHouse {
  const stay = (...held: string[]): NextHouse => ({ site: live, held, text: [] });
  if (typeof file === "string") return live ? stay(file) : { site: null, held: [], text: [] };
  if (file === null) return live ? stay("its page.json is gone, so the page stays as it was. Switch the page off in the admin instead") : stay();
  const details = readPageDetails(file);
  // Off is off, whatever else the file says: taking a page down never waits for a mended detail.
  if (object(file).show === false || (!details.show && !live)) return { site: null, held: [], text: [] };
  if (!details.show) return stay("the switch in page.json is neither on nor off");
  if (!row) return stay("its CRM record is gone");
  // Guards the first showing, however the file was written. A live page is flagged in the admin instead.
  if (!live && (row.g2_terms_agreed ?? "").trim().toLowerCase() !== "yes") return stay("the owner has not agreed the terms");
  if (details.missing.length > 0) return stay(...details.missing.map((one) => `its page needs ${one}`));

  const read = publicFacts(row, ratePct);
  if (!read.facts) return stay(...read.problems);
  const point = readPoint(details.checked.point) as [number, number];
  // The house's own pin may have been added since the point was checked.
  const pin = (row.map_link ?? "").match(/(\d{2}\.\d{3,}),\s*(\d{2,3}\.\d{3,})/);
  if (pin && metres(point, [Number(pin[1]), Number(pin[2])]) < 100) return stay("the checked map point is the house itself, so it is not published");

  const held = [...read.problems, ...read.notShown, ...details.leftOff];
  const moved = point[0] !== read.facts.lat || point[1] !== read.facts.lng;
  if (moved) held.push("the map point changed, and a person checks it before it is shown");
  if (row.name.trim() !== details.checked.name) held.push(`the name "${row.name.trim()}", which a person checks before it is shown`);
  // A published address is on other sites and in messages, so it never changes by itself.
  const slug = live?.house.slug ?? details.address;
  if (slug !== details.address) held.push(`the address /${details.address}, because the page is already at /${slug}`);

  const facts = { ...read.facts, lat: point[0], lng: point[1] };
  return {
    site: {
      row: row.property_id,
      since: details.since,
      house: {
        slug,
        title: details.checked.name,
        ...(details.mapRadius ? { mapRadius: details.mapRadius } : {}),
        ...(details.rating ? { rating: details.rating } : {}),
        facts,
      },
      page: details.page,
    },
    held,
    text: details.checked.facts ? textToCheck(details.checked.facts as PublicFacts, facts) : [],
  };
}

/** Every house the site would list, first to last, and what is held for each by P-id. */
export function nextHouses(
  rows: PoolProperty[],
  files: Record<string, unknown>,
  ratePct: number | null,
  live: SiteHouse[],
): { houses: SiteHouse[]; held: Record<string, string[]>; text: Record<string, string[]> } {
  const held: Record<string, string[]> = {};
  const words: Record<string, string[]> = {};
  const houses: SiteHouse[] = [];
  const ids = [...new Set([...live.map((one) => one.row), ...Object.keys(files)])];
  for (const id of ids) {
    const next = nextHouse(
      rows.find((one) => one.property_id === id),
      files[id] ?? null,
      ratePct,
      live.find((one) => one.row === id) ?? null,
    );
    held[id] = next.held;
    words[id] = next.text;
    if (!next.site) continue;
    const taken = houses.find((one) => one.house.slug === next.site?.house.slug);
    // The live ones come first in `ids`, so a new house never takes an address from one of them.
    if (taken) held[id] = [`the address /${next.site.house.slug} is ${taken.row}'s`, ...held[id]];
    else houses.push(next.site);
  }
  houses.sort((a, b) => a.since.localeCompare(b.since) || a.row.localeCompare(b.row));
  return { houses, held, text: words };
}

/** What differs between a page and its next build, in plain words. Photos apart. */
export function houseChanged(from: SiteHouse, to: SiteHouse): string[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return [
    ...factsChanged(from.house.facts, to.house.facts),
    ...(from.house.title === to.house.title ? [] : ["the name"]),
    ...(same(from.house.rating, to.house.rating) ? [] : ["the rating"]),
    ...(same(from.house.mapRadius, to.house.mapRadius) ? [] : ["the map circle"]),
    ...(same(from.page, to.page) ? [] : ["the page's words"]),
    ...(from.since === to.since ? [] : ["its place in the list"]),
  ];
}

/* ---------------------------------------------------------------------------------------
 * What a person changes in the admin.
 * ------------------------------------------------------------------------------------- */

/** Everything the form holds. It is read back through readPageDetails, so nothing that a page
 * would leave off can be saved. */
export type PageInput = Pick<HousePage, "card" | "rules" | "answers" | "words"> & {
  address: string;
  map_radius: number | null;
  rating: { value: number; count?: number; source: string; read_on: string } | null;
};

type PageFile = Record<string, unknown>;

const FORM_KEYS = ["address", "checked", "card", "map_radius", "rating", "rules", "answers", "words"];

/** The part of the file the form edits, as one string. A save says which one it was made on, so two
 * people never overwrite each other unseen. Photos are changed one by one and do not count. */
export function pageStamp(file: unknown): string {
  return JSON.stringify(FORM_KEYS.map((key) => object(file)[key] ?? null));
}

/** The file after a save, or why it is refused. `checked` is a person saying that the name, the map
 * point and the words are right and may be public. */
export function savePage(
  current: PageFile,
  input: PageInput,
  { row, checked, seen }: { row: PoolProperty; checked: boolean; seen: string },
): PageFile | { problem: string } {
  if (seen !== pageStamp(current)) return { problem: "Someone changed this page since you opened it. Reload it, then make your change again." };
  const shown = text(current.since) !== "";
  if (shown && input.address !== text(current.address)) return { problem: "The page has been public at its address, so the address stays." };
  const next: PageFile = {
    ...current,
    address: input.address,
    card: input.card,
    rules: input.rules,
    answers: input.answers,
    words: input.words,
  };
  delete next.map_radius;
  delete next.rating;
  if (input.map_radius !== null) next.map_radius = input.map_radius;
  if (input.rating) next.rating = input.rating;
  if (checked) {
    const read = publicFacts(row, null);
    if (!read.facts) return { problem: `The page cannot be checked yet: ${read.problems.join("; ")}.` };
    if (!row.name.trim()) return { problem: "Give the property a name first." };
    next.checked = { name: row.name.trim(), point: `${read.facts.lat}, ${read.facts.lng}`, facts: factsBesideWords(read.facts) };
  }
  const wrong = input.address ? addressProblem(input.address) : null;
  if (wrong) return { problem: `Not saved: ${wrong}.` };
  const details = readPageDetails(next);
  if (details.leftOff.length > 0) return { problem: `Not saved. A page could not show ${details.leftOff.join("; ")}.` };
  if (details.show && details.missing.length > 0) return { problem: `Not saved, because the page is public and needs ${details.missing.join("; ")}.` };
  return next;
}

export type SwitchFacts = {
  row: PoolProperty;
  ratePct: number | null;
  closed: boolean;
  /** Photos on the page's list that are in the folder. */
  photos: number;
  /** Screenshots of the owner's own words on file. */
  ownerReplies: number;
  /** Addresses other houses have. */
  taken: string[];
};

/** What a house still needs before its page can be shown. */
export function switchNeeds(file: unknown, { row, ratePct, closed, photos, ownerReplies, taken }: SwitchFacts): string[] {
  const details = readPageDetails(file);
  const read = publicFacts(row, ratePct);
  return [
    ...(closed ? ["the property to be open, because it is closed"] : []),
    ...((row.g2_terms_agreed ?? "").trim().toLowerCase() === "yes" ? [] : [`${TERMS_LABEL} set to Yes`]),
    ...(ownerReplies > 0 ? [] : ["a screenshot of the owner's yes to the fee and to using the photos"]),
    ...(photos > 0 ? [] : ["a photo on the page"]),
    ...(read.facts ? [] : read.problems),
    ...details.missing,
    ...(taken.includes(details.address) ? [`another address, because /${details.address} is another house's`] : []),
  ];
}

/** The file with the page switched on, or why it is refused. `ownerYes` is the person's own tick
 * that the saved screenshot shows the owner's agreement: no field can say that. */
export function switchOn(
  current: PageFile,
  facts: SwitchFacts,
  { ownerYes, who, today }: { ownerYes: boolean; who: string; today: string },
): PageFile | { problem: string } {
  const needs = switchNeeds(current, facts);
  if (needs.length > 0) return { problem: `Not shown yet. The page needs ${needs.join("; ")}.` };
  if (!ownerYes) return { problem: "Look at the owner's screenshot first, and tick that it shows their yes." };
  return { ...current, show: true, since: text(current.since) || today, agreement_checked: { by: who, on: today } };
}

/** Always allowed: a page can come down at any time, whatever else is wrong with it. */
export function switchOff(current: PageFile): PageFile {
  return { ...current, show: false };
}
