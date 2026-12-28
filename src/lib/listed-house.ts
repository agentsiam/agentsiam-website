import type { Locale } from "@/i18n/config";
import type { PublicFacts } from "@/lib/property-facts";

/**
 * A house with a pool row and a page on agentsiam.com. Everything on that page comes from the
 * document store: the facts from its row, and the words and the rest from page.json in its photo
 * folder. This file holds the shapes and nothing else; the reading is src/lib/admin/house-page.ts,
 * and the values are written by scripts/build-listed-houses.mjs.
 */

/** What the lists, the map and the search need. It reaches the browser, so no CRM ID and no page
 * text belongs here. */
export type ListedHouse = {
  slug: string;
  title: string;
  /** The row's run_by is agentsiam. Left out for a house its owner looks after. */
  runByUs?: true;
  /** Metres, when the default circle would leave the house outside it. */
  mapRadius?: number;
  rating?: { value: number; count?: number; source: string; givenOn: string };
  facts: PublicFacts;
};

export const RULES = ["no-pets", "no-smoking-indoors", "no-events", "children-on-stairs"] as const;
export type HouseRule = (typeof RULES)[number];

/** The questions a house answers for itself, each with the standard answers the site has in every
 * language. A house whose answer is none of these writes its own. */
export const STANDARD_ANSWERS = {
  pets: ["ask", "yes", "not-set"],
  parking: ["gated"],
  min_stay: ["month", "owner-sets"],
  address: ["agreed", "confirmed"],
  exact: ["published"],
  pool: ["private", "private-overlooked"],
} as const satisfies Record<string, readonly string[]>;
export type HouseQuestion = keyof typeof STANDARD_ANSWERS;
export const QUESTIONS = Object.keys(STANDARD_ANSWERS) as HouseQuestion[];

export type HouseWords = {
  tagline: string;
  /** One entry a paragraph. */
  description: string[];
  /** The page's title and description on Google. */
  title: string;
  summary: string;
  /** Its own answers, where no standard one is true of it. */
  answers: Partial<Record<HouseQuestion, string>>;
  /** Further lines for "limits to know before booking". */
  limits: string[];
  /** Facts the row has no column for, such as the land. */
  facts: { label: string; value: string }[];
  /** What the price leaves out. */
  price_note: string;
};

export type HousePage = {
  /** What the share card shows, in English, after the house's name. */
  card: string;
  rules: HouseRule[];
  answers: Partial<Record<HouseQuestion, string>>;
  words: Record<Locale, HouseWords>;
};
