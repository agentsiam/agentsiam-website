import type { Locale } from "@/i18n/config";

/**
 * Copy and facts for /chiang-mai-for-remote-work, the guest landing page for remote
 * workers staying a month or more.
 *
 * Why the prose is here and not in the dictionaries: it is long-form and English only
 * until the Thai and Chinese are written in one pass (R9), which is the same trade
 * `src/lib/editorial.ts` makes and for the same reason. The route is published in the
 * locales `REMOTE_WORK.publishedIn` names, and the sitemap and hreflang read that list.
 *
 * Where each fact comes from, so a change goes to its owner first (GC7, C20):
 * - Air quality: the `when-to-visit-chiang-mai` article and its IQAir sources. This page
 *   quotes one reading and links there for the rest.
 * - Areas: the `where-to-stay-in-chiang-mai` article. One line per area, then a link.
 * - What a guest gets before booking a home we find: the live `hfr` copy (photos, exact
 *   location, a speed test from the owner, the total price, what is included, the deposit)
 *   and the G2 record in agentsiam-consulting `as-context/00-narrative-system/
 *   narrative-system.md` (you pay AgentSiam, the owner looks after the home).
 * - The DTV visa: the Royal Thai Embassy, Washington D.C. DTV page, checked 07/12/2026. The
 *   official e-Visa site renders nothing to a fetcher, so its own figures are unread. The
 *   facts that page does not state (stay per entry, extension length, the fee in baht) are
 *   left off rather than taken from secondary coverage.
 * - Tax residence: the Revenue Department's English page, "more than 180 days" in a
 *   calendar year. The consulting nomad plan wrote "180 days or more"; the source wins.
 *
 * No rent ranges and no market prices, matching the where-to-stay guide.
 *
 * The page is /properties adapted for remote workers (Paul, 07/12/2026): the homes that
 * take a stay of a month or more, as tiles and a map, with the decisions a remote worker
 * makes around them. Each home speaks on its own card; the prose says only what holds for
 * every home (tone of voice rule 10). Remote workers look in Nimman and Santitham first,
 * and where no listed home is there the page says so and offers the finding service (G2).
 * Internet is a speed test per home, never a plan figure from one house's profile.
 */

export type RemoteWorkTable = {
  title: string;
  head: string[];
  rows: string[][];
  note: string;
};

export type RemoteWorkBody = {
  metaTitle: string;
  metaDesc: string;
  crumb: string;
  eyebrow: string;
  h1: string;
  intro: string;
  ctaPrimary: string;
  ctaSecondary: string;
  /** The grid's heading, with {n} for the count. */
  gridTitle: string;
  gridTitleOne: string;
  gridSub: string;
  /** Shown only while no listed home is in Nimman or Santitham. */
  gridGap: string;
  gridSearch: string;
  /** The hero's side panel: four facts in data type, each with its label. */
  glance: { k: string; v: string }[];
  /** The first screen, short enough to be lifted whole by an answer engine. */
  answers: { q: string; a: string }[];
  air: { heading: string; body: string[]; table: RemoteWorkTable; link: string };
  areas: { heading: string; body: string; table: RemoteWorkTable; link: string };
  /** The finding service for a home not in the grid: what is sent first, and its limit. */
  before: { heading: string; body: string; rows: { k: string; v: string }[]; limit: string };
  visa: { heading: string; body: string[]; link: string };
  fit: { heading: string; suitsTitle: string; suits: string[]; twiceTitle: string; twice: string[] };
  ask: { heading: string; body: string; primary: string; secondary: string };
  faqTitle: string;
  faq: { q: string; a: string }[];
  limitsTitle: string;
  limits: string;
  sourcesTitle: string;
  relatedTitle: string;
  related: { label: string; path: string }[];
};

export const REMOTE_WORK: {
  path: string;
  datePublished: string;
  dateModified?: string;
  checkedOn: string;
  publishedIn: readonly Locale[];
  body: Partial<Record<Locale, RemoteWorkBody>>;
  sources: { name: string; url: string }[];
} = {
  path: "/chiang-mai-for-remote-work",
  datePublished: "2026-12-07",
  checkedOn: "2026-12-07",
  publishedIn: ["en"],
  body: {
    en: {
      metaTitle: "Chiang Mai for remote work: homes by the month, areas, visa",
      metaDesc:
        "Homes in Chiang Mai for a month or more of remote work, with the months to avoid, the area for a working week, the DTV visa and the 180-day tax rule.",
      crumb: "Chiang Mai for remote work",
      eyebrow: "Remote work · a month or more",
      h1: "Homes in Chiang Mai for a month of remote work.",
      intro:
        "Every home below takes a stay of a month or more. Under them, the inconvenient part first: the months smoke settles over the valley, then which area suits a working week, what you see before you book and what the visa asks of you, each with its source.",
      ctaPrimary: "See the homes",
      ctaSecondary: "Where to stay, area by area",
      gridTitle: "{n} homes that take a month or more",
      gridTitleOne: "One home that takes a month or more",
      gridSub: "Prices are per night from; a stay of a month is quoted for your dates. Open a home for its photos, its facts and what it is not.",
      gridGap: "None of these is in Nimman or Santitham yet, the two areas remote workers look at first. For those, we find a privately owned home for your dates.",
      gridSearch: "Search with your own dates and filters",
      glance: [
        { k: "Best months", v: "November to January" },
        { k: "Plan around", v: "Late February to April" },
        { k: "Look first in", v: "Nimman, Santitham" },
        { k: "Tax resident after", v: "More than 180 days a year" },
      ],
      answers: [
        {
          q: "Is Chiang Mai good for remote work?",
          a: "For most of the year, yes. Long stays are common enough here that monthly rates exist, and in Nimman most cafés are half full of people working. The exception is burning season, late February to April, when smoke from agricultural and forest fires settles over the city. Choose your dates around it.",
        },
        {
          q: "Which months should a remote worker avoid?",
          a: "Late February through March, and often into early April. March is usually the worst: on 29 March 2026 IQAir recorded an index of 263 in Chiang Mai, with PM2.5 at 188 micrograms per cubic metre. November to January is the clearest and the busiest.",
        },
        {
          q: "Which area is best for working?",
          a: "Nimman, if you work from cafés and co-working and want them on foot. Santitham, next door, for the same cafés within a walk at a lower daily cost. Chang Khlan, if you would rather have the Old City and the river both within walking distance.",
        },
        {
          q: "Is the internet fast enough?",
          a: "It varies from home to home, so ask before you book rather than trust a listing. For a home we find for you, the owner sends a speed test from the home, and we pass it on with the photos and the exact location.",
        },
      ],
      air: {
        heading: "Which months to come, and which to plan around",
        body: [
          "Every year between roughly late February and April, farmland and forest burn across northern Thailand and its neighbours, and Chiang Mai sits in a bowl of hills that holds the smoke. It is seasonal, not a description of the city: IQAir puts Chiang Mai's 2025 annual average PM2.5 at 18.2 micrograms per cubic metre, which it classes as moderate.",
          "For someone who works indoors all day, the month matters more than the street. If your stay falls in burning season, a well-sealed home with a purifier sized for the room is worth more than any view, and a typical air conditioner is not a substitute for fine-particle filtration.",
        ],
        table: {
          title: "The working year in Chiang Mai",
          head: ["Roughly", "What it is", "For a month of work"],
          rows: [
            [
              "November to January",
              "Cool, dry, clearest air",
              "The easiest months to work from here, and the busiest, so homes go early.",
            ],
            [
              "Late February to April",
              "Hot, and burning season",
              "Plan around the air: check the index each morning and work from a sealed room with a purifier. March is usually the worst.",
            ],
            [
              "May to October",
              "Green and wet",
              "Rain usually comes in afternoon bursts. Among the quietest months, with more homes to choose from.",
            ],
          ],
          note: "Season boundaries move by a few weeks each year. The 2026 readings are instantaneous IQAir measurements on the dates given, not monthly averages.",
        },
        link: "The full air-quality readings, by date",
      },
      areas: {
        heading: "Which area suits a working week",
        body: "Picture an ordinary Tuesday: where you work, where you eat twice a day, and how you get between them. All four central areas are a short ride from each other, so the choice is what sits on your doorstep. Tell us the area you want, or say anywhere in Chiang Mai, and we look there.",
        table: {
          title: "Four central areas for a month of work",
          head: ["Area", "Suits", "Think twice if"],
          rows: [
            [
              "Nimman",
              "Working from cafés and co-working on foot, eating out without a ride",
              "You want the temples on the doorstep, or a lower monthly cost",
            ],
            [
              "Santitham",
              "Long stays where daily cost matters, with Nimman's cafés within a walk",
              "You want sights within walking distance",
            ],
            [
              "Old City",
              "A first visit of a few nights, with no vehicle",
              "You are staying a month with a car",
            ],
            [
              "Chang Khlan",
              "The Old City and the river both on foot, local markets, late food",
              "You need quiet at all hours",
            ],
          ],
          note: "A wrong choice of area costs you some minutes each day, not the month.",
        },
        link: "Where to stay in Chiang Mai, area by area",
      },
      before: {
        heading: "Not in the list? We find one",
        body: "If none of these fits, or you want Nimman or Santitham, send your dates, area and budget. We look for privately owned homes, from their owners and never from other agents, and before you decide we send the same things for each one, so you can judge the home and the line yourself.",
        rows: [
          { k: "Internet", v: "A speed test from the owner, taken at the home" },
          { k: "Where it is", v: "Photos and the exact location" },
          { k: "Price", v: "One total for your dates, paid to AgentSiam" },
          { k: "Included", v: "Utilities, cleaning and internet, stated for that home" },
          { k: "Deposit", v: "Agreed for that home and stated before you pay" },
        ],
        limit: "During a stay in a home found this way, the owner looks after it, and we tell you that before you book, so you know who answers if something in the house goes wrong.",
      },
      visa: {
        heading: "The visa and the 180-day tax rule",
        body: [
          "Thailand's Destination Thailand Visa (DTV) has a workcation category for digital nomads, remote workers and freelancers. The Royal Thai Embassy in Washington lists it as valid for five years and asks for bank statements for the last three months each ending at no less than 500,000 THB. An extension of stay is arranged with the Immigration Bureau once you are in Thailand. Fees and the document list differ by embassy, so check the one you apply through.",
          "Tax is a separate question from the visa. Thailand's Revenue Department treats anyone in the country for more than 180 days in a calendar year as a resident for tax purposes, so a long stay can make you one. We find and manage homes; we are not a visa or tax adviser. Take advice on your own position.",
        ],
        link: "Apply through the official Thai e-Visa site",
      },
      fit: {
        heading: "Who a month here suits",
        suitsTitle: "Suits",
        suits: [
          "Working from home or cafés, with a stay of a month or more",
          "Dates between May and January",
          "Wanting a whole house to yourself rather than a room in a building",
          "Wanting a speed test from the home before you commit",
        ],
        twiceTitle: "Think twice if",
        twice: [
          "Your only window is March, unless you will plan around the air",
          "You need a building with a front desk and a gym, which is a serviced apartment rather than a house",
          "You are staying under a week, when a hotel in the Old City is simpler",
        ],
      },
      ask: {
        heading: "Send your dates, and we reply with homes that fit",
        body: "Tell us your dates, bedrooms, area, budget and what the home must have, a desk or a fast line included. We look for privately owned homes, from owners and never from other agents, and send each with its total price.",
        primary: "Tell us your dates",
        secondary: "Where to stay, area by area",
      },
      faqTitle: "Questions remote workers ask",
      faq: [
        {
          q: "Is Chiang Mai good for digital nomads in 2026?",
          a: "For most of the year, yes: long stays are common, monthly rates exist, and Nimman's cafés are used to laptops. Plan around burning season, late February to April, when smoke settles over the valley. In March 2026 IQAir recorded readings of 263 on 29 March and 233 on 30 March.",
        },
        {
          q: "What is the best month to work remotely from Chiang Mai?",
          a: "November to January, when the weather is cool and dry and the air is clearest. It is also the busiest stretch. May to October is quieter, with rain that usually comes in afternoon bursts.",
        },
        {
          q: "Where do digital nomads stay in Chiang Mai?",
          a: "Most choose Nimman for cafés and co-working on foot, or Santitham next door for a lower daily cost. Chang Khlan suits people who want the Old City and the river both within walking distance.",
        },
        {
          q: "How fast is the internet in Chiang Mai houses?",
          a: "It varies from home to home, so ask for a test rather than a promise. For a home we find for you, the owner sends a speed test from the home before you book, and we pass it on with the photos and the exact location.",
        },
        {
          q: "Can I work remotely in Thailand on a DTV visa?",
          a: "The DTV has a workcation category for digital nomads, remote workers and freelancers. The Royal Thai Embassy in Washington lists it as valid for five years and asks for three months of bank statements each ending at no less than 500,000 THB. Check the requirements of the embassy you apply through.",
        },
        {
          q: "Do I pay tax in Thailand if I stay six months?",
          a: "Thailand's Revenue Department treats anyone in the country for more than 180 days in a calendar year as a resident for tax purposes. Whether that leaves you with tax to pay depends on your income and where it is earned, so take advice on your own position.",
        },
        {
          q: "Can you find a house for a month near Nimman?",
          a: "Yes, ask. Choose the area in the request form, or say anywhere in Chiang Mai, and we tell you plainly if we cannot find a match.",
        },
      ],
      limitsTitle: "What this page does not settle",
      limits:
        "Air-quality figures are instantaneous IQAir readings on the dates given, not monthly averages, and burning season varies in timing and severity each year. The visa facts are the Royal Thai Embassy in Washington's own wording, checked on the date above; other embassies' fees and document lists differ, and the official e-Visa site is the final word. We find and manage homes in Chiang Mai; we are not an air-quality authority, a visa agent or a tax adviser.",
      sourcesTitle: "Sources",
      relatedTitle: "Read next",
      related: [
        { label: "Houses for rent in Chiang Mai, by the month", path: "/house-for-rent-chiang-mai" },
        { label: "Where to stay in Chiang Mai, area by area", path: "/journal/where-to-stay-in-chiang-mai" },
        { label: "When to come to Chiang Mai", path: "/journal/when-to-visit-chiang-mai" },
        { label: "Nimman", path: "/destinations/nimman" },
        { label: "Santitham", path: "/destinations/santitham" },
        { label: "Chang Khlan", path: "/destinations/chang-khlan" },
      ],
    },
  },
  sources: [
    {
      name: "Chiang Mai Air Quality Index and Thailand Air Pollution (IQAir)",
      url: "https://www.iqair.com/air-quality/thailand/chiang-mai/chiang-mai",
    },
    {
      name: "Chiang Mai among top 10 most polluted cities in the world, 27 March 2026 (IQAir)",
      url: "https://www.iqair.com/th-en/newsroom/chiang-mai-among-top-10-most-polluted-cities-in-the-world-3-27-2026",
    },
    {
      name: "Destination Thailand Visa (DTV) (Royal Thai Embassy, Washington D.C.)",
      url: "https://washingtondc.thaiembassy.org/en/page/dtv-visa",
    },
    {
      name: "Thailand Electronic Visa, official application site",
      url: "https://www.thaievisa.go.th",
    },
    {
      name: "Personal Income Tax: taxable person (Revenue Department of Thailand)",
      url: "https://www.rd.go.th/english/6045.html",
    },
  ],
};

/** The e-Visa link the visa section points at. One of the sources above, named once. */
export const EVISA_URL = "https://www.thaievisa.go.th";
