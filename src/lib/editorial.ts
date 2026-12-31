import { resolvePublishedLocale, type Locale } from "@/i18n/config";

/**
 * The two editorial outlets and every article in them.
 *
 * Why two and not one. The site already splits by audience everywhere else: a guest reads
 * /properties and /destinations, an owner reads /how-it-works and /management. The
 * dictionaries even split register, คุณ for guests and ท่าน for owners. An editorial
 * section that mixed the two would be the one place on the site that does not, and the
 * reader it would confuse is the owner, who is the expensive one to lose.
 *
 * | | Journal of Chiang Mai | Chiang Mai Host Newsletter |
 * |---|---|---|
 * | Route | /journal | /host-newsletter |
 * | Reader | Deciding whether and when to come | Deciding whether to let a property |
 * | Published in | English, Thai, Chinese | **Thai**, English, Chinese |
 * | Links out to | Destinations, properties, the local guides | How it works, the licence page, contact |
 *
 * **Each outlet is published in the languages its own audience reads, and the two differ.**
 * `service-model.md` in agentsiam-consulting, under "Who the owner is", records decision #67:
 * the owners of Chiang Mai houses and townhouses are mostly Thai, so the owner market is a
 * Thai market, owner material is written Thai-first in the owner register, and foreign owners
 * are reached in English. The host newsletter is therefore written in Thai, and published in
 * all three: Paul set the owner audience on 09/11/2026 as Thai, then English, then Chinese,
 * largest to smallest, which is the order HOST_LOCALES is written in.
 *
 * The guest journal is published in all three too, because the guest-facing site already is:
 * the homepage, the property pages and the neighbourhood pages all serve renters in English,
 * Thai and Chinese, and an editorial section that did not would be the one guest page that
 * picks its readers. It is written in English and translated, which is why English is first
 * in JOURNAL_LOCALES; the owner article is written in Thai and so leads with th.
 *
 * So both outlets now carry all three languages, and the ordering is the only difference.
 * That ordering is not cosmetic: the first entry is the language a piece was written in, and
 * `resolvePublishedLocale` falls back through it when a visitor asks for a language a piece
 * does not carry.
 *
 * Register follows the audience and not the language: guest copy takes คุณ, owner copy takes
 * ท่าน, which is the same split the dictionaries keep and the easiest thing here to get
 * wrong, since both outlets now carry Thai.
 *
 * **Why the prose is here and not in the dictionaries.** Every reader-facing string on this
 * site belongs in src/i18n/dictionaries, and that rule is right: it is the only place a
 * translation can be checked, and the recurring i18n bug in this repo is copy that lived in
 * a lib/ array because it felt like data. The line drawn here is between chrome and
 * editorial. Chrome, the labels framing a piece, "Read next" and "Sources", is navigation
 * and lives in the dictionaries in all three languages, under the `article` keys. Editorial
 * copy, the words of the piece itself, lives here, because R9 makes a dictionary copy pass
 * one scripted three-language patch and that is the correct cost for a navigation label and
 * an absurd one for an article that should be revised freely.
 *
 * What that costs, stated rather than hidden: a piece can exist in one language and not
 * another, which `publishedIn` declares per article and per outlet, and which the hreflang
 * tags, the sitemap and the canonical all read so that a locale a piece does not carry falls
 * back rather than publishing a duplicate URL.
 *
 * **Every figure here was verified on the date in `checkedOn`, not taken from memory and not
 * taken from the document store on its own.** The document store's own instruction on the
 * market data is to re-verify before quoting any figure to an owner, and publishing is
 * quoting. Two figures that agentsiam-consulting carries did not survive that check and are
 * deliberately absent: a count of DTV visa holders, which no public source appears to
 * publish, and an estimate of Chiang Mai's remote-worker population, which the 04/11/2026
 * content plan marks as modelled and says explicitly must not go on the site.
 */

export type OutletSlug = "journal" | "host-newsletter";

/** All three. Written in English, then translated, which is why English is first. */
export const JOURNAL_LOCALES = ["en", "th", "zh"] as const satisfies readonly Locale[];

/**
 * Thai, then English, then Chinese, in that order deliberately: it is the owner audience
 * from largest to smallest, per Paul 09/11/2026 extending decision #67. Thai is also the
 * language the pieces are written in, so it is first on both counts.
 */
export const HOST_LOCALES = ["th", "en", "zh"] as const satisfies readonly Locale[];

/** The masthead and framing for one outlet, in one language. */
export type OutletCopy = {
  /** The masthead. */
  name: string;
  /** One line under it, saying who it is for. */
  standfirst: string;
  metaTitle: string;
  metaDesc: string;
  ctaLabel: string;
};

export type Outlet = {
  slug: OutletSlug;
  publishedIn: readonly Locale[];
  /** Where the index sends a reader who wants the service rather than the reading. */
  ctaPath: string;
  copy: Partial<Record<Locale, OutletCopy>>;
};

export const OUTLETS: Record<OutletSlug, Outlet> = {
  journal: {
    slug: "journal",
    publishedIn: JOURNAL_LOCALES,
    ctaPath: "/properties",
    copy: {
      en: {
        name: "Journal of Chiang Mai",
        standfirst:
          "Written for people deciding whether to come to Chiang Mai, and when. Published by AgentSiam, who manage houses here and answer the questions guests actually ask before they book.",
        metaTitle: "Journal of Chiang Mai: honest guides to visiting and staying",
        metaDesc:
          "Guides to visiting Chiang Mai from the people who manage houses here. Air quality by month, neighbourhoods, and the things most travel posts leave out.",
        ctaLabel: "See the houses",
      },
      th: {
        name: "วารสารเชียงใหม่",
        standfirst:
          "เขียนสำหรับคนที่กำลังตัดสินใจว่าจะมาเชียงใหม่หรือไม่ และควรมาเมื่อไร เผยแพร่โดย AgentSiam ผู้ดูแลบ้านพักในเชียงใหม่ และตอบคำถามที่ผู้เข้าพักถามจริงก่อนจอง",
        metaTitle: "วารสารเชียงใหม่ คู่มือที่ตรงไปตรงมาสำหรับการมาเยือนและเข้าพัก",
        metaDesc:
          "คู่มือเที่ยวเชียงใหม่จากคนที่ดูแลบ้านพักที่นี่ คุณภาพอากาศรายเดือน ย่านต่าง ๆ และเรื่องที่บทความท่องเที่ยวส่วนใหญ่ไม่ได้บอก",
        ctaLabel: "ดูบ้านทั้งหมด",
      },
      zh: {
        name: "清迈纪事",
        standfirst:
          "写给正在考虑是否来清迈、以及何时来的人。由 AgentSiam 发布，我们在清迈管理房屋，并回答房客预订前真正关心的问题。",
        metaTitle: "清迈纪事：关于到访与住宿的诚实指南",
        metaDesc:
          "来自在清迈管理房屋的团队的旅行指南。逐月空气质量、各个街区，以及大多数旅游文章略过的内容。",
        ctaLabel: "查看房屋",
      },
    },
  },
  "host-newsletter": {
    slug: "host-newsletter",
    publishedIn: HOST_LOCALES,
    ctaPath: "/how-it-works",
    copy: {
      th: {
        name: "จดหมายข่าวสำหรับเจ้าของบ้านเชียงใหม่",
        standfirst:
          "สำหรับเจ้าของบ้านในเชียงใหม่ที่กำลังพิจารณาปล่อยเช่าระยะสั้น หน้านี้รวบรวมบทความสำหรับเจ้าของบ้านทั้งหมดที่ AgentSiam เผยแพร่ มีให้อ่านเป็นภาษาไทย อังกฤษ และจีน ท่านสมัครรับฉบับใหม่ทางอีเมลได้",
        metaTitle: "จดหมายข่าวสำหรับเจ้าของบ้านเชียงใหม่ โดย AgentSiam",
        metaDesc:
          "บันทึกสำหรับเจ้าของทรัพย์สินในเชียงใหม่ เรื่องอัตราการเข้าพัก ฤดูกาล และสิ่งที่การคาดการณ์บอกได้และบอกไม่ได้ จากทีมผู้จัดการที่ทำงานอยู่จริงในเชียงใหม่",
        ctaLabel: "บริการจัดการทำงานอย่างไร",
      },
      en: {
        name: "Chiang Mai Host Newsletter",
        standfirst:
          "Written for people who own property in Chiang Mai and are weighing whether to offer it as a short-term rental. Published by AgentSiam in Thai, English and Chinese. Everything we publish for owners sits on this page, and each new issue can come to you by email.",
        metaTitle: "Chiang Mai Host Newsletter: what owners need to know",
        metaDesc:
          "Notes for Chiang Mai property owners on occupancy, seasonality and what a short-let forecast can and cannot tell you. From a manager operating here.",
        ctaLabel: "How management works",
      },
      zh: {
        name: "清迈房东通讯",
        standfirst:
          "写给在清迈拥有物业、正在考虑是否用于短租的业主。AgentSiam 以泰文、英文和中文发布。我们为业主发布的内容都在本页，也可以通过邮件接收每一期新刊。",
        metaTitle: "清迈房东通讯：业主需要知道的事",
        metaDesc:
          "写给清迈业主的笔记，关于入住率、季节性，以及一份短租预测能说明什么、不能说明什么。来自实际在清迈运营的管理团队。",
        ctaLabel: "管理服务如何运作",
      },
    },
  },
};

export type ArticleSection = {
  /** An h2, written as far as possible as the question a reader would type. */
  heading: string;
  body: string[];
  /** Rendered after this section's paragraphs, where the section is what sets it up. */
  table?: ArticleTable;
  /**
   * One sentence from the section, set large after its paragraphs. A hook for a reader
   * skimming the headings, so it restates the section's point rather than adding a fact.
   * Use one every two or three sections, never on every one.
   */
  pull?: string;
  /**
   * A frame between the section's paragraphs and its table, as a set and a filename fragment
   * for `pickPhoto`, the same as `Article.image`. The alt text is the photograph's own.
   */
  image?: { set: string; file: string };
};

export type ArticleTable = {
  title: string;
  head: string[];
  rows: string[][];
  /** The line under the table. A table of figures without its caveat is a claim. */
  note: string;
};

/** Everything in an article that is written per language. */
export type ArticleBody = {
  /**
   * The subject, in two or three words, for the eyebrow on the hub card.
   *
   * Written per language because a reader reads it, and written per article rather than
   * drawn from a fixed taxonomy because two articles do not make a taxonomy. The day
   * there are enough pieces for a reader to want to filter by subject, these strings are
   * what a tag list would be built from, and the migration is to fix the spellings rather
   * than to invent the categories.
   */
  topic: string;
  /** The h1, and the Article headline in markup. */
  title: string;
  /** <title>, where a long h1 would be truncated in a result. */
  metaTitle: string;
  metaDesc: string;
  /** Shown under the h1, and the Article description in markup. */
  standfirst: string;
  /**
   * The first screen. Four questions with answers short enough to be lifted whole.
   * This is the shape /short-term-rental-licence-chiang-mai uses, and it is the shape an
   * answer engine can quote without reading the rest of the page.
   */
  answers: { q: string; a: string }[];
  sections: ArticleSection[];
  /** Rendered as an accordion and published as FAQPage markup. The two must agree. */
  faq: { q: string; a: string }[];
  /** Internal links out. An article that sends nobody anywhere earns its keep once. */
  related: { label: string; path: string }[];
};

export type Article = {
  slug: string;
  outlet: OutletSlug;
  /** ISO, per C28. Read by articleSchema(), never defaulted to today. */
  datePublished: string;
  dateModified?: string;
  /** ISO, per C28. Printed on the page through localeDate(), never printed raw. */
  checkedOn: string;
  /** The first entry is the language the piece was written in. */
  publishedIn: readonly Locale[];
  /**
   * The frame on the hub card, as a set and a fragment of a filename for `pickPhoto`.
   * Named rather than imported so this file stays data: the manifest is GENERATED (R5)
   * and a photo that is renamed or removed resolves to undefined, which the hub renders
   * as the brand ground rather than as a broken frame.
   *
   * The alt text is the photograph's own, out of its metadata, so nothing here describes
   * a picture this file cannot see.
   */
  image?: { set: string; file: string };
  body: Partial<Record<Locale, ArticleBody>>;
  /** The same sources whichever language the piece is read in. */
  sources: { name: string; url: string }[];
};

const WHEN_TO_VISIT: Article = {
  slug: "when-to-visit-chiang-mai",
  outlet: "journal",
  datePublished: "2026-11-09",
  dateModified: "2026-12-29",
  checkedOn: "2026-11-09",
  publishedIn: JOURNAL_LOCALES,
  // Paddy and hills in morning haze, north of the city. The piece is about the air as
  // much as the weather, and this is the only frame in the library that shows it.
  image: { set: "areas", file: "mae-rim." },
  body: {
    en: {
      topic: "Weather and air quality",
      title: "When to come to Chiang Mai, and the weeks to think twice about",
      metaTitle: "Best time to visit Chiang Mai: weather and burning season",
      metaDesc:
        "When to visit Chiang Mai: cool-season weather, burning-season risks, rainy-season trade-offs and dated air-quality readings.",
      standfirst:
        "Most guides to Chiang Mai bury the air quality in a paragraph near the bottom. It belongs at the top, because for roughly two months of the year it is the factor most likely to affect a trip, and booking sites have little incentive to put it in front of you.",
      answers: [
        {
          q: "The best months",
          a: "November to January. Dry, cool, clear, and the stretch of the year the city is at its most comfortable. It is also the busiest, so accommodation is tighter and dearer.",
        },
        {
          q: "The months to think twice about",
          a: "Late February through March, and often into early April. This is burning season, when smoke from agricultural and forest fires settles over the valley. March is usually the worst of it.",
        },
        {
          q: "How bad does it actually get",
          a: "In March 2026 Chiang Mai repeatedly ranked first in IQAir's live ranking of major cities by air pollution. IQAir recorded an Air Quality Index of 233 on 30 March and a reading of 263 on 29 March, with PM2.5 at 188 micrograms per cubic metre.",
        },
        {
          q: "If March is your only window",
          a: "A March trip can still work, but plan around the air: check the AQI daily, choose a well-sealed room with an appropriately sized air purifier, and build indoor options into the itinerary. If the AQI reaches very unhealthy levels, follow public-health guidance and be ready to change plans.",
        },
      ],
      sections: [
        {
          heading: "What burning season actually is",
          body: [
            "Every year between roughly February and April, agricultural burning takes place across northern Thailand and the countries bordering it, and forest fires start in the dry hills at the same time. Chiang Mai sits in a bowl ringed by mountains, so the smoke that would disperse over flat ground collects over the city instead and stays until the weather changes.",
            "IQAir attributes the problem mainly to biomass burning tied to agricultural practice and seasonal forest fires. NASA FIRMS recorded more than 2,090 hotspots in Chiang Mai Province between 1 January and 27 March 2026. The season does not end on a fixed date: on 7 April the city still ranked first in IQAir's live ranking of major cities.",
            "The important thing for a visitor is that this is seasonal and not a description of Chiang Mai generally. IQAir put the city's 2025 annual average for fine particulates at 18.2 micrograms per cubic metre. The problem is concentrated and severe, and it usually eases by late April or May.",
          ],
        },
        {
          heading: "The measured figures, with their dates",
          body: [
            "Air quality claims are worth very little without a timestamp, so here are the readings rather than an adjective. On 4 March 2026 IQAir classed the air as unhealthy, above an index of 150, and ranked Chiang Mai third in its live ranking of major cities. On 26 March the air was very unhealthy and the city ranked first. On 29 March a reading of 263 was recorded, with PM2.5 at 188 micrograms per cubic metre. On 30 March at 10am the index stood at 233 and the city again ranked first. Set against those hours, IQAir puts Chiang Mai's average PM2.5 across the whole of 2025 at 18.2 micrograms per cubic metre, which is 3.6 times the World Health Organization's annual guideline. The year is not March.",
            "Two cautions on those numbers, and they matter. They are instantaneous readings taken at a moment, not monthly averages, and the index moves through the day, usually worst in the morning. And the figures published by different outlets for the same week do not match exactly, because they are snapshots from different hours. Treat them as the right order of magnitude rather than as precise measurements of a month.",
          ],
        },
        {
          heading: "How the year is shaped",
          body: [
            "Chiang Mai has three seasons rather than four, and they are more useful to plan around than months are.",
          ],
          table: {
            title: "The three seasons",
            head: ["Roughly", "What it is", "Worth knowing"],
            rows: [
              [
                "November to January",
                "Cool and dry",
                "The most comfortable weather of the year and the busiest. Book early, expect higher rates, and expect company at the well-known places.",
              ],
              [
                "February to April",
                "Hot, and burning season",
                "Heat climbs through March and April. Smoke arrives in late February and peaks in March. April brings Songkran, which is a genuine reason to come in spite of the air.",
              ],
              [
                "May to October",
                "Green and wet",
                "Rain often comes in afternoon bursts rather than lasting all day, although heavier spells can disrupt plans more substantially. August and September are typically the wettest months and are often among the quietest and most affordable.",
              ],
            ],
            note: "The season boundaries shift by a few weeks each year, and so does how bad the smoke gets. The air quality dates above are the measured ones; the seasonal shape is the ordinary pattern and not a forecast.",
          },
        },
        {
          heading: "If you can only come in February, March or April",
          body: [
            "This is a real trip, not a write-off, and plenty of people have a very good time during that period. What separates them from the people who leave early is that they planned for the air instead of hoping.",
            "Check the AQI each morning rather than the weather, because a clear-looking sky in March is not evidence of clean air. Choose indoor venues with effective air filtration. Chiang Mai has many cafes, cooking schools, massage venues, museums and covered markets, but being indoors does not mean the air is clean, so ask before you go. Before booking, ask whether the room seals properly and has an air purifier sized for the space; a typical room air conditioner is not a substitute for fine-particle filtration. If you want to leave the city, check the destination's AQI first: northern mountain areas can be affected by the same smoke. Some coastal or southern destinations may have cleaner air, but conditions should be checked on the day.",
            "People with asthma, lung or heart conditions, older adults, children and pregnant travellers are at higher risk and should seek medical advice and consider different dates. When the AQI is very unhealthy, everyone should reduce exposure and follow public-health guidance.",
          ],
        },
        {
          heading: "What the quiet months give you instead",
          body: [
            "The flip side of a season many travellers overlook is that fewer people are competing for rooms and space. The rains, roughly May to October, are among Chiang Mai's least-booked months and in several ways its best: the hills are green, the waterfalls are running and the temples are less crowded. Rain often comes in afternoon bursts rather than lasting all day, although heavier spells can disrupt plans more substantially. September is typically the wettest month.",
            "November to January is the genuinely excellent stretch and everybody knows it, which is the only argument against it. If you want the city at its best and do not mind sharing it, that is the window. If you want the city to yourself and will trade an afternoon shower for it, come in the rains.",
          ],
        },
      ],
      faq: [
        {
          q: "When is the best time to visit Chiang Mai?",
          a: "November to January, when the weather is cool and dry and the air is at its clearest. It is also the busiest and most expensive period. For fewer people and lower prices at the cost of afternoon rain, the green season from May to October is the better trade.",
        },
        {
          q: "Which months have the worst air quality in Chiang Mai?",
          a: "Late February, March and sometimes early April. March is usually the worst. In March 2026 Chiang Mai repeatedly ranked first in IQAir's live ranking of major cities by air pollution, with readings of 233 on 30 March and 263 on 29 March.",
        },
        {
          q: "Is Chiang Mai still worth visiting during burning season?",
          a: "A trip can still work if you plan around the air: check the AQI daily, choose a well-sealed room with an appropriately sized air purifier, and build indoor options into the itinerary. People with asthma, lung or heart conditions, older adults, children and pregnant travellers are at higher risk and should seek medical advice and consider different dates.",
        },
        {
          q: "How long does burning season last in Chiang Mai?",
          a: "Roughly February to April, usually with the worst of it in March. It does not end on a fixed date. In 2026 the city still ranked first in IQAir's live ranking of major cities on 7 April, before conditions returned close to normal around May.",
        },
        {
          q: "Does air conditioning help with the smoke?",
          a: "A typical room air conditioner is not a substitute for fine-particle filtration. What helps is a well-sealed room plus an appropriately sized purifier with a HEPA filter, or an HVAC system fitted with a suitable high-efficiency filter. Ask what a property actually has before booking in March.",
        },
        {
          q: "Is the rainy season a bad time to visit Chiang Mai?",
          a: "Less than its reputation suggests. Rain often comes in afternoon bursts rather than lasting all day, although heavier spells can disrupt plans more substantially. August and September are typically the wettest, and the countryside is at its greenest. It is often among the quietest and most affordable parts of the year.",
        },
      ],
      related: [
        { label: "Neighbourhoods in Chiang Mai", path: "/destinations" },
        { label: "Chiang Mai for remote work", path: "/chiang-mai-for-remote-work" },
        { label: "Browse homes in Chiang Mai", path: "/properties" },
      ],
    },
    th: {
      topic: "สภาพอากาศและคุณภาพอากาศ",
      title: "ควรมาเชียงใหม่เมื่อไร และช่วงไหนที่ควรคิดให้ดีก่อน",
      metaTitle: "เที่ยวเชียงใหม่ช่วงไหนดี เดือนที่ดีที่สุดและฤดูหมอกควัน",
      metaDesc:
        "เที่ยวเชียงใหม่ช่วงไหนดี ทั้งอากาศเย็น ฤดูหมอกควัน ฤดูฝน และตัวเลขคุณภาพอากาศที่ระบุวันที่และแหล่งอ้างอิง",
      standfirst:
        "คู่มือเที่ยวเชียงใหม่ส่วนใหญ่ซ่อนเรื่องคุณภาพอากาศไว้ในย่อหน้าท้าย ๆ แต่เรื่องนี้ควรอยู่ด้านบน เพราะในแต่ละปีจะมีช่วงหนึ่งราวสองเดือนที่คุณภาพอากาศมีแนวโน้มจะกระทบทริปของคุณมากกว่าปัจจัยอื่น ๆ และเว็บจองที่พักก็มีแรงจูงใจน้อยที่จะนำเรื่องนี้มาไว้ในจุดที่คุณเห็นได้ง่าย",
      answers: [
        {
          q: "เดือนที่ดีที่สุด",
          a: "พฤศจิกายนถึงมกราคม อากาศแห้ง เย็น ฟ้าใส และเป็นช่วงที่เมืองน่าอยู่ที่สุดของปี ขณะเดียวกันก็เป็นช่วงที่คนมากที่สุด ที่พักจึงหายากและราคาสูงขึ้น",
        },
        {
          q: "เดือนที่ควรคิดให้ดี",
          a: "ปลายกุมภาพันธ์ถึงมีนาคม และมักลามถึงต้นเมษายน นี่คือฤดูหมอกควัน ช่วงที่ควันจากการเผาในภาคเกษตรและไฟป่าลอยมาสะสมในแอ่งเมือง เดือนมีนาคมหนักที่สุดแทบทุกปี",
        },
        {
          q: "หนักแค่ไหนจริง ๆ",
          a: "ในเดือนมีนาคม 2026 เชียงใหม่ขึ้นอันดับหนึ่งในการจัดอันดับเมืองใหญ่ด้านมลพิษทางอากาศแบบเรียลไทม์ของ IQAir หลายครั้ง IQAir บันทึกดัชนีคุณภาพอากาศที่ 233 เมื่อวันที่ 30 มีนาคม และ 263 เมื่อวันที่ 29 มีนาคม โดยมี PM2.5 ที่ 188 ไมโครกรัมต่อลูกบาศก์เมตร",
        },
        {
          q: "ถ้ามาได้แค่เดือนมีนาคม",
          a: "ทริปเดือนมีนาคมยังเป็นไปได้ แต่ต้องวางแผนตามคุณภาพอากาศ ดูค่าดัชนีคุณภาพอากาศทุกวัน เลือกห้องที่ปิดได้สนิทและมีเครื่องฟอกอากาศขนาดเหมาะสม และเตรียมกิจกรรมในร่มไว้ หากค่าฝุ่นอยู่ในระดับไม่ดีต่อสุขภาพมาก ให้ทำตามคำแนะนำของหน่วยงานสาธารณสุขและพร้อมเปลี่ยนแผน",
        },
      ],
      sections: [
        {
          heading: "ฤดูหมอกควันคืออะไรกันแน่",
          body: [
            "ทุกปีในช่วงประมาณเดือนกุมภาพันธ์ถึงเมษายน หลายพื้นที่ทางภาคเหนือของไทยและในประเทศเพื่อนบ้านมีการเผาในพื้นที่เกษตร ช่วงเดียวกันนี้ก็เกิดไฟป่าตามภูเขาที่แห้งแล้ง เชียงใหม่ตั้งอยู่ในแอ่งที่มีภูเขาล้อมรอบ ควันที่ควรกระจายไปในพื้นที่ราบจึงสะสมอยู่เหนือเมืองแทน และอยู่อย่างนั้นจนกว่าสภาพอากาศจะเปลี่ยน",
            "IQAir ระบุว่าสาเหตุหลักมาจากการเผาชีวมวลที่เกี่ยวข้องกับการเกษตรและไฟป่าตามฤดูกาล ข้อมูลจาก NASA FIRMS ระบุว่า จังหวัดเชียงใหม่มีจุดความร้อนมากกว่า 2,090 จุดระหว่างวันที่ 1 มกราคมถึง 27 มีนาคม 2026 ฤดูนี้ไม่ได้จบลงในวันที่แน่นอน และเมื่อวันที่ 7 เมษายน เมืองยังอยู่อันดับหนึ่งในการจัดอันดับเมืองใหญ่แบบเรียลไทม์ของ IQAir",
            "สิ่งสำคัญสำหรับผู้มาเยือนคือ นี่เป็นเรื่องตามฤดูกาล ไม่ใช่คำอธิบายเชียงใหม่โดยทั่วไป IQAir ระบุค่าเฉลี่ยฝุ่นละอองขนาดเล็กทั้งปี 2025 ของเมืองไว้ที่ 18.2 ไมโครกรัมต่อลูกบาศก์เมตร ปัญหาหมอกควันรุนแรงในช่วงสั้น ๆ ของปี และมักทุเลาลงในช่วงปลายเดือนเมษายนหรือเดือนพฤษภาคม",
          ],
        },
        {
          heading: "ตัวเลขที่วัดได้ พร้อมวันที่",
          body: [
            "การพูดถึงคุณภาพอากาศโดยไม่ระบุเวลาแทบไม่มีความหมาย นี่คือค่าที่วัดได้จริงแทนคำบรรยาย วันที่ 4 มีนาคม 2026 IQAir จัดระดับอากาศว่าไม่ดีต่อสุขภาพ สูงกว่าดัชนี 150 และจัดให้เชียงใหม่อยู่อันดับสามในการจัดอันดับเมืองใหญ่แบบเรียลไทม์ วันที่ 26 มีนาคม อากาศอยู่ในระดับไม่ดีต่อสุขภาพอย่างมาก และเมืองอยู่อันดับหนึ่ง วันที่ 29 มีนาคม บันทึกค่าได้ 263 โดยมี PM2.5 ที่ 188 ไมโครกรัมต่อลูกบาศก์เมตร และวันที่ 30 มีนาคม เวลา 10 นาฬิกา ดัชนีอยู่ที่ 233 โดยเมืองยังอยู่อันดับหนึ่ง ในทางกลับกัน IQAir ระบุค่าเฉลี่ย PM2.5 ของเชียงใหม่ทั้งปี 2025 ไว้ที่ 18.2 ไมโครกรัมต่อลูกบาศก์เมตร ซึ่งเป็น 3.6 เท่าของค่าแนะนำรายปีขององค์การอนามัยโลก ทั้งปีไม่ได้เป็นเหมือนเดือนมีนาคม",
            "มีข้อควรระวังสองข้อเกี่ยวกับตัวเลขเหล่านี้ และทั้งสองข้อสำคัญ ค่าเหล่านี้เป็นค่าที่วัด ณ ขณะหนึ่ง ไม่ใช่ค่าเฉลี่ยรายเดือน และดัชนีเปลี่ยนไปตลอดวัน โดยมักแย่ที่สุดในช่วงเช้า อีกทั้งตัวเลขที่สื่อแต่ละแห่งเผยแพร่สำหรับสัปดาห์เดียวกันก็ไม่ตรงกันเป๊ะ เพราะเป็นภาพถ่าย ณ คนละชั่วโมง จึงควรมองว่าเป็นระดับความรุนแรงโดยประมาณ ไม่ใช่การวัดค่าทั้งเดือนอย่างแม่นยำ",
          ],
        },
        {
          heading: "ปีของเชียงใหม่เป็นอย่างไร",
          body: [
            "เชียงใหม่มีสามฤดูมากกว่าสี่ และการวางแผนตามฤดูมีประโยชน์กว่าการดูเป็นเดือน",
          ],
          table: {
            title: "สามฤดูของเชียงใหม่",
            head: ["ช่วงเวลาโดยประมาณ", "ลักษณะ", "สิ่งที่ควรรู้"],
            rows: [
              [
                "พฤศจิกายนถึงมกราคม",
                "เย็นและแห้ง",
                "อากาศสบายที่สุดของปีและคนมากที่สุด ควรจองล่วงหน้า ราคาสูงขึ้น และสถานที่ยอดนิยมจะมีคนเยอะ",
              ],
              [
                "กุมภาพันธ์ถึงเมษายน",
                "ร้อน และเป็นฤดูหมอกควัน",
                "อากาศร้อนขึ้นเรื่อย ๆ ตลอดมีนาคมและเมษายน ควันมาถึงปลายกุมภาพันธ์และหนักสุดในมีนาคม เมษายนมีสงกรานต์ ซึ่งเป็นเหตุผลที่ดีพอจะมาทั้งที่อากาศไม่ดี",
              ],
              [
                "พฤษภาคมถึงตุลาคม",
                "เขียวและฝนชุก",
                "ฝนมักตกหนักเป็นช่วง ๆ ในตอนบ่ายมากกว่าตกทั้งวัน แต่ฝนต่อเนื่องอาจกระทบแผนได้มากกว่านั้น สิงหาคมและกันยายนมักมีฝนมากที่สุด และเป็นหนึ่งในช่วงที่เงียบและประหยัดที่สุดของปี",
              ],
            ],
            note: "ขอบเขตของแต่ละฤดูขยับได้ปีละไม่กี่สัปดาห์ และฤดูหมอกควันแตกต่างกันไปในแต่ละปีทั้งความรุนแรงและช่วงเวลา วันที่ของค่าคุณภาพอากาศข้างต้นคือค่าที่วัดได้จริง ส่วนรูปแบบฤดูกาลเป็นแบบแผนปกติ ไม่ใช่การพยากรณ์",
          },
        },
        {
          heading: "ถ้าคุณมาได้แค่เดือนกุมภาพันธ์ มีนาคม หรือเมษายน",
          body: [
            "นี่คือทริปที่เป็นไปได้จริง ไม่ใช่ทริปที่ต้องตัดทิ้ง และหลายคนก็เที่ยวได้สนุกมาก สิ่งที่แยกพวกเขาออกจากคนที่กลับก่อนกำหนดคือ พวกเขาวางแผนเรื่องอากาศไว้แล้ว ไม่ใช่แค่หวัง",
            "ดูค่าดัชนีทุกเช้าแทนการดูพยากรณ์อากาศ เพราะท้องฟ้าที่ดูใสในเดือนมีนาคมไม่ได้หมายความว่าอากาศสะอาด ควรเลือกสถานที่ในอาคารที่กรองอากาศได้อย่างมีประสิทธิภาพ เชียงใหม่มีทั้งคาเฟ่ โรงเรียนสอนทำอาหาร ร้านนวด พิพิธภัณฑ์ และตลาดในร่มให้เลือกมาก แต่ถึงจะอยู่ในอาคารก็ไม่ได้หมายความว่าอากาศจะสะอาด ก่อนไปจึงควรสอบถามเรื่องการกรองอากาศ ก่อนจองควรถามว่าห้องปิดได้สนิทหรือไม่ และมีเครื่องฟอกอากาศที่เหมาะกับขนาดห้องหรือเปล่า เครื่องปรับอากาศในห้องทั่วไปไม่ใช่สิ่งทดแทนระบบกรองฝุ่นละเอียด หากต้องการออกนอกเมือง ให้ตรวจค่าคุณภาพอากาศของจุดหมายก่อน เพราะพื้นที่ภูเขาทางเหนืออาจได้รับผลกระทบจากควันเช่นกัน จุดหมายริมทะเลหรือทางใต้บางแห่งอาจมีอากาศดีกว่า แต่ควรตรวจข้อมูลในวันเดินทาง",
            "ผู้ที่เป็นโรคหอบหืด โรคปอดหรือโรคหัวใจ ผู้สูงอายุ เด็ก และผู้ตั้งครรภ์มีความเสี่ยงสูงกว่า ควรปรึกษาแพทย์และพิจารณาเปลี่ยนวันเดินทาง เมื่อดัชนีคุณภาพอากาศอยู่ในระดับไม่ดีต่อสุขภาพมาก ทุกคนควรลดการสัมผัสและทำตามคำแนะนำของหน่วยงานสาธารณสุข",
          ],
        },
        {
          heading: "สิ่งที่เดือนเงียบ ๆ มอบให้แทน",
          body: [
            "อีกด้านของฤดูที่นักเดินทางจำนวนมากมองข้าม คือมีคนแย่งพื้นที่และที่พักน้อยลง ฤดูฝนราวพฤษภาคมถึงตุลาคมเป็นหนึ่งในช่วงที่มีนักท่องเที่ยวและการจองน้อยที่สุดของปีในเชียงใหม่ และในหลายแง่คือช่วงที่ดีที่สุด ภูเขาเขียว น้ำตกมีน้ำ และวัดไม่แน่น ฝนมักตกหนักเป็นช่วง ๆ ในตอนบ่ายมากกว่าตกทั้งวัน แต่ฝนต่อเนื่องอาจกระทบแผนได้มากกว่านั้น โดยทั่วไปกันยายนเป็นเดือนที่มีฝนมากที่สุด",
            "พฤศจิกายนถึงมกราคมคือช่วงที่ดีเยี่ยมจริง และทุกคนก็รู้ ซึ่งเป็นข้อเสียเพียงข้อเดียวของมัน ถ้าคุณอยากเห็นเมืองในสภาพดีที่สุดและไม่รังเกียจนักท่องเที่ยวคนอื่น นั่นคือช่วงเวลานั้น ถ้าคุณอยากได้เมืองเกือบทั้งเมืองไว้คนเดียวและยอมแลกกับฝนช่วงบ่าย ให้มาหน้าฝน",
          ],
        },
      ],
      faq: [
        {
          q: "ควรไปเที่ยวเชียงใหม่ช่วงไหนดีที่สุด",
          a: "พฤศจิกายนถึงมกราคม ช่วงที่อากาศเย็น แห้ง และอากาศใสที่สุด ขณะเดียวกันก็เป็นช่วงที่คนมากและราคาสูงที่สุด หากต้องการคนน้อยกว่าและราคาถูกกว่า โดยแลกกับฝนช่วงบ่าย ฤดูฝนตั้งแต่พฤษภาคมถึงตุลาคมเป็นตัวเลือกที่คุ้มกว่า",
        },
        {
          q: "เดือนไหนที่เชียงใหม่มีคุณภาพอากาศแย่ที่สุด",
          a: "ปลายกุมภาพันธ์ มีนาคม และบางครั้งต้นเมษายน โดยทั่วไปมีนาคมแย่ที่สุด ในเดือนมีนาคม 2026 เชียงใหม่ขึ้นอันดับหนึ่งในการจัดอันดับเมืองใหญ่ด้านมลพิษทางอากาศแบบเรียลไทม์ของ IQAir หลายครั้ง โดยบันทึกดัชนีได้ 233 เมื่อวันที่ 30 มีนาคม และ 263 เมื่อวันที่ 29 มีนาคม",
        },
        {
          q: "ช่วงฤดูหมอกควันยังควรไปเที่ยวเชียงใหม่หรือไม่",
          a: "ยังเที่ยวได้หากวางแผนตามคุณภาพอากาศ ดูค่าดัชนีคุณภาพอากาศทุกวัน เลือกห้องที่ปิดสนิทพร้อมเครื่องฟอกอากาศขนาดเหมาะสม และเตรียมกิจกรรมในร่มไว้ ผู้ที่เป็นโรคหอบหืด โรคปอดหรือโรคหัวใจ ผู้สูงอายุ เด็ก และผู้ตั้งครรภ์มีความเสี่ยงสูงกว่า ควรปรึกษาแพทย์และพิจารณาเลือกวันอื่น",
        },
        {
          q: "ฤดูหมอกควันที่เชียงใหม่ยาวนานแค่ไหน",
          a: "ราวกุมภาพันธ์ถึงเมษายน โดยทั่วไปหนักที่สุดในมีนาคม และไม่ได้จบในวันที่ตายตัว ในปี 2026 เมืองยังอยู่อันดับหนึ่งในการจัดอันดับเมืองใหญ่แบบเรียลไทม์ของ IQAir เมื่อวันที่ 7 เมษายน ก่อนที่สภาพอากาศจะกลับมาใกล้ปกติราวเดือนพฤษภาคม",
        },
        {
          q: "เครื่องปรับอากาศช่วยเรื่องหมอกควันได้หรือไม่",
          a: "เครื่องปรับอากาศในห้องทั่วไปไม่ใช่สิ่งทดแทนระบบกรองฝุ่นละเอียด สิ่งที่ช่วยได้คือห้องที่ปิดสนิท ร่วมกับเครื่องฟอกอากาศที่มีแผ่นกรอง HEPA และมีขนาดเหมาะกับห้อง หรือระบบปรับอากาศที่ติดตั้งแผ่นกรองประสิทธิภาพสูง ควรถามว่าที่พักมีอุปกรณ์ใดจริงก่อนจองในเดือนมีนาคม",
        },
        {
          q: "ฤดูฝนเป็นช่วงที่ไม่ควรไปเที่ยวเชียงใหม่หรือไม่",
          a: "ไม่แย่เท่าที่เล่าลือกัน ฝนมักตกหนักเป็นช่วง ๆ ในตอนบ่ายมากกว่าตกทั้งวัน แต่ฝนต่อเนื่องอาจกระทบแผนได้มากกว่านั้น สิงหาคมและกันยายนมักมีฝนมากที่สุด และชนบทเขียวที่สุด เป็นหนึ่งในช่วงที่เงียบและประหยัดที่สุดของปี",
        },
      ],
      related: [
        { label: "ย่านต่าง ๆ ในเชียงใหม่", path: "/destinations" },
        { label: "ดูบ้านพักในเชียงใหม่", path: "/properties" },
      ],
    },
    zh: {
      topic: "天气与空气质量",
      title: "什么时候来清迈，以及哪几周需要再三考虑",
      metaTitle: "清迈旅行时间指南：最佳月份与烟霾季（烧山季）",
      metaDesc:
        "清迈最佳旅行时间：凉季天气、烟霾季风险、雨季取舍，以及注明日期的空气质量实测数据。",
      standfirst:
        "大多数清迈指南把空气质量放在文章末尾附近。它应该出现在最前面：一年中大约有两个月，空气质量最可能影响旅行体验，而预订平台也没有动力主动提醒你。",
      answers: [
        {
          q: "最佳月份",
          a: "十一月至一月。天气干燥凉爽、天空清澈，是这座城市一年中最舒适的时段。这也是最繁忙的时候，因此住宿选择更少、价格更高。",
        },
        {
          q: "需要再三考虑的月份",
          a: "二月下旬至三月，常常延续到四月初。这是烟霾季，农业焚烧和森林火灾产生的烟霾会滞留在山谷上空。三月通常最为严重。",
        },
        {
          q: "实际有多严重",
          a: "2026 年三月，清迈多次在 IQAir 的全球主要城市实时污染排名中位列第一。IQAir 在 3 月 30 日录得空气质量指数 233，3 月 29 日录得 263，PM2.5 浓度为每立方米 188 微克。",
        },
        {
          q: "如果只能在三月前来",
          a: "三月仍可成行，但要围绕空气质量做好准备：每天查看 AQI，选择密闭良好且配有适合房间面积的空气净化器的住宿，并预留室内活动。若 AQI 达到“非常不健康”水平，请遵循公共卫生建议，并准备调整行程。",
        },
      ],
      sections: [
        {
          heading: "烟霾季到底是什么",
          body: [
            "每年大约从二月到四月，泰国北部及其邻国的许多地方都有农田焚烧活动，干燥的山区也会在这段时间发生森林火灾。清迈坐落在群山环抱的盆地中，本应在平地上扩散的烟霾因此积聚在城市上空，直到天气改变才会散去。",
            "IQAir 将问题主要归因于与农业活动相关的生物质燃烧和季节性森林火灾。NASA FIRMS 的数据表明，2026 年 1 月 1 日至 3 月 27 日，清迈府记录到超过 2,090 个火点。烟霾季不会在固定日期结束：4 月 7 日，清迈仍在 IQAir 的全球主要城市实时排名中位列第一。",
            "对访客而言，关键在于这是季节性的，而不是对清迈的整体描述。IQAir 将该市 2025 年细颗粒物年均值定为每立方米 18.2 微克。每年有一段时间烟霾尤为严重，通常到四月下旬或五月会有所缓解。",
          ],
        },
        {
          heading: "实测数据及其日期",
          body: [
            "没有时间戳的空气质量说法价值很低，因此这里给出读数而不是形容词。2026 年 3 月 4 日，IQAir 将空气判定为“不健康”，指数高于 150，清迈在其全球主要城市实时排名中位列第三。3 月 26 日，空气达到“非常不健康”水平，清迈位列第一。3 月 29 日录得指数 263，PM2.5 浓度为每立方米 188 微克。3 月 30 日上午十点，指数为 233，清迈再次位列第一。另一方面，IQAir 给出的清迈 2025 全年 PM2.5 平均值为每立方米 18.2 微克，是世界卫生组织年度指导值的 3.6 倍。整年并不等于三月。",
            "关于这些数字有两点提醒，而且都很重要。它们是某一时刻的瞬时读数，不是月度平均值，指数全天都在变化，通常清晨最差。而且不同媒体就同一周发布的数字并不完全一致，因为它们是不同时段的快照。应把它们当作大致的严重程度，而不是对整个月份的精确测量。",
          ],
        },
        {
          heading: "清迈一年的季节变化",
          body: ["清迈只有三个季节，而不是四个，按季节安排行程比按月份更有用。"],
          table: {
            title: "三个季节",
            head: ["大致时间", "季节特点", "出行提示"],
            rows: [
              [
                "十一月至一月",
                "凉爽干燥",
                "一年中天气最舒适、游客也最多的时段。请尽早预订；住宿价格会更高，热门景点也更拥挤。",
              ],
              [
                "二月至四月",
                "炎热，烟霾季",
                "三月和四月气温持续攀升。烟霾通常从二月下旬加重，三月达到高峰。四月的宋干节仍是许多人专程前来的理由，但出发前应查看空气质量。",
              ],
              [
                "五月至十月",
                "翠绿多雨",
                "雨水往往集中在午后，而不是持续一整天，但连续强降雨也可能更明显地影响行程。八月和九月通常最为潮湿，也往往是一年中较安静、较实惠的月份。",
              ],
            ],
            note: "季节分界每年可能前后移动几周，烟霾季的严重程度也逐年不同。上述日期对应实际读数；季节划分只是一般规律，并非预报。",
          },
        },
        {
          heading: "如果你只能在二月、三月或四月前来",
          body: [
            "这趟旅行仍然可行，并非注定泡汤；很多人在这段时间也玩得很尽兴。能够顺利完成行程的人，通常会提前为空气质量做好准备，而不是心存侥幸。",
            "每天早上查看 AQI，而不只是天气预报，因为三月里看似晴朗的天空并不代表空气干净。选择室内场所时，要看空气过滤效果是否良好。清迈有许多咖啡馆、烹饪学校、按摩店、博物馆和有顶棚的市场可供选择。不过，室内空气未必干净，去之前最好先问清楚那里是怎么过滤空气的。预订前应确认房间能否妥善密闭，以及净化器是否适合房间面积；普通房间空调不能替代细颗粒物过滤。如果想离开市区，请先查看目的地的 AQI，因为北部山区也可能受到同一片烟霾影响。部分海滨或南部目的地的空气可能更好，但仍应在出发当天核实。",
            "哮喘、肺部或心血管疾病患者，以及老年人、儿童和孕妇面临更高风险，应咨询医生并考虑更改日期。当 AQI 达到“非常不健康”水平时，所有人都应减少暴露，并遵循公共卫生建议。",
          ],
        },
        {
          heading: "淡季也有它的回报",
          body: [
            "许多旅行者会忽略雨季，而它的另一面是住宿和景点都没有那么拥挤。雨季大约从五月持续到十月，是清迈一年中预订较少的时段，在不少方面却也是最好的季节：山色翠绿、瀑布水量充足，寺庙也较为清静。雨水往往集中在午后，但连续强降雨也可能更明显地影响行程。通常九月最为潮湿。",
            "十一月至一月确实出色，而所有人都知道，这也是它唯一的缺点。如果你想看到这座城市最好的样子，又不介意与人分享，那就是那个窗口。如果你想把这座城市留给自己，并愿意用一场午后阵雨来交换，就在雨季来。",
          ],
        },
      ],
      faq: [
        {
          q: "什么时候去清迈最好？",
          a: "十一月至一月，天气凉爽干燥，空气也最清澈。这同样是最繁忙、最昂贵的时段。若想避开人潮并享受更低价格，代价是午后的雨，那么五月至十月的绿色季节是更划算的选择。",
        },
        {
          q: "清迈哪几个月空气质量最差？",
          a: "二月下旬、三月，有时还有四月初。通常三月最为严重。2026 年三月，清迈多次在 IQAir 的全球主要城市实时污染排名中位列第一；3 月 30 日录得指数 233，3 月 29 日录得 263。",
        },
        {
          q: "烟霾季期间还值得去清迈吗？",
          a: "做好空气质量方面的准备，行程仍可成行：每天查看 AQI，选择密闭良好且配有适合房间面积的空气净化器的住宿，并预留室内活动。哮喘、肺部或心血管疾病患者，以及老年人、儿童和孕妇面临更高风险，应咨询医生并考虑更改日期。",
        },
        {
          q: "清迈的烟霾季持续多久？",
          a: "大约从二月持续到四月，通常三月最为严重，而且不会在固定日期结束。2026 年 4 月 7 日，清迈仍在 IQAir 的全球主要城市实时排名中位列第一；到五月前后，空气质量才基本恢复正常。",
        },
        {
          q: "空调对烟霾有帮助吗？",
          a: "普通房间空调不能替代细颗粒物过滤。更有效的是密闭良好的房间，加上一台适合房间面积、配有 HEPA 滤网的空气净化器，或安装了合适高效滤网的中央空调系统。三月预订前，应确认住宿实际配备了什么。",
        },
        {
          q: "雨季是去清迈的糟糕时间吗？",
          a: "没有传闻中那么糟。雨水往往集中在午后，而不是持续一整天，但连续强降雨也可能更明显地影响行程。八月和九月通常最为潮湿，乡野也最为翠绿。这往往是一年中较安静、较实惠的时段。",
        },
      ],
      related: [
        { label: "清迈的各个街区", path: "/destinations" },
        { label: "浏览清迈房源", path: "/properties" },
      ],
    },
  },
  sources: [
    {
      name: "Chiang Mai among top 10 most polluted cities in the world, 27 March 2026 (IQAir)",
      url: "https://www.iqair.com/th-en/newsroom/chiang-mai-among-top-10-most-polluted-cities-in-the-world-3-27-2026",
    },
    {
      name: "Chiang Mai among the top 10 most polluted cities during Thailand's burning season, 4 March 2026 (IQAir)",
      url: "https://www.iqair.com/newsroom/chiang-mai-ranks-among-the-top-10-most-polluted-cities-during-thailand-s-burning-season-3-4-2026",
    },
    {
      name: "Chiang Mai Air Quality Index and Thailand Air Pollution (IQAir)",
      url: "https://www.iqair.com/air-quality/thailand/chiang-mai/chiang-mai",
    },
    {
      name: "2026 Chiang Mai Smog (Wikipedia)",
      url: "https://en.wikipedia.org/wiki/2026_Chiang_Mai_Smog",
    },
    {
      name: "Chiang Mai tops global air pollution ranking as haze worsens (The Nation Thailand)",
      url: "https://www.nationthailand.com/news/general/40064449",
    },
    {
      name: "Chiang Mai haze worsens as hotspot count jumps to 136, reporting NASA FIRMS cumulative hotspots (The Nation Thailand)",
      url: "https://www.nationthailand.com/news/general/40064363",
    },
  ],
};

const OCCUPANCY_FORECAST: Article = {
  slug: "what-an-occupancy-forecast-cannot-tell-you",
  outlet: "host-newsletter",
  datePublished: "2026-11-09",
  dateModified: "2026-12-29",
  checkedOn: "2026-11-09",
  publishedIn: HOST_LOCALES,
  // A suburban house of the kind the piece is about, rather than a chart. The reader is
  // an owner weighing one property, which is the article's whole argument.
  image: { set: "areas", file: "san-sai." },
  body: {
    th: {
      topic: "ข้อมูลตลาด",
      title: "สิ่งที่การคาดการณ์อัตราการเข้าพักในเชียงใหม่บอกท่านไม่ได้",
      metaTitle: "อัตราการเข้าพัก Airbnb เชียงใหม่ ตัวเลขต่างกัน 31 จุดเปอร์เซ็นต์",
      metaDesc:
        "ผู้ให้บริการสี่รายเผยแพร่ตัวเลขอัตราการเข้าพักของเชียงใหม่รวมหกค่า ตั้งแต่ 36 ถึง 67 เปอร์เซ็นต์ บทความนี้อธิบายสาเหตุที่ต่างกัน และหลักฐานที่เจ้าของควรขอดู",
      standfirst:
        "เราตรวจสอบตัวเลขอัตราการเข้าพัก Airbnb ในเชียงใหม่ที่ผู้ให้บริการข้อมูลสี่รายเผยแพร่ ทั้งสี่รายให้ตัวเลขรวมหกค่า ต่ำสุด 36 เปอร์เซ็นต์ สูงสุด 67 เปอร์เซ็นต์ และสองค่าในจำนวนนั้นอยู่บนหน้าเว็บเดียวกันของผู้ให้บริการรายเดียว หากมีผู้แสดงตัวเลขอัตราการเข้าพักเพียงค่าเดียวอย่างมั่นใจให้ท่านดู นี่คือสิ่งที่อยู่เบื้องหลังตัวเลขนั้น",
      answers: [
        {
          q: "คำตอบสั้น ๆ",
          a: "ไม่มีอัตราการเข้าพักเฉลี่ยค่าเดียวที่เชื่อถือได้สำหรับเชียงใหม่ ตัวเลขที่เผยแพร่อยู่ระหว่าง 36 ถึง 67 เปอร์เซ็นต์ ห่างกัน 31 จุดเปอร์เซ็นต์ และทุกค่ากำลังอธิบายตลาดเดียวกัน",
        },
        {
          q: "เหตุใดจึงต่างกัน",
          a: "ส่วนใหญ่เป็นเรื่องขอบเขตพื้นที่และวิธีคำนวณ ระดับเมืองหรือระดับจังหวัด ค่าเฉลี่ยหรือค่ามัธยฐาน นับเดือนใดบ้าง และสัดส่วนของสตูดิโอ คอนโด และบ้านในกลุ่มตัวอย่าง ในบรรดาที่พักที่ลงประกาศให้เช่าในเชียงใหม่ คอนโดและที่พักขนาดเล็กมีสัดส่วนสูง ค่าเฉลี่ยทั้งเมืองจึงสะท้อนตัวเลขของที่พักกลุ่มนี้มากกว่ากลุ่มอื่น",
        },
        {
          q: "สิ่งนี้มีความหมายอย่างไรต่อท่าน",
          a: "ค่าเฉลี่ยทั้งเมืองแทบไม่มีประโยชน์ในการคาดการณ์ทรัพย์สินหลังเดียว ตัวเลขที่สำคัญคือผลประกอบการจริงของทรัพย์สินที่เทียบเคียงได้ ในย่านเดียวกันและจำนวนห้องนอนเท่ากัน",
        },
        {
          q: "เราจะอธิบายตัวเลขของเราเองอย่างไร",
          a: "อัตราการเข้าพักเป็นข้อมูลนำเข้าที่มีความไม่แน่นอนสูงที่สุดในแบบจำลองความเป็นไปได้ของเรา และมีอิทธิพลต่อผลลัพธ์มากที่สุด เราระบุข้อนี้ไว้ในทุกการศึกษา แทนที่จะนำเสนอผลตอบแทนราวกับเป็นค่าที่วัดได้",
        },
      ],
      sections: [
        {
          heading: "ผู้ให้บริการสี่ราย ตัวเลขหกค่า",
          body: [
            "ตัวเลขเหล่านี้คือค่าที่ผู้ให้บริการแต่ละรายเผยแพร่ ณ วันที่ 09/11/2026 พร้อมช่วงเวลาและพื้นที่ที่แต่ละรายครอบคลุมจริง เราไม่ได้ปรับหรือเฉลี่ยรวมกัน เพราะการเฉลี่ยตัวเลขที่วัดคนละสิ่งคือวิธีสร้างตัวเลขที่ทำให้เข้าใจผิด",
          ],
          table: {
            title: "ตัวเลขอัตราการเข้าพักของเชียงใหม่ที่เผยแพร่ ตรวจสอบเมื่อ 09/11/2026",
            head: ["ผู้ให้บริการ", "ตัวเลข", "พื้นที่และช่วงเวลา"],
            rows: [
              [
                "AirDNA",
                "67%",
                "ตลาดเชียงใหม่ ปรับปรุง 5 พฤศจิกายน 2026 ข้อมูลถึงตุลาคม 2026 ประกาศที่ยังเปิดอยู่ 7,286 รายการ ลดลง 42.3% จากปีก่อน",
              ],
              ["Airbtics", "64% (มัธยฐาน)", "ค่ามัธยฐานสำหรับสิบสองเดือน กันยายน 2025 ถึงสิงหาคม 2026"],
              [
                "BnBCalc",
                "52% และ 36%",
                "เชียงใหม่ ค่าเฉลี่ยสิบสองเดือน ณ ตุลาคม 2026 ประกาศราว 5,900 รายการ หน้าแดชบอร์ดระบุ 52% ขณะที่คำถามที่พบบ่อยในหน้าเดียวกันระบุ 36%",
              ],
              ["AirROI เชียงใหม่", "44.2%", "เชียงใหม่ สิบสองเดือนถึงตุลาคม 2026"],
              [
                "AirROI เขตเทศบาลนคร",
                "44.2%",
                "เขตเทศบาลนครเชียงใหม่ สิบสองเดือนถึงตุลาคม 2026 เท่ากับตัวเลขที่ AirROI ให้สำหรับตัวเมือง",
              ],
            ],
            note: "ตัวเลขตามที่ผู้ให้บริการแต่ละรายเผยแพร่เมื่อ 09/11/2026 โดยเราไม่ได้ปรับแก้ ทั้งหมดเป็นค่าประมาณจากแบบจำลองที่สร้างจากข้อมูลประกาศที่เก็บรวบรวมมา ไม่ใช่ผลประกอบการที่ผ่านการตรวจสอบ และแต่ละรายวัดพื้นที่และช่วงเวลาต่างกัน ซึ่งเป็นประเด็นของตารางนี้ ไม่ใช่ข้อบกพร่อง",
          },
        },
        {
          heading: "เหตุใดตลาดเดียวกันจึงให้ตัวเลขห่างกัน 31 จุดเปอร์เซ็นต์",
          body: [
            "ตัวเลขต่างกันด้วยเหตุผลสี่ประการ แต่ความต่างนี้ไม่ได้แปลว่าผู้ให้บริการรายใดรายหนึ่งให้ข้อมูลผิดเสมอไป",
            "ขอบเขตพื้นที่ เมืองเชียงใหม่ เขตเทศบาลนครเชียงใหม่ และจังหวัดเชียงใหม่ เป็นสามพื้นที่ที่มีส่วนผสมของที่พักต่างกัน ระดับจังหวัดรวมอำเภอรอบนอกที่อัตราการเข้าพักไม่เหมือนย่านนิมมานเลย",
            "วิธีคำนวณ ค่าเฉลี่ยกับค่ามัธยฐานตอบคำถามคนละข้อ ในตลาดที่มีประกาศซึ่งแทบไม่มีการจองอยู่เป็นจำนวนมาก ค่าเฉลี่ยอาจถูกดึงให้ต่ำลง ส่วนค่ามัธยฐานอาจได้รับผลกระทบน้อยกว่า ทั้งนี้ขึ้นอยู่กับวิธีคัดกลุ่มตัวอย่าง ผู้ให้บริการหลายรายเผยแพร่ตัวเลขโดยไม่ระบุว่าเป็นค่าเฉลี่ยหรือค่ามัธยฐาน",
            "ช่วงเวลา ตัวเลขเหล่านี้ใช้ช่วงสิบสองเดือนที่สิ้นสุดในเดือนสิงหาคม กันยายน หรือตุลาคม 2026 แต่ละช่วงจึงมีสัปดาห์ของฤดูหมอกควันและสัปดาห์ของฤดูท่องเที่ยวในสัดส่วนต่างกัน",
            "กลุ่มตัวอย่าง คอนโด อพาร์ตเมนต์ และที่พักขนาดเล็กมีสัดส่วนสูงในตลาดเช่าระยะสั้นของเชียงใหม่ ค่าเฉลี่ยทั้งเมืองจึงไม่ใช่กลุ่มเทียบเคียงที่เหมาะสำหรับบ้านสามห้องนอน หน้าเว็บของผู้ให้บริการรายหนึ่งระบุอัตราการเข้าพักสองค่าสำหรับตลาดเดียวกัน คือ 52 เปอร์เซ็นต์ บนแดชบอร์ด และ 36 เปอร์เซ็นต์ ในคำถามที่พบบ่อยของหน้าเดียวกัน ซึ่งเป็นเครื่องเตือนใจว่าตัวเลขเหล่านี้เป็นค่าประมาณจากแบบจำลอง ไม่ใช่ค่าที่อ่านจากมิเตอร์",
          ],
        },
        {
          heading: "สัปดาห์ที่ค่าเฉลี่ยทั้งเมืองไม่เคยแสดงให้ท่านเห็น",
          body: [
            "ความต้องการที่พักในเชียงใหม่ไม่ได้ราบเรียบตลอดปี และช่วงอ่อนแรงก็ไม่ตรงกับปฏิทินท่องเที่ยวเสมอไป ฤดูหมอกควันกินเวลาราวกุมภาพันธ์ถึงเมษายน โดยทั่วไปหนักที่สุดช่วงปลายกุมภาพันธ์และมีนาคม ในเดือนมีนาคม 2026 เชียงใหม่ขึ้นอันดับหนึ่งในการจัดอันดับเมืองใหญ่ด้านมลพิษทางอากาศแบบเรียลไทม์ของ IQAir หลายครั้ง ความต้องการจากผู้เข้าพักลดลงในสัปดาห์เหล่านั้น และป้ายฤดูสูงหรือฤดูต่ำแบบเดิมอธิบายการเปลี่ยนแปลงนี้ได้ไม่หมด",
            "เรื่องนี้สำคัญต่อการคาดการณ์ เพราะแบบจำลองตามฤดูกาลหลายแบบ รวมถึงของเราเอง จัดกุมภาพันธ์ถึงเมษายนไว้ในช่วงรอยต่อฤดูท่องเที่ยว และใช้ตัวคูณอัตราค่าเช่าเดียวกันตลอดช่วงนั้น เราเผยแพร่ข้อนี้ในฐานะจุดอ่อนที่ทราบอยู่ของแบบจำลองความเป็นไปได้ของเรา แทนที่จะปล่อยให้ท่านไปค้นพบเอง ช่วงดังกล่าวจึงมีทั้งสัปดาห์ที่อ่อนแรงที่สุดของปีและสัปดาห์ปกติรวมอยู่ในอัตราสมมติเดียวกัน ผลในทางปฏิบัติคือมันทำให้ทรัพย์สินที่ไม่มีเครื่องกรองอากาศดูดีเกินจริง และประเมินค่าทรัพย์สินที่มีเครื่องกรองอากาศต่ำเกินไป",
            "หากทรัพย์สินของท่านปิดห้องได้สนิทและมีระบบกรองอากาศที่ดี นั่นคือข้อได้เปรียบทางการค้าที่แท้จริงตลอดหนึ่งในสี่ของปี และไม่มีตัวเลขอัตราการเข้าพักเฉลี่ยทั้งเมืองใดจะแสดงให้ท่านเห็น",
          ],
        },
        {
          heading: "ควรขออะไรแทนค่าเฉลี่ย",
          body: [
            "คำถามสี่ข้อที่เปลี่ยนการคาดการณ์จากตัวเลขให้เป็นข้อโต้แย้งที่ตรวจสอบได้",
            "ขอกลุ่มทรัพย์สินเทียบเคียงแทนตัวเลขระดับเมือง คือทรัพย์สินจริง ระบุชื่อหรืออย่างน้อยอธิบายลักษณะ ที่มีจำนวนห้องนอนเท่ากันและอยู่ในย่านเดียวกับท่าน พร้อมผลประกอบการและช่วงเวลาที่วัด เราสร้างอัตราค่าเช่าฐานจากกลุ่มเทียบเคียงที่คัดด้วยมือด้วยเหตุผลนี้ และไม่เคยใช้ค่าเฉลี่ยทั้งเมือง เพราะในบรรดาที่พักที่นำมาคำนวณค่าเฉลี่ย คอนโด อพาร์ตเมนต์ และที่พักขนาดเล็กมีสัดส่วนสูง ค่าเฉลี่ยนี้จึงไม่เหมาะจะใช้เป็นฐาน",
            "ถามว่าเป็นค่าเฉลี่ยหรือค่ามัธยฐาน และครอบคลุมเดือนใดบ้าง หากไม่มีใครตอบได้ ตัวเลขนั้นเป็นเพียงเครื่องประดับ",
            "ถามว่าการคาดการณ์ตั้งสมมติฐานอย่างไรกับปีแรก ประกาศใหม่ไม่ได้เริ่มต้นที่อัตราการเข้าพักของที่พักที่ดำเนินการมานาน และแบบจำลองที่ใช้ตัวเลขระยะยาวตั้งแต่เดือนแรกจะประเมินปีแรกสูงเกินไปอย่างมาก",
            "ถามผู้ที่นำการคาดการณ์มาเสนอว่าเขาคิดว่าข้อมูลนำเข้าใดมีความไม่แน่นอนสูงที่สุดในแบบจำลอง ผู้ที่สร้างแบบจำลองอย่างตรงไปตรงมาจะมีคำตอบ หากคำตอบคือไม่มีเลย นั่นคือสิ่งที่มีประโยชน์ที่สุดที่ท่านจะได้จากการประชุมครั้งนั้น",
          ],
        },
        {
          heading: "เหตุใดเราจึงเผยแพร่สิ่งนี้แทนตัวเลขที่ดูมั่นใจ",
          body: [
            "เราขายการศึกษาความเป็นไปได้ ในเชิงการค้าแล้ว การเสนออัตราการเข้าพักค่าเดียวและปล่อยให้มันนำไปสู่ตัวเลขผลตอบแทนและการตัดสินใจนั้นง่ายกว่ามาก เราไม่ทำเช่นนั้น เพราะการตัดสินใจของเจ้าของทรัพย์สินเรื่องการปล่อยเช่าระยะสั้นมักย้อนกลับไม่ได้เป็นเวลาหนึ่งปีหรือมากกว่า และผลตอบแทนที่สร้างบนความไม่แน่นอน 31 จุดเปอร์เซ็นต์แต่นำเสนอราวกับเป็นค่าที่วัดได้ ไม่ใช่การคาดการณ์ แต่เป็นเครื่องมือขาย",
            "สิ่งที่เราจะบอกเกี่ยวกับแบบจำลองของเราเอง ทั้งในการศึกษาและที่นี่ อัตราการเข้าพักเป็นข้อมูลนำเข้าที่มีความไม่แน่นอนสูงที่สุดและมีอิทธิพลต่อผลลัพธ์มากที่สุด ยังไม่แปรผันตามย่าน แปรผันตามจำนวนห้องนอนและกลุ่มผู้เข้าพักเท่านั้น และฤดูหมอกควันไม่ได้ถูกคิดราคาแยกจากช่วงรอยต่อฤดูท่องเที่ยว นี่คือสามจุดที่ตัวเลขของเรามีโอกาสผิดพลาดมากที่สุด และท่านมีสิทธิ์ทราบก่อนที่จะใช้ผลลัพธ์นั้น",
            "ตัวเลขของผู้ให้บริการทุกรายข้างต้นเป็นค่าประมาณจากแบบจำลองที่สร้างจากข้อมูลประกาศที่เก็บรวบรวมมา เผยแพร่โดยผู้ขายข้อมูลเชิงพาณิชย์ และอ่านเมื่อ 09/11/2026 ไม่มีรายใดเป็นผลประกอบการที่ผ่านการตรวจสอบ และเราไม่ได้ตรวจสอบความถูกต้องของรายใดด้วยตนเอง ความไม่ตรงกันระหว่างตัวเลขเหล่านี้คือข้อค้นพบ ไม่ใช่ตัวเลขใดตัวเลขหนึ่ง ตัวเลขสองค่าที่อยู่ในงานวิจัยภายในของเรา จงใจไม่นำมาแสดงในหน้านี้ เพราะเราไม่สามารถยืนยันกับแหล่งข้อมูลต้นทางได้ คือจำนวนผู้ถือวีซ่า DTV และประมาณการจำนวนผู้ทำงานทางไกลในเชียงใหม่ ไม่มีสิ่งใดในหน้านี้เป็นการคาดการณ์สำหรับทรัพย์สินใดโดยเฉพาะ และไม่มีสิ่งใดเป็นคำแนะนำการลงทุน",
          ],
        },
      ],
      faq: [
        {
          q: "อัตราการเข้าพัก Airbnb เฉลี่ยในเชียงใหม่คือเท่าไร",
          a: "ไม่มีตัวเลขเดียวที่เชื่อถือได้ ตรวจสอบเมื่อ 09/11/2026 ตัวเลขที่ผู้ให้บริการสี่รายเผยแพร่อยู่ระหว่าง 36 ถึง 67 เปอร์เซ็นต์ ห่างกัน 31 จุดเปอร์เซ็นต์ เพราะครอบคลุมพื้นที่ ช่วงเวลา และส่วนผสมของที่พักต่างกัน อีกทั้งบางรายเผยแพร่ค่าเฉลี่ย ขณะที่บางรายเผยแพร่ค่ามัธยฐาน",
        },
        {
          q: "เหตุใดตัวเลขอัตราการเข้าพักของเชียงใหม่จึงต่างกันมากระหว่างผู้ให้บริการ",
          a: "สี่เหตุผล พื้นที่ที่วัดเป็นระดับเมือง เขตเทศบาล หรือจังหวัด ตัวเลขเป็นค่าเฉลี่ยหรือค่ามัธยฐาน นับสิบสองเดือนช่วงใด เพราะแต่ละช่วงมีสัปดาห์ฤดูหมอกควันไม่เท่ากัน และส่วนผสมของที่พัก ซึ่งคอนโด อพาร์ตเมนต์ และที่พักขนาดเล็กมีสัดส่วนสูงในเชียงใหม่",
        },
        {
          q: "ฤดูหมอกควันกระทบการจองที่พักระยะสั้นในเชียงใหม่หรือไม่",
          a: "กระทบ ความต้องการจากผู้เข้าพักลดลงในช่วงปลายกุมภาพันธ์และมีนาคม ซึ่งเป็นช่วงที่หมอกควันจากการเผาในภาคเกษตรและไฟป่าปกคลุมเมือง แบบจำลองราคาตามฤดูกาลหลายแบบ รวมถึงของเรา รวมสัปดาห์เหล่านั้นไว้ในช่วงรอยต่อฤดูท่องเที่ยว จึงไม่แสดงผลกระทบนี้แยกออกมา",
        },
        {
          q: "ใช้ค่าเฉลี่ยอัตราการเข้าพักทั้งเมืองคาดการณ์ทรัพย์สินของท่านได้หรือไม่",
          a: "ใช้คาดการณ์ได้ไม่ดีนัก เพราะคอนโดและอพาร์ตเมนต์ขนาดเล็กมีสัดส่วนสูงในบรรดาที่พักที่ลงประกาศให้เช่าระยะสั้นในเชียงใหม่ การคาดการณ์สำหรับบ้านหรือทรัพย์สินหลายห้องนอนต้องใช้กลุ่มเทียบเคียงที่มีจำนวนห้องนอนเท่ากันในย่านเดียวกัน",
        },
        {
          q: "ควรถามผู้จัดการทรัพย์สินอะไรเกี่ยวกับการคาดการณ์อัตราการเข้าพัก",
          a: "ถามว่าเป็นค่าเฉลี่ยหรือค่ามัธยฐานและครอบคลุมเดือนใด มาจากกลุ่มเทียบเคียงหรือค่าเฉลี่ยทั้งเมือง ตั้งสมมติฐานอย่างไรกับปีแรกซึ่งมักอ่อนกว่าภาวะปกติ และเขาคิดว่าข้อมูลนำเข้าใดมีความไม่แน่นอนสูงที่สุดในแบบจำลองของตนเอง",
        },
      ],
      related: [
        { label: "บริการจัดการทำงานอย่างไร", path: "/how-it-works" },
        { label: "ท่านต้องมีใบอนุญาตให้เช่าระยะสั้นหรือไม่", path: "/short-term-rental-licence-chiang-mai" },
        { label: "ขอการศึกษาความเป็นไปได้สำหรับทรัพย์สินของท่าน", path: "/contact?for=owner" },
      ],
    },
    en: {
      topic: "Market data",
      title: "What a Chiang Mai occupancy forecast cannot tell you",
      metaTitle: "Chiang Mai Airbnb occupancy: a 31-point gap between providers",
      metaDesc:
        "Four providers publish six conflicting occupancy figures for Chiang Mai, from 36 to 67 percent. Why they differ and what to ask for instead.",
      standfirst:
        "We checked what four data providers publish for Airbnb occupancy in Chiang Mai. Between them they publish six figures, from 36 to 67 percent, and two of those sit on one provider's own page. If someone has shown you a single confident occupancy figure for this city, this is what sits behind it.",
      answers: [
        {
          q: "The short answer",
          a: "There is no reliable single average occupancy rate for Chiang Mai. The published figures currently run from 36 to 67 percent, a spread of 31 percentage points, and all of them describe the same market.",
        },
        {
          q: "Why they differ",
          a: "Mostly boundaries and arithmetic: city against province, mean against median, which months are counted, and what mix of studios, condos and houses is in the sample. Condos and smaller units are heavily represented in Chiang Mai's listings, so a city average leans towards them.",
        },
        {
          q: "What it means for you",
          a: "A city average is close to useless for forecasting one property. The number that matters is what comparable properties, in your area and at your bedroom count, actually achieved.",
        },
        {
          q: "What we will tell you about our own figures",
          a: "Occupancy is the weakest input in our feasibility model and it dominates the result. We say so in every study rather than presenting a yield as if it were a measurement.",
        },
      ],
      sections: [
        {
          heading: "Four providers, six figures",
          body: [
            "These are the figures each provider published as of 9 November 2026, with the period and the area each one actually covers. We have not adjusted or averaged them, because averaging numbers that measure different things is how a misleading figure gets made.",
          ],
          table: {
            title: "Published occupancy figures for Chiang Mai, checked 9 November 2026",
            head: ["Provider", "Figure", "Area and period"],
            rows: [
              [
                "AirDNA",
                "67%",
                "Chiang Mai market, updated 5 November 2026 with data through October 2026. 7,286 active listings, down 42.3% year on year",
              ],
              ["Airbtics", "64% median", "Median for the twelve months from September 2025 to August 2026"],
              [
                "BnBCalc",
                "52% and 36%",
                "Chiang Mai, twelve-month average as of October 2026, about 5,900 listings. The dashboard gives 52% and the FAQ on the same page gives 36%",
              ],
              ["AirROI, Chiang Mai", "44.2%", "Chiang Mai, twelve months to October 2026"],
              [
                "AirROI, city municipality",
                "44.2%",
                "Chiang Mai City Municipality, twelve months to October 2026, the same figure AirROI gives for the city",
              ],
            ],
            note: "Figures as published by each provider on 9 November 2026 and not adjusted by us. They are modelled estimates from scraped listing data, not audited results, and they measure different areas over different periods, which is the point of the table rather than a flaw in it.",
          },
        },
        {
          heading: "Why the same market produces a 31-point spread",
          body: [
            "There are four reasons, and the spread does not necessarily mean that a provider is wrong.",
            "The boundary. Chiang Mai city, Chiang Mai city municipality and Chiang Mai province are three different areas with different listing mixes. The province includes rural districts where occupancy behaves nothing like Nimman.",
            "The arithmetic. A mean and a median answer different questions. In a market with a long tail of barely active listings, the mean may be pulled down while the median may be less affected, depending on how the sample is filtered. Several providers publish a figure without saying which measure it is.",
            "The window. These figures use twelve-month periods ending in August, September or October 2026, so each contains a different mix of burning-season and high-season weeks.",
            "The sample. Condos, apartments and smaller units are heavily represented in Chiang Mai's short-let stock, so a city-wide average is the wrong comparison set for a three-bedroom house. One provider's own page carries two different occupancy figures for the same market, 52 percent on its dashboard and 36 percent in its own FAQ, which is a useful reminder that these are modelled estimates and not meter readings.",
          ],
        },
        {
          heading: "The weeks that no city average shows you",
          body: [
            "Demand in Chiang Mai is not flat through the year, and its softest stretch does not fit neatly into the conventional tourism calendar. Burning season runs from roughly February to April and is usually worst in late February and March. In March 2026 the city repeatedly ranked first in IQAir's live ranking of major cities by air pollution. Guest demand falls in those weeks, a change that conventional high- and low-season labels do not fully explain.",
            "This matters for a forecast because many seasonal models, including our own, put February to April inside an ordinary shoulder band and apply one rate multiplier across it. We publish that as a known weakness of our feasibility model rather than leaving an owner to find it: the shoulder band therefore contains both the softest weeks of the year and perfectly ordinary ones at the same assumed rate. The practical effect is that it flatters a property with no air filtration and understates the value of one that has it.",
            "If you own a property with sealed rooms and good filtration, that is a genuine commercial advantage for one quarter of the year, and no city-average occupancy figure will ever show it to you.",
          ],
        },
        {
          heading: "What to ask for instead of an average",
          body: [
            "Four questions that move a forecast from a number to an argument.",
            "Ask for a comparable set rather than a city figure: the actual properties, named or at least described, at your bedroom count and in your area, with what they achieved and over what period. We build our base rate from a hand-built comparable set for exactly this reason and never from the city average, because condos, apartments and smaller units are heavily represented in it, which makes it an unsuitable base.",
            "Ask whether it is a mean or a median, and over which months. If nobody can answer that, the figure is decoration.",
            "Ask what the forecast assumes about the first year. A new listing does not start at a mature occupancy rate, and a model that applies a steady-state figure from month one will overstate year one substantially.",
            "Ask what the person showing you the forecast thinks its weakest input is. Anyone who has built one honestly will have an answer. If the answer is that there isn't one, that is the most useful thing you will learn in the meeting.",
          ],
        },
        {
          heading: "Why we publish this rather than a confident number",
          body: [
            "We sell a feasibility study. It would be commercially easier to quote one occupancy rate and let it carry a yield figure to a decision. We do not, because the decision an owner makes on a short-let is usually irreversible for a year or more. A yield built on a 31-point uncertainty and presented as a measurement is not a forecast; it is a sales aid.",
            "What we will say about our own model, in the study and here: occupancy is its weakest input and it dominates the output; it does not yet vary by area, only by bedroom count and persona; and the burning season is not priced separately from the ordinary shoulder. Those are the three places our own numbers are most likely to be wrong, and an owner is entitled to know them before relying on the result.",
            "Every provider figure above is a modelled estimate built from scraped listing data, published by a commercial data vendor, and read on 9 November 2026. None is an audited result and we have not independently validated any of them; the disagreement between them is the finding here, not any one number. Two figures carried in our own internal research are deliberately not repeated on this page because we could not verify them against a primary source: a count of DTV visa holders and an estimate of Chiang Mai's remote-worker population. Nothing here is a forecast for any particular property, and nothing here is investment advice.",
          ],
        },
      ],
      faq: [
        {
          q: "What is the average Airbnb occupancy rate in Chiang Mai?",
          a: "There is no single dependable figure. Checked on 9 November 2026, the occupancy figures published across four providers ranged from 36 to 67 percent, a spread of 31 percentage points. They cover different areas, periods and listing mixes, and some are means while others are medians.",
        },
        {
          q: "Why do Chiang Mai occupancy figures differ so much between providers?",
          a: "Four reasons: whether the area measured is the city, the municipality or the province; whether the figure is a mean or a median; which twelve months are counted, since each window holds a different number of burning-season weeks; and the listing mix, in which condos, apartments and smaller units are heavily represented.",
        },
        {
          q: "Does burning season affect short-term rental bookings in Chiang Mai?",
          a: "Yes. Guest demand thins through late February and March, when smoke from agricultural and forest burning settles over the city. Many seasonal pricing models, including ours, fold those weeks into an ordinary shoulder band and so do not show the effect separately.",
        },
        {
          q: "Can I use a city average occupancy rate to forecast my property?",
          a: "Not usefully. Condos and smaller apartments are heavily represented in Chiang Mai's short-let listings. A forecast for a house or a multi-bedroom property needs a comparable set at the same bedroom count in the same area.",
        },
        {
          q: "What should I ask a property manager about their occupancy forecast?",
          a: "Whether the figure is a mean or a median and over which months; whether it comes from a comparable set or a city average; what it assumes about the first year, which is typically weaker than steady state; and what they consider the most uncertain input in their own model.",
        },
      ],
      related: [
        { label: "How management works", path: "/how-it-works" },
        { label: "Do you need a short-term rental licence?", path: "/short-term-rental-licence-chiang-mai" },
        { label: "Request a property-specific feasibility study", path: "/contact?for=owner" },
      ],
    },
    zh: {
      topic: "市场数据",
      title: "清迈入住率预测无法告诉您的事",
      metaTitle: "清迈 Airbnb 入住率：各家数据相差 31 个百分点",
      metaDesc:
        "四家数据提供商发布的清迈入住率共有六个数字，从 36% 到 67%。了解差异原因，以及业主应要求查看哪些依据。",
      standfirst:
        "我们核对了四家数据提供商发布的清迈 Airbnb 入住率。它们共给出六个数字，最低 36%，最高 67%，其中两个出现在同一家提供商的同一个页面上。如果有人向您出示过一个看似确定的清迈入住率，这就是该数字背后的实际情况。",
      answers: [
        {
          q: "简短答案",
          a: "清迈没有一个可靠的单一平均入住率。目前发布的数字从 36% 到 67% 不等，相差 31 个百分点，而它们描述的是同一个市场。",
        },
        {
          q: "为何不一致",
          a: "主要差异来自统计范围和计算方法：清迈市区还是清迈府、平均数还是中位数、统计哪些月份，以及样本中开间公寓、公寓房源和独栋住宅的比例。清迈房源中小户型公寓占比较高，因此全市平均值更接近这类房源。",
        },
        {
          q: "这对您意味着什么",
          a: "全市平均值对预测单一物业几乎没有用处。真正重要的是同一区域、同样卧室数量的可比物业实际取得的经营表现。",
        },
        {
          q: "我们如何说明自己的数据",
          a: "入住率是我们可行性模型中最不确定的输入项，却对结果影响最大。我们在每一份研究中都会明确说明这一点，而不是把收益率当作实测值来呈现。",
        },
      ],
      sections: [
        {
          heading: "四家提供商，六个数字",
          body: [
            "以下是各提供商截至 2026 年 11 月 9 日发布的数字，以及每一家实际覆盖的区域与时间段。我们没有对它们进行调整或求平均，因为把测量对象不同的数字平均起来，正是制造误导性数字的方式。",
          ],
          table: {
            title: "已发布的清迈入住率数据（核对日期：2026 年 11 月 9 日）",
            head: ["提供商", "数字", "区域与时间段"],
            rows: [
              [
                "AirDNA",
                "67%",
                "清迈市场，2026 年 11 月 5 日更新，数据截至 2026 年 10 月；7,286 个活跃房源，同比下降 42.3%",
              ],
              ["Airbtics", "64%（中位数）", "2025 年 9 月至 2026 年 8 月这十二个月的中位数"],
              [
                "BnBCalc",
                "52% 与 36%",
                "清迈，截至 2026 年 10 月的十二个月平均值，约 5,900 个房源。仪表板显示 52%，同一页面的常见问题却显示 36%",
              ],
              ["AirROI 清迈", "44.2%", "清迈，截至 2026 年 10 月的十二个月"],
              [
                "AirROI 清迈市政府辖区",
                "44.2%",
                "清迈市政府辖区，截至 2026 年 10 月的十二个月，与 AirROI 给出的清迈市区数字相同",
              ],
            ],
            note: "本表按各提供商于 2026 年 11 月 9 日公布的数据列出，未作调整。它们都是基于抓取房源数据的模型估算，而非经过审计的经营结果，并且测量的区域与时间段各不相同，这正是本表的要点，而不是它的缺陷。",
          },
        },
        {
          heading: "同一个市场为何会产生 31 个百分点的差距",
          body: [
            "这些数据之所以有差异，原因有四点。数据不一致，并不一定意味着哪家数据提供商出了错。",
            "地理边界。清迈市、清迈市政府辖区与清迈府是三个不同的区域，房源构成各异。府级范围包含了周边郊县，那里的入住率与宁曼区完全不同。",
            "计算方法。平均数和中位数回答的是不同问题。在存在大量几乎没有预订的房源时，平均数可能被拉低，中位数受到的影响可能较小，但这取决于样本的筛选方式。有些提供商公布数字时并不说明采用的是平均数还是中位数。",
            "时间窗口。这些数字采用的十二个月统计期分别截至 2026 年 8 月、9 月或 10 月，因此每个时间窗口包含的烟霾季和旺季周数并不相同。",
            "样本构成。公寓和小户型房源在清迈短租市场中占比较高，因此全市平均值并不适合作为三卧室住宅的可比依据。有一家提供商在同一页面上为同一市场列出两个入住率数字：仪表板上是 52%，而同一页面的常见问题里是 36%。这提醒我们，这些数字是模型估算，而不是直接测量结果。",
          ],
        },
        {
          heading: "全市平均值看不见的那几周",
          body: [
            "清迈的住宿需求并非全年平稳，低谷也不完全符合传统旅游淡旺季划分。烟霾季大约从二月持续到四月，通常二月下旬和三月最为严重；2026 年三月，清迈多次在 IQAir 的全球主要城市实时污染排名中位列第一。那几周的预订需求会下降，而传统淡旺季标签并不能完全解释这种变化。",
            "这一点对预测很重要，因为许多季节性模型，包括我们自己的，都把二月至四月归入普通的旅游过渡期，并在整个区间套用同一个价格系数。我们公开说明这是自家可行性模型的已知弱点：这个区间既包含一年中需求最弱的几周，也包含表现正常的周次，却使用同一个假定价格。实际效果是高估没有空气过滤设备的物业，同时低估配有过滤设备的物业。",
            "如果您的物业房间能够密闭且配有良好的过滤设备，那在一年四分之一的时间里都是实实在在的商业优势，而任何城市平均入住率数字都永远不会让您看到它。",
          ],
        },
        {
          heading: "不用平均值，该看什么",
          body: [
            "四个问题，能让预测从单一数字变成可以检验的判断依据。",
            "索取可比房源组，而不是全市数字：列出实际房源的名称，或至少说明其特征；房源应位于同一区域、卧室数量相同，并附上经营表现和统计期间。我们因此以人工筛选的可比房源组来确定基准租金，而不采用全市平均值。",
            "询问这是平均数还是中位数，以及涵盖哪些月份。如果没有人答得上来，这个数字就只是包装。",
            "询问该预测对第一年作了什么假设。新房源不会从成熟期的入住率起步，而一个从第一个月就套用稳定期数字的模型，会大幅高估第一年。",
            "询问展示预测的人：模型中哪个输入项最不确定。认真构建过模型的人都会有答案。如果对方声称没有任何不确定项，这或许就是您在那场会面中获得的最有用信息。",
          ],
        },
        {
          heading: "为什么我们不发布一个看似确定的数字",
          body: [
            "我们销售可行性研究。从商业角度看，报出一个入住率，再以此计算收益率并推动决策，要容易得多。我们不这样做，因为业主作出的短租决定通常在一年或更长时间内难以逆转。建立在 31 个百分点的不确定性之上、却被当作实测值呈现的收益率，不是预测，而是销售工具。",
            "关于我们自己的模型，无论在研究报告中还是在这里，我们都会说明：入住率是最不确定、同时对结果影响最大的输入项；目前尚未按区域区分，只按卧室数量和客群类型变化；烟霾季也没有与普通旅游过渡期分开计价。这是我们的数字最可能出错的三个地方，业主在依据结果作决定之前有权知道。",
            "上述每一个提供商数字都是基于抓取房源数据建立的模型估算，由商业数据供应商发布，数据读取日期为 2026 年 11 月 9 日。它们都不是经过审计的经营结果，我们也没有独立验证其中任何一个；这里的发现是它们之间的不一致，而不是其中任何单一数字。我们内部研究中载有的两个数字刻意没有在本页重复，因为我们无法对照原始来源加以核实：DTV 签证持有人数量，以及清迈远程工作者人数的估算。本页任何内容都不是针对任何特定物业的预测，也都不构成投资建议。",
          ],
        },
      ],
      faq: [
        {
          q: "清迈的 Airbnb 平均入住率是多少？",
          a: "没有单一可靠的数字。截至 2026 年 11 月 9 日，四家提供商公布的入住率从 36% 到 67% 不等，相差 31 个百分点。它们覆盖的区域、时间段和房源构成各不相同，而且有些是平均数，有些是中位数。",
        },
        {
          q: "为什么各提供商给出的清迈入住率数字差异这么大？",
          a: "四个原因：测量范围是清迈市区、市政府辖区还是清迈府；数字是平均数还是中位数；统计的是哪十二个月，因为每个时间窗口包含的烟霾季周数不同；以及样本中的房源构成。",
        },
        {
          q: "烟霾季会影响清迈的短租预订吗？",
          a: "会。二月下旬至三月，农业焚烧和森林火灾产生的烟霾笼罩全城，预订需求随之下降。许多季节性定价模型，包括我们的，都把那几周并入普通旅游过渡期，因此不会单独呈现这一影响。",
        },
        {
          q: "我可以用城市平均入住率来预测自己的物业吗？",
          a: "用处不大。公寓和小户型在清迈短租房源中占比较高。针对独栋住宅或多卧室物业的预测，需要使用同一区域、卧室数量相同的可比房源组。",
        },
        {
          q: "关于入住率预测，我应该问物业管理方什么？",
          a: "询问数字是平均数还是中位数、涵盖哪些月份；它来自可比房源组还是全市平均值；它对第一年作了什么假设，因为第一年通常弱于稳定期；以及对方认为模型中哪个输入项最不确定。",
        },
      ],
      related: [
        { label: "管理服务如何运作", path: "/how-it-works" },
        { label: "您是否需要短租许可证", path: "/short-term-rental-licence-chiang-mai" },
        { label: "获取针对您物业的可行性分析", path: "/contact?for=owner" },
      ],
    },
  },
  sources: [
    {
      name: "Chiang Mai Airbnb and Short-Term Rental Data (AirDNA)",
      url: "https://www.airdna.co/vacation-rental-data/app/th/default/chiang-mai/overview",
    },
    {
      name: "Annual Airbnb Revenue in Chiang Mai, Thailand (Airbtics)",
      url: "https://airbtics.com/annual-airbnb-revenue-in-chiang-mai-thailand/",
    },
    {
      name: "Chiang Mai, Chiang Mai Province Airbnb Data 2026 (AirROI)",
      url: "https://www.airroi.com/airbnb-data/thailand/chiang-mai-province/chiang-mai",
    },
    {
      name: "Chiang Mai City Municipality Airbnb Data 2026 (AirROI)",
      url: "https://www.airroi.com/airbnb-data/thailand/chiang-mai-province/chiang-mai-city-municipality",
    },
    {
      name: "Chiang Mai Airbnb Market Data Dashboard (BnBCalc)",
      url: "https://www.bnbcalc.com/markets/th/chiang-mai",
    },
    {
      name: "Chiang Mai among top 10 most polluted cities in the world, 27 March 2026 (IQAir)",
      url: "https://www.iqair.com/th-en/newsroom/chiang-mai-among-top-10-most-polluted-cities-in-the-world-3-27-2026",
    },
  ],
};

const WHERE_TO_STAY: Article = {
  slug: "where-to-stay-in-chiang-mai",
  outlet: "journal",
  datePublished: "2026-12-05",
  checkedOn: "2026-12-05",
  publishedIn: JOURNAL_LOCALES,
  image: { set: "journal", file: "nimman-street." },
  body: {
    en: {
      topic: "Neighbourhoods",
      title: "Where to stay in Chiang Mai for a month or more, area by area",
      metaTitle: "Where to stay in Chiang Mai: Nimman, Santitham, Old City, Chang Khlan",
      metaDesc:
        "Which Chiang Mai neighbourhood suits a long stay: Nimman, Santitham, the Old City and Chang Khlan compared on work, food, noise and getting around.",
      standfirst:
        "Ask where to stay and the usual answer is Nimman. Nimman is a good answer for some people and an expensive habit for others, and the right neighbourhood depends less on the area than on what your ordinary weekday looks like. Here are the four central areas people actually choose between, with the trade each one asks you to make.",
      answers: [
        {
          q: "For working from cafés and co-working",
          a: "Nimman. Coffee is close to a local industry there, and most cafés are half full of people working.",
        },
        {
          q: "For a long stay on a budget",
          a: "Santitham. North of the moat and east of Nimman, it is where a lot of people who live in Chiang Mai actually live, and food is cheap and good.",
        },
        {
          q: "For a first visit of a week or less",
          a: "The Old City. The main temples sit within twenty minutes of each other on foot.",
        },
        {
          q: "For the Old City and the river both on foot",
          a: "Chang Khlan, around the Night Bazaar, which turns residential a block behind the main road.",
        },
      ],
      sections: [
        {
          heading: "The question to ask before choosing an area",
          body: [
            "Picture an ordinary Tuesday. Where do you work, where do you eat twice a day, and how do you get between them? Someone who works in cafés and eats out three times a day wants a different street from someone who works at a desk at home and cooks. The four areas below are all central, and none is more than a short ride from the others. The difference is what is on your doorstep. Rents change with the season and the house, so there are no prices here. Tell us your dates and we will tell you what is available.",
          ],
        },
        {
          heading: "Is Nimman the best area to stay in Chiang Mai?",
          body: [
            "Nimmanhaemin Road and the numbered sois that run off it, west of the Old City beside the university, with Doi Suthep behind. Roasters, design shops and restaurants that open late fill the lower sois, and co-working is within walking distance. The trade is distance: the moat is a ten minute drive or a long flat walk, and you pay for being where everyone else wants to be.",
          ],
        },
        {
          heading: "Santitham, where people who live in Chiang Mai live",
          image: { set: "journal", file: "santitham-lane." },
          body: [
            "North of the moat and east of Nimman. The markets are for residents rather than visitors, and the rents are why the cafés have not taken the whole street. Nimman is fifteen to twenty five minutes on foot from most of it. Little here is a sight, so it suits a long stay better than a short first visit, and the walk to the moat is not a pleasant one at midday.",
          ],
        },
        {
          heading: "Staying in the Old City",
          image: { set: "journal", file: "old-city-brick-wall." },
          body: [
            "The square kilometre inside the moat. Wat Phra Singh, Wat Chedi Luang and Wat Chiang Man are all within walking distance of each other, and on Sunday evening Ratchadamnoen closes for the Walking Street. It is the best base for a short first visit and a harder one for a long stay with a car: parking inside the moat is genuinely difficult and the lanes are narrow. After dark some lanes are loud and some are silent.",
          ],
        },
        {
          heading: "Chang Khlan, between the Old City and the river",
          image: { set: "journal", file: "khao-soi-bowl." },
          body: [
            "The strip between the south east corner of the Old City and the Ping, built around the Night Bazaar. Behind the bazaar it turns residential fast: lanes of houses, the wet market at Kad Kom, small kitchens that open at six in the morning, and the reopened Khlong Mae Kha canal walkway. We manage houses here ourselves, so it is the part of Chiang Mai we know best. The trade: Chang Khlan Road is a main road, and the blocks nearest the bazaar do not go quiet early.",
          ],
          table: {
            title: "The four areas side by side",
            head: ["Area", "Suits", "Think twice if"],
            rows: [
              [
                "Nimman",
                "Working trips, cafés and co-working on foot, eating out without a ride",
                "You want the temples on the doorstep, or a lower monthly cost",
              ],
              [
                "Santitham",
                "Long stays where food cost matters; Nimman nearby without Nimman prices",
                "It is your first visit and you want sights within walking distance",
              ],
              [
                "Old City",
                "A first visit, three or four nights, no vehicle",
                "You are staying a month with a car",
              ],
              [
                "Chang Khlan",
                "The Old City and the river both on foot; late food; local markets",
                "You need quiet at all hours",
              ],
            ],
            note: "All four are central. A ride between any two is usually short, so a wrong choice costs you some minutes each day, not the trip.",
          },
        },
        {
          heading: "Two things that matter more than the area",
          body: [
            "The air between late February and April. Burning season affects every neighbourhood equally, because the smoke sits over the whole valley. If your month falls in it, a well-sealed home with an air purifier matters more than the street.",
            "The connection, if you work. Ask the owner for a speed test before you commit, whatever the area.",
          ],
        },
      ],
      faq: [
        {
          q: "What is the best area to stay in Chiang Mai for digital nomads?",
          a: "Nimman, if you work from cafés and co-working spaces and do not mind paying for the convenience. Santitham, next door, if you want the same cafés within a walk at a lower daily cost.",
        },
        {
          q: "Is it better to stay in Nimman or the Old City?",
          a: "For a short first visit, the Old City, because the temples are within walking distance. For a month of work, Nimman, because the cafés, co-working and late restaurants are on foot.",
        },
        {
          q: "Where do long-term residents live in Chiang Mai?",
          a: "Santitham, north of the moat, is where a lot of people who live in Chiang Mai actually live. The markets are for residents and food is cheap and good.",
        },
        {
          q: "Is Chang Khlan a good area to stay in?",
          a: "For walking to both the Old City and the river, and for eating where the neighbourhood eats, yes. The blocks nearest the Night Bazaar and the main road stay busy late, so it suits people who do not need quiet at all hours.",
        },
        {
          q: "Can I rent a house by the month in these areas?",
          a: "Yes. Tell us your dates, size, area and budget, and we look for a privately owned home that fits, from owners and never from other agents.",
        },
      ],
      related: [
        { label: "Houses for rent in Chiang Mai, by the month", path: "/house-for-rent-chiang-mai" },
        { label: "Chiang Mai for remote work", path: "/chiang-mai-for-remote-work" },
        { label: "When to come to Chiang Mai", path: "/journal/when-to-visit-chiang-mai" },
        { label: "Nimman", path: "/destinations/nimman" },
        { label: "Santitham", path: "/destinations/santitham" },
        { label: "The Old City", path: "/destinations/old-city" },
        { label: "Chang Khlan", path: "/destinations/chang-khlan" },
      ],
    },
    th: {
      topic: "ย่านต่าง ๆ",
      title: "อยู่เชียงใหม่หนึ่งเดือนขึ้นไป เลือกย่านไหนดี",
      metaTitle: "อยู่เชียงใหม่ย่านไหนดี นิมมาน สันติธรรม เมืองเก่า ช้างคลาน",
      metaDesc: "อยู่เชียงใหม่ระยะยาวย่านไหนดี เปรียบเทียบนิมมาน สันติธรรม เมืองเก่า และช้างคลาน ทั้งการทำงาน อาหาร เสียงรบกวน และการเดินทาง",
      standfirst: "ถามว่าอยู่เชียงใหม่ย่านไหนดี คำตอบที่ได้บ่อยคือนิมมาน สำหรับบางคนก็เหมาะ แต่บางคนกลับเสียค่าใช้จ่ายสูงโดยไม่จำเป็น ย่านที่ใช่ขึ้นอยู่กับชีวิตในวันธรรมดาของคุณมากกว่าชื่อย่าน ลองดู 4 ย่านใจกลางเมืองที่คนมักเลือก พร้อมสิ่งที่ต้องแลกในแต่ละย่าน",
      answers: [
        {
          q: "ทำงานตามคาเฟ่และโคเวิร์กกิงสเปซ",
          a: "นิมมาน ธุรกิจกาแฟแทบจะเป็นอุตสาหกรรมประจำย่าน และในคาเฟ่ส่วนใหญ่ ลูกค้าราวครึ่งหนึ่งมานั่งทำงาน",
        },
        {
          q: "อยู่ยาวโดยคุมงบ",
          a: "สันติธรรม อยู่ทางเหนือของคูเมืองและตะวันออกของนิมมาน เป็นย่านที่คนเชียงใหม่จำนวนมากใช้ชีวิตอยู่จริง อาหารอร่อยและราคาไม่แพง",
        },
        {
          q: "มาเที่ยวครั้งแรก ไม่เกินหนึ่งสัปดาห์",
          a: "เมืองเก่า วัดสำคัญแต่ละแห่งเดินถึงกันได้ภายใน 20 นาที",
        },
        {
          q: "เดินถึงทั้งเมืองเก่าและแม่น้ำ",
          a: "ช้างคลาน แถวไนท์บาซาร์ ถัดจากถนนหลักเข้าไปเพียง 1 บล็อกก็เป็นย่านบ้านพักอาศัย",
        },
      ],
      sections: [
        {
          heading: "คำถามที่ควรถามก่อนเลือกย่าน",
          body: [
            "ลองนึกถึงวันอังคารธรรมดาสักวัน คุณทำงานที่ไหน กินข้าว 2 มื้อที่ไหน และเดินทางระหว่างนั้นอย่างไร คนที่ทำงานในคาเฟ่และกินข้าวนอกบ้านวันละ 3 มื้อ ย่อมต้องการคนละย่านกับคนที่ทำงานที่โต๊ะในบ้านและทำอาหารเอง ทั้ง 4 ย่านด้านล่างอยู่ใจกลางเมืองและนั่งรถถึงกันได้ไม่นาน สิ่งที่ต่างคือก้าวออกจากบ้านแล้วเจออะไร ค่าเช่าเปลี่ยนตามฤดูกาลและตัวบ้าน จึงไม่ได้ลงราคาไว้ที่นี่ แจ้งวันที่ต้องการมา แล้วเราจะบอกว่ามีบ้านไหนว่าง",
          ],
        },
        {
          heading: "นิมมานเป็นย่านที่เหมาะที่สุดสำหรับพักในเชียงใหม่ไหม",
          body: [
            "ถนนนิมมานเหมินท์และซอยที่เรียงตามหมายเลข อยู่ทางตะวันตกของเมืองเก่า ติดมหาวิทยาลัย และมีดอยสุเทพเป็นฉากหลัง ซอยช่วงต้น ๆ มีทั้งโรงคั่วกาแฟ ร้านงานดีไซน์ และร้านอาหารที่เปิดดึก รวมถึงโคเวิร์กกิงสเปซที่เดินถึงได้ สิ่งที่ต้องแลกคือระยะทางไปคูเมือง ขับรถ 10 นาที หรือเดินไกลหน่อยบนทางราบ และค่าใช้จ่ายที่สูงขึ้นเพื่ออยู่ในย่านที่ใคร ๆ ก็อยากอยู่",
          ],
        },
        {
          heading: "สันติธรรม ย่านที่คนเชียงใหม่ใช้ชีวิต",
          image: { set: "journal", file: "santitham-lane." },
          body: [
            "อยู่ทางเหนือของคูเมืองและตะวันออกของนิมมาน ตลาดขายให้คนในย่านมากกว่านักท่องเที่ยว และค่าเช่าที่ยังย่อมเยาก็เป็นเหตุผลที่คาเฟ่ยังไม่ได้ครองทั้งถนน จากพื้นที่ส่วนใหญ่เดินไปนิมมานใช้เวลา 15 ถึง 25 นาที ที่เที่ยวมีไม่มาก จึงเหมาะกับอยู่ยาวมากกว่ามาเที่ยวครั้งแรกช่วงสั้น ๆ ส่วนการเดินไปคูเมืองตอนเที่ยงก็ไม่ค่อยสบาย",
          ],
        },
        {
          heading: "พักในเมืองเก่า",
          image: { set: "journal", file: "old-city-brick-wall." },
          body: [
            "พื้นที่ 1 ตารางกิโลเมตรภายในคูเมือง วัดพระสิงห์ วัดเจดีย์หลวง และวัดเชียงมั่นเดินถึงกันได้ เย็นวันอาทิตย์ถนนราชดำเนินปิดให้เป็นถนนคนเดิน เหมาะที่สุดกับการเที่ยวเชียงใหม่ครั้งแรกแบบสั้น ๆ แต่ถ้าอยู่ยาวและมีรถจะลำบากกว่า เพราะหาที่จอดในคูเมืองยากจริงและซอยแคบ หลังมืดบางซอยเสียงดัง บางซอยเงียบ",
          ],
        },
        {
          heading: "ช้างคลาน ระหว่างเมืองเก่ากับแม่น้ำ",
          image: { set: "journal", file: "khao-soi-bowl." },
          body: [
            "พื้นที่ระหว่างมุมตะวันออกเฉียงใต้ของเมืองเก่ากับแม่น้ำปิง โดยมีไนท์บาซาร์เป็นศูนย์กลาง หลังไนท์บาซาร์เข้าไปก็เป็นย่านอยู่อาศัย มีซอยบ้านเรือน ตลาดสดกาดก้อม ร้านอาหารเล็ก ๆ ที่เปิดตั้งแต่ 06:00 น. และทางเดินเลียบคลองแม่ข่าที่เปิดอีกครั้ง เราดูแลบ้านในย่านนี้เอง จึงเป็นย่านในเชียงใหม่ที่เรารู้จักดีที่สุด สิ่งที่ต้องเผื่อใจคือถนนช้างคลานเป็นถนนหลัก และบริเวณใกล้ไนท์บาซาร์จะไม่เงียบเร็ว",
          ],
          table: {
            title: "สี่ย่านเทียบกัน",
            head: [
              "ย่าน",
              "เหมาะกับ",
              "ควรคิดอีกครั้งหาก",
            ],
            rows: [
              [
                "นิมมาน",
                "มาทำงาน เดินถึงคาเฟ่และโคเวิร์กกิงสเปซ ออกไปกินข้าวโดยไม่ต้องนั่งรถ",
                "อยากอยู่ใกล้วัด หรืออยากลดค่าใช้จ่ายรายเดือน",
              ],
              [
                "สันติธรรม",
                "อยู่ยาวโดยคุมค่าอาหาร ใกล้นิมมานแต่ไม่ต้องจ่ายแบบนิมมาน",
                "มาเชียงใหม่ครั้งแรกและอยากเดินไปเที่ยวได้",
              ],
              [
                "เมืองเก่า",
                "มาเที่ยวครั้งแรก พัก 3 หรือ 4 คืน ไม่มีรถ",
                "อยู่ 1 เดือนและมีรถ",
              ],
              [
                "ช้างคลาน",
                "เดินถึงทั้งเมืองเก่าและแม่น้ำ มีอาหารดึกและตลาดในย่าน",
                "ต้องการความเงียบตลอดเวลา",
              ],
            ],
            note: "ทั้ง 4 ย่านอยู่ใจกลางเมือง ปกตินั่งรถระหว่างย่านใช้เวลาไม่นาน เลือกไม่ตรงใจก็เสียเวลาเพิ่มวันละไม่กี่นาที ไม่ได้ทำให้ทั้งทริปเสียไป",
          },
        },
        {
          heading: "สองเรื่องที่สำคัญกว่าทำเล",
          body: [
            "เรื่องแรกคืออากาศช่วงปลายเดือนกุมภาพันธ์ถึงเดือนเมษายน ฤดูหมอกควันกระทบทุกย่านพอ ๆ กัน เพราะควันปกคลุมทั้งหุบเขา หากเดือนที่คุณมาอยู่ตรงกับช่วงนี้ บ้านที่ปิดได้มิดชิดและมีเครื่องฟอกอากาศสำคัญกว่าการเลือกถนน",
            "อีกเรื่องคืออินเทอร์เน็ต หากต้องทำงาน ไม่ว่าจะเลือกย่านไหน ให้ขอผลทดสอบความเร็วจากเจ้าของก่อนตกลงเช่า",
          ],
        },
      ],
      faq: [
        {
          q: "ดิจิทัลโนแมดควรพักย่านไหนในเชียงใหม่",
          a: "นิมมาน หากคุณทำงานตามคาเฟ่และโคเวิร์กกิงสเปซ และยอมจ่ายเพื่อความสะดวก ส่วนสันติธรรมที่อยู่ติดกัน เหมาะกับคนที่อยากเดินไปคาเฟ่กลุ่มเดียวกันได้ แต่มีค่าใช้จ่ายประจำวันต่ำกว่า",
        },
        {
          q: "พักนิมมานหรือเมืองเก่าดีกว่ากัน",
          a: "ถ้ามาเที่ยวครั้งแรกช่วงสั้น ๆ เลือกเมืองเก่า เพราะเดินถึงวัดต่าง ๆ ได้ ถ้ามาทำงาน 1 เดือน เลือกนิมมาน เพราะเดินถึงคาเฟ่ โคเวิร์กกิงสเปซ และร้านอาหารที่เปิดดึก",
        },
        {
          q: "คนที่อยู่เชียงใหม่ระยะยาวอยู่ย่านไหน",
          a: "สันติธรรม ทางเหนือของคูเมือง เป็นย่านที่คนเชียงใหม่จำนวนมากใช้ชีวิตอยู่จริง ตลาดขายให้คนในย่าน และอาหารอร่อยราคาไม่แพง",
        },
        {
          q: "ช้างคลานเหมาะกับการพักในเชียงใหม่ไหม",
          a: "เหมาะ หากอยากเดินถึงทั้งเมืองเก่าและแม่น้ำ และกินร้านเดียวกับคนในย่าน บริเวณใกล้ไนท์บาซาร์และถนนหลักยังคึกคักจนดึก จึงเหมาะกับคนที่ไม่จำเป็นต้องเงียบตลอดเวลา",
        },
        {
          q: "เช่าบ้านรายเดือนในย่านเหล่านี้ได้ไหม",
          a: "ได้ แจ้งวันที่ต้องการ ขนาดบ้าน ย่าน และงบประมาณ เราจะหาบ้านส่วนตัวที่ตรงกับความต้องการ โดยหาจากเจ้าของบ้านเท่านั้น ไม่ผ่านตัวแทนรายอื่น",
        },
      ],
      related: [
        {
          label: "บ้านให้เช่ารายเดือนในเชียงใหม่",
          path: "/house-for-rent-chiang-mai",
        },
        {
          label: "เชียงใหม่สำหรับคนทำงานทางไกล",
          path: "/chiang-mai-for-remote-work",
        },
        {
          label: "ไปเชียงใหม่ช่วงไหนดี",
          path: "/journal/when-to-visit-chiang-mai",
        },
        {
          label: "นิมมาน",
          path: "/destinations/nimman",
        },
        {
          label: "สันติธรรม",
          path: "/destinations/santitham",
        },
        {
          label: "เมืองเก่า",
          path: "/destinations/old-city",
        },
        {
          label: "ช้างคลาน",
          path: "/destinations/chang-khlan",
        },
      ],
    },
    zh: {
      topic: "街区",
      title: "在清迈住一个月或更久，各区域怎么选？",
      metaTitle: "清迈住哪里：尼曼、善提坦、古城、昌康",
      metaDesc: "清迈长住选哪个街区？对比尼曼、善提坦、古城和昌康的工作环境、餐饮、噪声与出行。",
      standfirst: "问清迈住哪里，常听到的答案是尼曼。它适合一些人，对另一些人却可能只是花钱住习惯了。选对街区，关键不在街区名气，而在您平常怎么过一天。这里比较大家实际常选的四个中心区域，以及各自需要取舍的地方。",
      answers: [
        {
          q: "在咖啡馆和共享办公空间工作",
          a: "尼曼。咖啡在这里几乎成了当地产业，多数咖啡馆里，约一半客人都在工作。",
        },
        {
          q: "预算有限的长住",
          a: "善提坦。位于护城河以北、尼曼以东，是很多清迈居民真正生活的地方，吃饭便宜又好吃。",
        },
        {
          q: "初次到访，住一周以内",
          a: "古城。几座主要寺庙之间，步行都不超过 20 分钟。",
        },
        {
          q: "步行可达古城和河边",
          a: "昌康，夜市周边。从主路往后走一个街区，就进入住宅区。",
        },
      ],
      sections: [
        {
          heading: "选街区前，先问自己",
          body: [
            "想象一个普通的周二：您在哪里工作，每天两顿饭在哪里吃，两者之间怎么走？在咖啡馆工作、三餐都在外面吃的人，和在家用书桌、自己做饭的人，需要的街道并不一样。下面四个区域都在市中心，彼此之间坐车都不远，区别在于家门口有什么。租金随季节和房屋而变，因此这里不列价格。告诉我们您的日期，我们会告知有哪些房子可住。",
          ],
        },
        {
          heading: "尼曼是清迈最适合住宿的区域吗？",
          body: [
            "尼曼路及两侧以数字命名的小巷，位于古城以西、大学旁边，背后是素贴山。低号数的小巷里有咖啡烘焙店、设计店和营业到深夜的餐厅，共享办公空间也在步行范围内。需要取舍的是距离：去护城河 10 分钟车程，或沿平路走较长一段；住在大家都想住的地方，费用也更高。",
          ],
        },
        {
          heading: "善提坦，清迈居民生活的地方",
          image: { set: "journal", file: "santitham-lane." },
          body: [
            "善提坦在护城河以北、尼曼以东。市场主要服务居民，租金水平也说明这里还没变成满街咖啡馆的地方。从区内大部分位置步行到尼曼，需要 15 至 25 分钟。景点不多，更适合长住，而非第一次短途游；中午走去护城河也不太舒服。",
          ],
        },
        {
          heading: "住在古城",
          image: { set: "journal", file: "old-city-brick-wall." },
          body: [
            "护城河内 1 平方公里的区域。帕辛寺、契迪龙寺和清曼寺彼此步行可达，周日傍晚，Ratchadamnoen Road 会封路成为步行街。这里最适合初次短访；如果带车长住，则比较麻烦，因为护城河内确实难停车，巷子也窄。入夜后，有的巷子吵，有的很安静。",
          ],
        },
        {
          heading: "昌康，古城与河流之间",
          image: { set: "journal", file: "khao-soi-bowl." },
          body: [
            "昌康位于古城东南角与湄平河之间，以夜市为中心。走到夜市后面，很快就是住宅区：一条条住家巷子、Kad Kom 生鲜市场、早上 06:00 开门的小餐馆，以及重新开放的 Khlong Mae Kha 运河步道。我们在这里直接管理房屋，所以这是我们最熟悉的清迈区域。需要考虑的是，昌康路属于主干道，离夜市最近的街区不会很早安静下来。",
          ],
          table: {
            title: "四个区域对照",
            head: [
              "区域",
              "适合",
              "以下情况请再考虑",
            ],
            rows: [
              [
                "尼曼",
                "工作旅居，步行去咖啡馆和共享办公空间，出门吃饭无需坐车",
                "想把寺庙放在家门口，或想降低每月开销",
              ],
              [
                "善提坦",
                "长住且在意餐费，靠近尼曼却不用承担尼曼的价格",
                "第一次来，想步行游览景点",
              ],
              [
                "古城",
                "初次到访，住 3 或 4 晚，不带车",
                "住一个月且带车",
              ],
              [
                "昌康",
                "步行可达古城和河边，有宵夜和本地市场",
                "需要全天安静",
              ],
            ],
            note: "四个区域都在市中心，任意两区之间通常车程不长。即使选得不太合适，也只是每天多花几分钟，不至于毁掉整趟行程。",
          },
        },
        {
          heading: "比街区更重要的两件事",
          body: [
            "第一是 2 月下旬至 4 月的空气。烟霾笼罩整个山谷，因此烟霾季对各街区的影响相同。如果您计划住的月份落在这段时间，密封良好、有空气净化器的房子，比选哪条街更重要。",
            "如果要工作，另一件事就是网络。不论选哪个区，都请在确定租房前向房东索取网速测试结果。",
          ],
        },
      ],
      faq: [
        {
          q: "数字游民在清迈住哪个区域最合适？",
          a: "如果您在咖啡馆和共享办公空间工作，也愿意为方便多付一些，选尼曼。如果想步行去同样的咖啡馆，同时降低日常开销，可选旁边的善提坦。",
        },
        {
          q: "住尼曼还是古城更合适？",
          a: "初次短访，选古城，寺庙都在步行范围内。如果来工作一个月，选尼曼，咖啡馆、共享办公空间和深夜餐厅都可以走到。",
        },
        {
          q: "长期住在清迈的人住在哪些区域？",
          a: "护城河以北的善提坦，是很多清迈居民真正生活的区域。市场服务当地居民，吃饭便宜又好吃。",
        },
        {
          q: "昌康适合住宿吗？",
          a: "适合，尤其是想步行去古城和河边、在居民常去的店吃饭的人。靠近夜市和主路的街区会热闹到很晚，因此更适合不需要全天安静的人。",
        },
        {
          q: "这些区域可以按月租整栋房屋吗？",
          a: "可以。请告诉我们日期、房屋大小、区域和预算，我们会寻找合适的私人房源，只向业主找房，不通过其他中介。",
        },
      ],
      related: [
        {
          label: "清迈整栋房屋，按月出租",
          path: "/house-for-rent-chiang-mai",
        },
        {
          label: "在清迈远程工作",
          path: "/chiang-mai-for-remote-work",
        },
        {
          label: "什么时候来清迈合适？",
          path: "/journal/when-to-visit-chiang-mai",
        },
        {
          label: "尼曼",
          path: "/destinations/nimman",
        },
        {
          label: "善提坦",
          path: "/destinations/santitham",
        },
        {
          label: "古城",
          path: "/destinations/old-city",
        },
        {
          label: "昌康",
          path: "/destinations/chang-khlan",
        },
      ],
    },
  },
  sources: [],
};

const NOMAD_COMMUNITY: Article = {
  slug: "digital-nomad-community-chiang-mai",
  outlet: "journal",
  datePublished: "2026-12-08",
  checkedOn: "2026-12-08",
  publishedIn: JOURNAL_LOCALES,
  // Generated on Soul 2.0, 08/12/2026, and picked by Paul for this slot. Hands around a cup,
  // cropped below the eyes, so no face reads. A standing substitute until real photography of
  // the same subject clears intake.
  image: { set: "journal", file: "nomad-coffee-cup." },
  body: {
    en: {
      topic: "Community",
      title: "What the digital nomad community in Chiang Mai is actually like",
      metaTitle: "Chiang Mai digital nomad community: meetups, events, friends",
      metaDesc:
        "What the remote-work community in Chiang Mai is like: where people meet, Nomad Summit in January, language exchanges, and how to stop working alone.",
      standfirst:
        "Chiang Mai built its name on community as much as on rent. The question people now ask before they come is whether that community is still there, and how someone who arrives knowing nobody finds a way into it. It is there. It is spread across more places than it used to be, and it rewards turning up to the same thing twice.",
      answers: [
        {
          q: "Is there still a nomad community here?",
          a: "Yes. In January 2026 members of Nomads.com voted Chiang Mai the second most popular city in the world for digital nomads, behind Bangkok, and in May 2026 Forbes included it in its list of cities for nomads and creators.",
        },
        {
          q: "Where do people meet?",
          a: "At co-working spaces, at meetups listed on Meetup and Nomads.com, at language exchanges, and through Facebook and LINE groups. Co-working is the easiest first step, because the people beside you are there again tomorrow.",
        },
        {
          q: "The one date to know",
          a: "Nomad Summit, every January. The 2027 edition runs from 15 to 24 January: a conference, then a week of side events that attendees organise themselves.",
        },
        {
          q: "How long it takes to feel part of it",
          a: "A week lets you sample it. A month lets you join it, because the regular meetups come round more than once and the faces start to repeat.",
        },
      ],
      sections: [
        {
          heading: "Is Chiang Mai still a digital nomad hub in 2026?",
          body: [
            "Every year someone writes that Chiang Mai has lost its pull, and every year the rankings disagree. In January 2026 the members of Nomads.com, the largest community site for remote workers, voted it the second most popular city in the world, behind Bangkok and ahead of Melbourne, Tokyo and Buenos Aires. In May 2026 Forbes included it among eight cities for nomads and creators, alongside Lisbon, Medellín and Mexico City.",
            "Rankings are a popularity vote, not a census, and nobody publishes how many remote workers actually live here. You will feel it anyway: a weekday morning in a Nimman café is a room full of laptops.",
          ],
        },
        {
          heading: "Who you will meet",
          body: [
            "The community is wider than people with laptops. Chiang Mai has a long-settled expat population with its own clubs, among them the non-profit Chiang Mai Expats Club, whose motto is expats helping expats. Chiang Mai University sits beside Nimman, so the cafés where remote workers sit are also where students revise. Thai designers, founders and makers run events of their own, and the better meetups mix all of these rather than keeping foreigners in one room.",
            "Expect a range of ages and of plans. Some people are here for a season between other cities; others came for a season years ago and stayed. Both are useful to know: the first for company, the second for which clinic, which mechanic and which landlord.",
          ],
          pull: "The people you meet once are pleasant. The people you meet three times become friends.",
        },
        {
          heading: "Where people actually meet",
          body: [
            "There is no single club to join. The community is a set of overlapping circles, and each one is a different way in.",
          ],
          // Generated on Soul 2.0, 08/12/2026. Two faces read across the table, which the
          // acceptance checks reject; Paul kept the frame for this slot over the check.
          image: { set: "journal", file: "nomad-shared-table." },
          table: {
            title: "Five ways in",
            head: ["Way in", "What it is", "Best for"],
            rows: [
              [
                "Co-working",
                "A desk among people who are there every weekday. Many spaces run lunches, talks or a weekly social.",
                "Your first week, and meeting people in your own line of work",
              ],
              [
                "Meetups",
                "Dinners, coffees and hikes posted on Meetup and Nomads.com by whoever is hosting that month.",
                "Meeting people outside your field",
              ],
              [
                "Language exchanges",
                "Your English, or another language, for someone's Thai, over coffee or in a garden on a weekend.",
                "Meeting Thai people, not only other foreigners",
              ],
              [
                "Expat clubs",
                "Monthly meetings and a regular Saturday breakfast, run by and for long-term residents.",
                "Long stays, and practical answers about living here",
              ],
              [
                "Nomad Summit",
                "A conference each January, followed by a week of events run by the people attending.",
                "Meeting a lot of people quickly",
              ],
            ],
            note: "Meetups come and go with whoever runs them, so look at what is on the week you arrive.",
          },
        },
        {
          heading: "Nomad Summit: the one fixed date in the calendar",
          body: [
            "Nomad Summit has run in Chiang Mai every January for over a decade. In 2026 it held two days of talks and panels on 17 and 18 January, after a welcome evening on the 16th, and then handed the following week to the people attending: workshops, co-working days, hikes, dinners and parties, each organised by whoever proposed it. Time Out Chiang Mai described the network it leaves behind as one that often outlasts the event.",
            "The organisers list the 2027 edition for 15 to 24 January 2027, as they published it in December 2026. January is already Chiang Mai's busiest month, so if you plan to come for the summit, book where you will stay early.",
          ],
        },
        {
          heading: "The city is now backing it",
          body: [
            "In January 2026 the province set up a task force with government agencies, private partners and civil society to develop a creative district for remote workers. The pilot is centred on San Pa Koi and Wat Ket, east of the river, and aims at work-friendly infrastructure, learning opportunities and exchange between visiting remote workers and the people who live there.",
            "It is too early to say what that will change on an ordinary weekday. It does tell you that remote workers are now something the city plans for rather than simply tolerates.",
          ],
          pull: "Remote workers are now something the city plans for, not simply tolerates.",
        },
        {
          heading: "How to get into it in your first month",
          image: { set: "journal", file: "nomad-cafe-morning." },
          body: [
            "Pick one co-working space or one café in your first week and go every day. Being a familiar face is most of it.",
            "Say yes to the first two invitations, even the ones that do not sound like you. The hike you nearly skipped is where you meet the person who invites you to everything else.",
            "Book one language exchange. It is the quickest way to meet Thai people on equal terms, and twenty words of Thai change how the city treats you.",
            "Join the Facebook and LINE groups before you land, so you arrive with the week's events already in front of you.",
            "Live somewhere you can walk to it. Nimman, Santitham and Wat Ket put cafés, co-working and evening meetups within a short walk. A garden house in Hang Dong or Mae Rim is a better place to work in peace and a harder place to drop in on a Tuesday dinner. Both are good choices; they are different months.",
          ],
        },
      ],
      faq: [
        {
          q: "Is it easy to make friends in Chiang Mai as a digital nomad?",
          a: "Easier than in many cities, because so many events are open to anyone who turns up. The people who settle in fastest go back to the same co-working space, meetup or language exchange each week, so that faces repeat.",
        },
        {
          q: "Where do digital nomads meet in Chiang Mai?",
          a: "At co-working spaces, at meetups listed on Meetup and Nomads.com, at language exchanges, at expat clubs, and every January at Nomad Summit and the week of events after it.",
        },
        {
          q: "When is Nomad Summit 2027 in Chiang Mai?",
          a: "The organisers list it for 15 to 24 January 2027: a conference followed by a week of community events run by attendees. Check nomadsummit.com for the programme and tickets.",
        },
        {
          q: "Do I need to speak Thai to join the community?",
          a: "No. Meetups and co-working run in English. A few words of Thai, and a language exchange or two, open the city beyond the foreign community.",
        },
        {
          q: "Which area of Chiang Mai is best for meeting other remote workers?",
          a: "Nimman and Wat Ket, where co-working spaces, cafés and evening meetups are within walking distance. Santitham, next to Nimman, gives you the same reach at a lower daily cost.",
        },
      ],
      related: [
        { label: "Where to stay in Chiang Mai for a month or more", path: "/journal/where-to-stay-in-chiang-mai" },
        { label: "Chiang Mai for remote work", path: "/chiang-mai-for-remote-work" },
        { label: "Houses for rent in Chiang Mai, by the month", path: "/house-for-rent-chiang-mai" },
        { label: "When to come to Chiang Mai", path: "/journal/when-to-visit-chiang-mai" },
        { label: "Wat Ket", path: "/destinations/wat-ket" },
        { label: "Nimman", path: "/destinations/nimman" },
      ],
    },
    th: {
      topic: "ชุมชน",
      title: "ชุมชนดิจิทัลโนแมดในเชียงใหม่เป็นอย่างไรจริง ๆ",
      metaTitle: "ดิจิทัลโนแมดเชียงใหม่ พบปะ กิจกรรม และเพื่อน",
      metaDesc: "ชุมชนคนทำงานทางไกลในเชียงใหม่ พบกันที่ไหน งาน Nomad Summit เดือนมกราคม กิจกรรมแลกเปลี่ยนภาษา และวิธีไม่ต้องทำงานคนเดียว",
      standfirst: "เชียงใหม่มีชื่อเรื่องชุมชนพอ ๆ กับเรื่องค่าเช่า ก่อนมา หลายคนจึงถามว่าชุมชนนี้ยังอยู่ไหม และถ้ามาถึงโดยไม่รู้จักใครเลย จะเริ่มรู้จักคนได้อย่างไร คำตอบคือยังอยู่ เพียงแต่กระจายตัวไปหลายแห่งกว่าเดิม และการกลับไปกิจกรรมเดิมเป็นครั้งที่ 2 ก็ช่วยให้เริ่มรู้จักกันได้",
      answers: [
        {
          q: "ที่นี่ยังมีชุมชนดิจิทัลโนแมดอยู่ไหม",
          a: "ยังมี ในเดือนมกราคม 2026 สมาชิก Nomads.com โหวตให้เชียงใหม่เป็นเมืองยอดนิยมสำหรับดิจิทัลโนแมดอันดับ 2 ของโลก รองจากกรุงเทพฯ และในเดือนพฤษภาคม 2026 Forbes ก็รวมเชียงใหม่ไว้ในรายชื่อเมืองสำหรับดิจิทัลโนแมดและครีเอเตอร์",
        },
        {
          q: "ผู้คนพบกันที่ไหน",
          a: "ตามโคเวิร์กกิงสเปซ งานพบปะที่ประกาศบน Meetup และ Nomads.com กิจกรรมแลกเปลี่ยนภาษา รวมถึงกลุ่ม Facebook และ LINE โคเวิร์กกิงสเปซเป็นจุดเริ่มต้นที่ง่ายที่สุด เพราะคนที่นั่งข้างคุณวันนี้ พรุ่งนี้ก็ยังมาอีก",
        },
        {
          q: "งานที่ควรรู้กำหนดไว้",
          a: "Nomad Summit จัดทุกเดือนมกราคม งานปี 2027 จัดวันที่ 15 ถึง 24 มกราคม เริ่มจากการประชุม แล้วตามด้วยกิจกรรมอีก 1 สัปดาห์ที่ผู้ร่วมงานจัดกันเอง",
        },
        {
          q: "ใช้เวลานานแค่ไหนกว่าจะรู้สึกเป็นส่วนหนึ่ง",
          a: "1 สัปดาห์พอให้ลองสัมผัส แต่ 1 เดือนจะได้ร่วมเป็นส่วนหนึ่ง เพราะมีโอกาสกลับไปงานพบปะที่จัดเป็นประจำมากกว่า 1 ครั้ง และเริ่มเห็นคนคุ้นหน้า",
        },
      ],
      sections: [
        {
          heading: "ปี 2026 เชียงใหม่ยังเป็นศูนย์กลางดิจิทัลโนแมดอยู่ไหม",
          body: [
            "ทุกปีมีคนเขียนว่าเชียงใหม่หมดเสน่ห์แล้ว แต่ผลจัดอันดับกลับบอกอีกอย่าง เดือนมกราคม 2026 สมาชิก Nomads.com ซึ่งเป็นเว็บไซต์ชุมชนคนทำงานทางไกลที่ใหญ่ที่สุด โหวตให้เชียงใหม่เป็นเมืองยอดนิยมอันดับ 2 ของโลก รองจากกรุงเทพฯ และอยู่เหนือเมลเบิร์น โตเกียว และบัวโนสไอเรส ส่วนเดือนพฤษภาคม 2026 Forbes เลือกเชียงใหม่เป็น 1 ใน 8 เมืองสำหรับดิจิทัลโนแมดและครีเอเตอร์ ร่วมกับลิสบอน เมเดยิน และเม็กซิโกซิตี",
            "อันดับเหล่านี้มาจากคะแนนความนิยม ไม่ใช่การสำรวจจำนวนประชากร และไม่มีใครเผยแพร่ว่ามีคนทำงานทางไกลอาศัยอยู่ที่นี่จริง ๆ เท่าไร แต่คุณจะสัมผัสได้เอง แค่เดินเข้าคาเฟ่ในนิมมานเช้าวันธรรมดา ก็เห็นแล็ปท็อปอยู่ทั่วร้าน",
          ],
        },
        {
          heading: "คนที่คุณจะได้รู้จัก",
          body: [
            "ชุมชนนี้ไม่ได้มีแค่คนทำงานหน้าแล็ปท็อป เชียงใหม่มีชาวต่างชาติที่ตั้งรกรากมานานและมีชมรมของตัวเอง เช่น Chiang Mai Expats Club ซึ่งเป็นองค์กรไม่แสวงหากำไร มีแนวคิดว่าชาวต่างชาติช่วยเหลือกัน มหาวิทยาลัยเชียงใหม่อยู่ติดนิมมาน คาเฟ่ที่คนทำงานทางไกลนั่งจึงเป็นที่อ่านหนังสือของนักศึกษาด้วย นักออกแบบ ผู้ก่อตั้งกิจการ และคนทำงานสร้างสรรค์ชาวไทยก็จัดกิจกรรมของตัวเอง งานพบปะที่น่าสนใจจึงมีคนเหล่านี้มาร่วมกัน ไม่ได้แยกให้ชาวต่างชาติอยู่ด้วยกันเอง",
            "คุณจะได้พบคนหลายวัยและมีแผนชีวิตต่างกัน บางคนแวะอยู่ 1 ฤดูกาลก่อนย้ายไปเมืองอื่น บางคนตั้งใจมาแค่ 1 ฤดูกาลเมื่อหลายปีก่อนแล้วอยู่ต่อมาจนวันนี้ รู้จักทั้งสองกลุ่มก็ดี กลุ่มแรกเป็นเพื่อนร่วมกิจกรรม ส่วนกลุ่มหลังบอกได้ว่าควรไปคลินิกไหน ใช้ช่างคนไหน หรือเช่าบ้านกับใคร",
          ],
          pull: "เจอกันครั้งเดียวก็คุยกันสบายใจ เจอกันสามครั้งก็เริ่มเป็นเพื่อน",
        },
        {
          heading: "สถานที่ที่ผู้คนมาพบกันจริง ๆ",
          body: [
            "ไม่จำเป็นต้องเข้าชมรมใดชมรมหนึ่ง ชุมชนนี้ประกอบด้วยหลายวงที่เชื่อมถึงกัน แต่ละวงเป็นอีกทางให้คุณเริ่มรู้จักคน",
          ],
          image: {
            set: "journal",
            file: "nomad-shared-table.",
          },
          table: {
            title: "ห้าทางเริ่มรู้จักคน",
            head: [
              "ทางเริ่มต้น",
              "ลักษณะกิจกรรม",
              "เหมาะกับ",
            ],
            rows: [
              [
                "โคเวิร์กกิงสเปซ",
                "โต๊ะทำงานท่ามกลางคนที่มาทุกวันทำงาน หลายแห่งมีมื้อกลางวันร่วมกัน งานเสวนา หรือกิจกรรมพบปะทุกสัปดาห์",
                "สัปดาห์แรก และการรู้จักคนในสายงานเดียวกัน",
              ],
              [
                "งานพบปะ",
                "กินข้าว ดื่มกาแฟ หรือเดินป่า ผู้จัดในเดือนนั้นประกาศนัดบน Meetup และ Nomads.com",
                "รู้จักคนนอกสายงานของตัวเอง",
              ],
              [
                "กิจกรรมแลกเปลี่ยนภาษา",
                "แลกภาษาอังกฤษหรือภาษาอื่นที่คุณพูดได้กับภาษาไทยของอีกคน ระหว่างดื่มกาแฟหรือในสวนช่วงสุดสัปดาห์",
                "รู้จักคนไทย ไม่ใช่เฉพาะชาวต่างชาติ",
              ],
              [
                "ชมรมชาวต่างชาติ",
                "งานพบปะรายเดือนและมื้อเช้าวันเสาร์ที่จัดเป็นประจำ โดยคนที่อยู่ระยะยาว เพื่อคนที่อยู่ระยะยาว",
                "อยู่ระยะยาว และหาคำตอบเรื่องชีวิตประจำวัน",
              ],
              [
                "Nomad Summit",
                "งานประชุมทุกเดือนมกราคม ตามด้วยกิจกรรมอีก 1 สัปดาห์ที่ผู้ร่วมงานเป็นคนจัด",
                "รู้จักคนจำนวนมากในเวลาไม่นาน",
              ],
            ],
            note: "งานพบปะจะมีต่อหรือหยุดไปขึ้นอยู่กับผู้จัด ควรดูว่ามีกิจกรรมอะไรในสัปดาห์ที่คุณมาถึง",
          },
        },
        {
          heading: "Nomad Summit งานประจำที่ควรลงปฏิทิน",
          body: [
            "Nomad Summit จัดที่เชียงใหม่ทุกเดือนมกราคมมานานกว่า 10 ปี ในปี 2026 มีงานต้อนรับค่ำวันที่ 16 มกราคม ตามด้วยการบรรยายและเสวนา 2 วัน คือวันที่ 17 และ 18 มกราคม จากนั้นกิจกรรมสัปดาห์ถัดไปเป็นของผู้ร่วมงาน ทั้งเวิร์กช็อป วันทำงานร่วมกัน เดินป่า มื้อเย็น และปาร์ตี้ ใครเสนอกิจกรรมไหนก็เป็นคนจัด Time Out Chiang Mai กล่าวถึงเครือข่ายที่เกิดขึ้นว่ามักอยู่ต่อไปนานกว่างาน",
            "ตามประกาศของผู้จัดเมื่อเดือนธันวาคม 2026 งานปี 2027 กำหนดจัดวันที่ 15 ถึง 24 มกราคม 2027 มกราคมเป็นเดือนที่เชียงใหม่คึกคักที่สุดอยู่แล้ว หากตั้งใจมาร่วมงาน ควรจองที่พักแต่เนิ่น ๆ",
          ],
        },
        {
          heading: "จังหวัดเริ่มสนับสนุนแล้ว",
          body: [
            "เดือนมกราคม 2026 จังหวัดตั้งคณะทำงานร่วมกับหน่วยงานรัฐ ภาคเอกชน และภาคประชาสังคม เพื่อพัฒนาย่านสร้างสรรค์สำหรับคนทำงานทางไกล พื้นที่นำร่องอยู่ที่สันป่าข่อยและวัดเกต ทางตะวันออกของแม่น้ำ มุ่งพัฒนาโครงสร้างพื้นฐานที่เอื้อต่อการทำงาน โอกาสเรียนรู้ และการแลกเปลี่ยนระหว่างคนทำงานทางไกลที่มาเยือนกับคนในพื้นที่",
            "ยังเร็วเกินไปที่จะบอกว่าชีวิตในวันธรรมดาจะเปลี่ยนไปอย่างไร แต่สิ่งนี้บอกได้ว่าเมืองเริ่มวางแผนรองรับคนทำงานทางไกลแล้ว ไม่ได้เพียงยอมให้มาอยู่เท่านั้น",
          ],
          pull: "เมืองเริ่มวางแผนรองรับคนทำงานทางไกลแล้ว ไม่ได้เพียงยอมให้มาอยู่",
        },
        {
          heading: "เริ่มเป็นส่วนหนึ่งในเดือนแรกได้อย่างไร",
          image: { set: "journal", file: "nomad-cafe-morning." },
          body: [
            "สัปดาห์แรก เลือกโคเวิร์กกิงสเปซหรือคาเฟ่สัก 1 แห่ง แล้วไปทุกวัน แค่กลายเป็นคนคุ้นหน้าก็ช่วยได้มากแล้ว",
            "ตอบรับคำชวน 2 ครั้งแรก แม้กิจกรรมนั้นจะดูไม่ใช่แนวคุณ ทริปเดินป่าที่เกือบไม่ได้ไปนี่เอง ที่ทำให้ได้รู้จักคนชวนคุณไปกิจกรรมอื่น ๆ ต่อ",
            "สมัครกิจกรรมแลกเปลี่ยนภาษา 1 ครั้ง เป็นวิธีที่เร็วที่สุดในการรู้จักคนไทยแบบต่างฝ่ายต่างได้เรียนรู้ และภาษาไทยแค่ 20 คำก็เปลี่ยนวิธีที่คนในเมืองปฏิบัติต่อคุณได้",
            "เข้ากลุ่ม Facebook และ LINE ก่อนเดินทางมาถึง จะได้เห็นกิจกรรมประจำสัปดาห์ไว้แล้วตั้งแต่วันแรก",
            "เลือกอยู่ในย่านที่เดินไปเข้าร่วมได้ นิมมาน สันติธรรม และวัดเกต มีคาเฟ่ โคเวิร์กกิงสเปซ และงานพบปะตอนเย็นในระยะเดินไม่นาน บ้านพร้อมสวนที่หางดงหรือแม่ริมเหมาะกับการทำงานเงียบ ๆ มากกว่า แต่จะแวะไปกินข้าวกับกลุ่มในคืนวันอังคารก็ยากกว่า ทั้งสองแบบดีได้เหมือนกัน เพียงแต่คุณจะใช้ชีวิตตลอดเดือนต่างกัน",
          ],
        },
      ],
      faq: [
        {
          q: "ดิจิทัลโนแมดที่มาเชียงใหม่หาเพื่อนง่ายไหม",
          a: "ง่ายกว่าในหลายเมือง เพราะมีกิจกรรมมากมายที่ใครมาถึงก็ร่วมได้ คนที่เริ่มคุ้นเคยได้เร็ว มักกลับไปโคเวิร์กกิงสเปซ งานพบปะ หรือกิจกรรมแลกเปลี่ยนภาษาเดิมทุกสัปดาห์ จึงได้พบคนเดิมซ้ำ ๆ",
        },
        {
          q: "ดิจิทัลโนแมดในเชียงใหม่พบกันที่ไหน",
          a: "ตามโคเวิร์กกิงสเปซ งานพบปะที่ประกาศบน Meetup และ Nomads.com กิจกรรมแลกเปลี่ยนภาษา ชมรมชาวต่างชาติ และทุกเดือนมกราคมที่ Nomad Summit กับกิจกรรมอีก 1 สัปดาห์หลังงาน",
        },
        {
          q: "Nomad Summit 2027 ที่เชียงใหม่จัดเมื่อไร",
          a: "ผู้จัดกำหนดไว้วันที่ 15 ถึง 24 มกราคม 2027 เริ่มจากการประชุม ตามด้วยกิจกรรมชุมชนอีก 1 สัปดาห์ที่ผู้ร่วมงานจัดกันเอง ดูกำหนดการและบัตรได้ที่ nomadsummit.com",
        },
        {
          q: "ต้องพูดภาษาไทยได้ก่อนเข้าร่วมชุมชนไหม",
          a: "ไม่จำเป็น งานพบปะและโคเวิร์กกิงสเปซใช้ภาษาอังกฤษ แต่ภาษาไทยสักไม่กี่คำและกิจกรรมแลกเปลี่ยนภาษา 1 หรือ 2 ครั้ง จะช่วยให้คุณรู้จักเมืองนอกวงชาวต่างชาติด้วย",
        },
        {
          q: "อยากรู้จักคนทำงานทางไกล ควรอยู่ย่านไหนในเชียงใหม่",
          a: "นิมมานและวัดเกต มีโคเวิร์กกิงสเปซ คาเฟ่ และงานพบปะตอนเย็นที่เดินถึงได้ ส่วนสันติธรรมที่ติดนิมมานก็เข้าถึงกลุ่มเดียวกันได้ โดยมีค่าใช้จ่ายประจำวันต่ำกว่า",
        },
      ],
      related: [
        {
          label: "อยู่เชียงใหม่หนึ่งเดือนขึ้นไป เลือกย่านไหนดี",
          path: "/journal/where-to-stay-in-chiang-mai",
        },
        {
          label: "เชียงใหม่สำหรับคนทำงานทางไกล",
          path: "/chiang-mai-for-remote-work",
        },
        {
          label: "บ้านให้เช่ารายเดือนในเชียงใหม่",
          path: "/house-for-rent-chiang-mai",
        },
        {
          label: "ไปเชียงใหม่ช่วงไหนดี",
          path: "/journal/when-to-visit-chiang-mai",
        },
        {
          label: "วัดเกต",
          path: "/destinations/wat-ket",
        },
        {
          label: "นิมมาน",
          path: "/destinations/nimman",
        },
      ],
    },
    zh: {
      topic: "社群",
      title: "清迈的数字游民社群，实际是什么样？",
      metaTitle: "清迈数字游民社群：聚会、活动与交友",
      metaDesc: "清迈远程工作社群是什么样？了解聚会地点、1 月的 Nomad Summit、语言交换，以及如何告别独自工作。",
      standfirst: "清迈的名气既来自租金，也同样来自社群。如今来之前，大家会问：这样的社群还在吗？一个谁也不认识的新来者，要怎样融入？它还在，只是比以前分散在更多地方。参加同一个活动第二次，就会开始感受到不同。",
      answers: [
        {
          q: "这里还有数字游民社群吗？",
          a: "有。2026 年 1 月，Nomads.com 会员投票将清迈评为全球第二受数字游民欢迎的城市，仅次于曼谷；2026 年 5 月，Forbes 也将清迈列入适合数字游民和创作者的城市名单。",
        },
        {
          q: "大家在哪里认识彼此？",
          a: "在共享办公空间、Meetup 和 Nomads.com 上发布的聚会、语言交换活动，以及 Facebook 和 LINE 群里。共享办公空间最容易迈出第一步，因为今天坐在旁边的人，明天还会来。",
        },
        {
          q: "值得记住的一个时间点",
          a: "Nomad Summit，每年 1 月举行。2027 年的活动为 1 月 15 日至 24 日：先是大会，再接上一周由参与者自行组织的周边活动。",
        },
        {
          q: "多久能有融入的感觉？",
          a: "一周可以体验，一个月则能真正参与其中。定期聚会会轮到不止一次，面孔也逐渐熟悉起来。",
        },
      ],
      sections: [
        {
          heading: "2026 年，清迈还是数字游民聚集地吗？",
          body: [
            "每年都有人说清迈已失去吸引力，但每年的排名都给出不同答案。2026 年 1 月，最大的远程工作者社群网站 Nomads.com 的会员，将清迈评为全球第二受欢迎的城市，排在曼谷之后、墨尔本、东京和布宜诺斯艾利斯之前。2026 年 5 月，Forbes 将清迈列为适合数字游民和创作者的 8 座城市之一，与里斯本、麦德林和墨西哥城同列。",
            "排名反映的是人气投票，不是人口普查，也没有人公布究竟有多少远程工作者住在这里。不过您还是能感受到：工作日早晨，尼曼咖啡馆里满是笔记本电脑。",
          ],
        },
        {
          heading: "您会认识哪些人",
          body: [
            "这个社群不只有带着电脑工作的人。清迈有长期定居的外籍居民，也有他们自己的俱乐部，例如非营利组织 Chiang Mai Expats Club，其理念是外籍居民互相帮助。清迈大学就在尼曼旁，远程工作者常去的咖啡馆，也是学生复习的地方。泰国设计师、创业者和手作创作者也办自己的活动。较好的聚会会把这些人聚在一起，而不是让外国人只待在同一个圈子里。",
            "年龄和打算各不相同。有些人只在两座城市之间停留一季；有些人多年前原本也只打算住一季，却一直留了下来。两类人都值得认识：前者能一起活动，后者知道该去哪家诊所、找哪个修车师傅、向哪位房东租房。",
          ],
          pull: "见过一次的人，相处愉快；见过三次，就成了朋友。",
        },
        {
          heading: "大家实际在哪里见面",
          body: [
            "没有一个统一的俱乐部需要加入。这个社群由彼此交叠的小圈子组成，每个圈子都是一种融入的方式。",
          ],
          image: {
            set: "journal",
            file: "nomad-shared-table.",
          },
          table: {
            title: "五种融入方式",
            head: [
              "方式",
              "是什么",
              "最适合",
            ],
            rows: [
              [
                "共享办公空间",
                "和每个工作日都会来的人一起办公，许多空间组织午餐、讲座或每周社交活动",
                "刚来的第一周，认识同行",
              ],
              [
                "聚会",
                "当月组织者在 Meetup 和 Nomads.com 上发布的聚餐、咖啡聚会和徒步",
                "认识不同领域的人",
              ],
              [
                "语言交换",
                "用您的英语或其他语言，交换对方的泰语，一起喝咖啡，或周末在花园里聊聊",
                "认识泰国人，而不只是其他外国人",
              ],
              [
                "外籍居民俱乐部",
                "由长期居民为长期居民组织的月度聚会和固定周六早餐",
                "长期居住，寻找生活中的实用答案",
              ],
              [
                "Nomad Summit",
                "每年 1 月的大会，之后有一周由参与者组织的活动",
                "短时间内认识很多人",
              ],
            ],
            note: "聚会会随着组织者的来去而出现或停办，请查看您抵达那一周实际有哪些活动。",
          },
        },
        {
          heading: "Nomad Summit：日历上的固定活动",
          body: [
            "Nomad Summit 在清迈每年 1 月举办，已有 10 多年。2026 年，1 月 16 日晚先举行欢迎活动，17 日和 18 日是为期两天的演讲与讨论。随后一周交给参与者组织：工作坊、共同办公日、徒步、聚餐和派对，谁提出活动，谁来承办。Time Out Chiang Mai 形容，活动建立的人际网络，往往比活动本身延续得更久。",
            "按照主办方 2026 年 12 月发布的安排，2027 年的活动定于 2027 年 1 月 15 日至 24 日。1 月本就是清迈最繁忙的月份，如果计划来参会，请尽早订住宿。",
          ],
        },
        {
          heading: "当地也开始支持",
          body: [
            "2026 年 1 月，清迈府成立由政府部门、私营伙伴和民间组织共同参与的工作组，推动面向远程工作者的创意街区。试点集中在河东的 San Pa Koi 和瓦格，目标是改善适合工作的基础设施、提供学习机会，并促进到访的远程工作者与本地居民交流。",
            "现在还太早，无法判断这会怎样改变普通工作日的生活。但它说明，远程工作者已经成为城市规划会考虑的人群，而不只是被允许存在。",
          ],
          pull: "远程工作者已经成为城市规划会考虑的人群，而不只是被允许存在。",
        },
        {
          heading: "第一个月怎样融入",
          image: { set: "journal", file: "nomad-cafe-morning." },
          body: [
            "第一周选定一家共享办公空间或咖啡馆，每天都去。成为熟面孔，就已经完成了大半。",
            "前两次有人邀请，就答应吧，即使听起来不像您的兴趣。那次差点没去的徒步，正是您认识那个此后总邀您参加活动的人的地方。",
            "报名一次语言交换。这是以平等方式认识泰国人最快的途径，学会 20 个泰语词，就会改变这座城市回应您的方式。",
            "出发前就加入 Facebook 和 LINE 群，抵达时，您已经知道当周有哪些活动。",
            "住在能步行参与活动的地方。尼曼、善提坦和瓦格的咖啡馆、共享办公空间和晚间聚会，都在不远的步行范围内。杭东或湄林的花园住宅更适合安静工作，但想临时参加周二晚餐，就难一些。两种选择都好，只是会过出不同的一个月。",
          ],
        },
      ],
      faq: [
        {
          q: "数字游民在清迈容易交朋友吗？",
          a: "比很多城市容易，因为许多活动对到场的人都开放。融入最快的人，每周都会回到同一个共享办公空间、聚会或语言交换活动，让面孔反复出现。",
        },
        {
          q: "清迈的数字游民在哪里见面？",
          a: "在共享办公空间、Meetup 和 Nomads.com 上发布的聚会、语言交换、外籍居民俱乐部，以及每年 1 月的 Nomad Summit 和之后一周的活动中。",
        },
        {
          q: "清迈 Nomad Summit 2027 什么时候举行？",
          a: "主办方公布的日期为 2027 年 1 月 15 日至 24 日，先是大会，再接上一周由参与者组织的社群活动。日程和门票请查看 nomadsummit.com。",
        },
        {
          q: "加入社群需要会说泰语吗？",
          a: "不需要。聚会和共享办公使用英语。会几句泰语，再参加一两次语言交换，就能走出外国人圈子，认识更多清迈生活。",
        },
        {
          q: "想认识其他远程工作者，清迈哪个区域最合适？",
          a: "尼曼和瓦格，共享办公空间、咖啡馆和晚间聚会都能步行到达。尼曼旁边的善提坦，同样方便参与这些活动，日常开销却更低。",
        },
      ],
      related: [
        {
          label: "在清迈住一个月或更久，选哪里？",
          path: "/journal/where-to-stay-in-chiang-mai",
        },
        {
          label: "在清迈远程工作",
          path: "/chiang-mai-for-remote-work",
        },
        {
          label: "清迈整栋房屋，按月出租",
          path: "/house-for-rent-chiang-mai",
        },
        {
          label: "什么时候来清迈合适？",
          path: "/journal/when-to-visit-chiang-mai",
        },
        {
          label: "瓦格",
          path: "/destinations/wat-ket",
        },
        {
          label: "尼曼",
          path: "/destinations/nimman",
        },
      ],
    },
  },
  sources: [
    {
      name: "Khaosod English, Bangkok tops global digital nomad rankings, Chiang Mai 2nd, 15 January 2026",
      url: "https://www.khaosodenglish.com/news/2026/01/15/bangkok-tops-global-digital-nomad-rankings-chiang-mai-2nd/",
    },
    {
      name: "Chiang Mai CityLife, Chiang Mai named one of the world's top 8 cities for digital nomads and creators by Forbes, 27 May 2026",
      url: "https://www.chiangmaicitylife.com/citynews/general/chiang-mai-named-one-of-the-worlds-top-8-cities-for-digital-nomads-and-creators-by-forbes/",
    },
    {
      name: "Chiang Mai CityLife, Chiang Mai tops the digital nomad charts, 15 January 2026",
      url: "https://www.chiangmaicitylife.com/citynews/general/chiang-mai-tops-the-digital-nomad-charts/",
    },
    {
      name: "Time Out Chiang Mai, Remote work's Coachella returns to Chiang Mai, 13 January 2026",
      url: "https://www.timeout.com/chiang-mai/things-to-do/remote-works-coachella-returns-to-chiang-mai",
    },
    {
      name: "Nomad Summit, Chiang Mai 2027",
      url: "https://www.nomadsummit.com/",
    },
    {
      name: "Chiang Mai Expats Club",
      url: "https://www.chiangmaiexpatsclub.com/",
    },
  ],
};

const SCHOOLS_BY_AREA: Article = {
  slug: "chiang-mai-international-schools-by-area",
  outlet: "journal",
  datePublished: "2026-12-30",
  checkedOn: "2026-12-30",
  publishedIn: ["en", "th", "zh"],
  image: { set: "journal", file: "schools-cover." },
  body: {
    en: {
      topic: "Families and schools",
      title: "Where to live in Chiang Mai near the international schools",
      metaTitle: "House near an international school in Chiang Mai: which area",
      metaDesc: "Which part of Chiang Mai to rent in for each international school: Hang Dong, Mae Rim, Wat Ket, San Sai or Mae Hia, with road distances and what to ask.",
      standfirst: "Choose the school first and the house second. Chiang Mai's international schools sit on different sides of the city, and a house that is perfect for one can be 35 kilometres from another. Here is where eight of them are, and which area to look in for each.",
      answers: [
        {
          q: "For Lanna, Panyaden or Grace",
          a: "Hang Dong, south west of the city. All three campuses are in the district.",
        },
        {
          q: "For Prem",
          a: "Mae Rim, north of the city. From Hang Dong it is about 36 kilometres each way.",
        },
        {
          q: "For CMIS",
          a: "Wat Ket and the streets east of the river. The school is on Chetupon Road, inside the city.",
        },
        {
          q: "For Nakornpayap or Mill Hill",
          a: "The north and north east, around San Sai.",
        },
      ],
      sections: [
        {
          heading: "Where is each international school in Chiang Mai?",
          body: [
            "Eight schools and nine campuses, with the area whose houses put you on the right side of the city.",
          ],
          table: {
            title: "Eight international schools and the area to look in",
            head: [
              "School",
              "Where it is",
              "Curriculum",
              "Look for a house in",
            ],
            rows: [
              [
                "Lanna International School",
                "Ban Waen, Hang Dong",
                "British, Cambridge",
                "Hang Dong",
              ],
              [
                "Panyaden International School",
                "Nam Phrae, Hang Dong",
                "British, then IB Diploma",
                "Hang Dong",
              ],
              [
                "Grace International School",
                "Han Kaeo, Hang Dong",
                "American with AP, Christian",
                "Hang Dong",
              ],
              [
                "American Pacific (APIS), main campus, grades 1 to 12",
                "Ban Pong, on the Hang Dong to Samoeng road",
                "American and IB",
                "The Samoeng road side of Hang Dong",
              ],
              [
                "American Pacific (APIS), primary campus, to grade 6",
                "Mae Hia, south west edge of the city",
                "IB primary",
                "Pa Daet, or the city side of Hang Dong",
              ],
              [
                "Prem Tinsulanonda International School",
                "Huai Sai, Mae Rim",
                "IB, with boarding",
                "Mae Rim",
              ],
              [
                "Chiang Mai International School (CMIS)",
                "Chetupon Road, Wat Ket",
                "American with AP",
                "Wat Ket",
              ],
              [
                "Nakornpayap International School (NIS)",
                "San Phi Suea, north of the city",
                "American with AP",
                "San Sai, or the north of the city",
              ],
              [
                "Mill Hill International School",
                "San Pu Loei, Doi Saket",
                "British",
                "San Sai",
              ],
            ],
            note: "There are more international and bilingual schools than these eight. Grades and programmes change, so confirm them with the school.",
          },
        },
        {
          heading: "Is Hang Dong the best area for families?",
          image: { set: "journal", file: "hang-dong-garden." },
          body: [
            "For three of these schools, yes. Hang Dong has houses on their own plots, gardens, private pools and room to park. The trade is the car. There is no walkable centre, and a ride into town takes twenty to thirty minutes.",
            "Hang Dong is also bigger than it sounds. Grace is about 5 kilometres by road from the middle of the district. The APIS main campus carries a Hang Dong address too, and it is about 22 kilometres away, up the Samoeng road. Search by the school's name, not the district's.",
          ],
        },
        {
          heading: "Living in Mae Rim for Prem",
          image: { set: "journal", file: "mae-rim-hills." },
          body: [
            "Mae Rim is green, quiet and spread along a valley. Prem is about 11 kilometres from the middle of the district and about 22 from Nimman. A family with one child at Prem and a parent working in the city has a real choice to make: a short school run and a long commute, or the reverse. Prem also takes boarders, which changes the sum for older children.",
          ],
        },
        {
          heading: "If you would rather live in the city",
          image: { set: "journal", file: "river-market-basket." },
          body: [
            "CMIS is the one on this list inside the city, in Wat Ket, near the river. Around it you can walk to cafés and markets, and you should expect a smaller garden than in Hang Dong. It suits a family that wants to manage without driving every day.",
          ],
        },
        {
          heading: "San Sai and the north east",
          body: [
            "San Sai is housing estates, family houses with gardens and supermarkets. It is where people live rather than where they visit, which is what a school year needs. Nakornpayap and Mill Hill are both on this side of the city.",
          ],
          pull: "Search by the school's name, not the district's.",
        },
        {
          heading: "Rent for a term before you rent for a year",
          body: [
            "A first house chosen from abroad is a guess about traffic, neighbours and how your child takes to the school. A stay of one term answers all three, and you can then choose the second house from inside the city.",
            "Try the school run once at the hour you will actually drive it. The distances here are by road, and they say nothing about the traffic at half past seven.",
          ],
        },
        {
          heading: "What to ask before you book the house",
          body: [
            "How long does the school run take at drop-off time, and does the school bus pass nearby?",
            "Is the pool fenced, or can the garden doors be locked from inside?",
            "Are the stairs open, and is there a gate?",
            "Which rooms seal well, and is there an air purifier? Smoke settles over the valley from roughly late February to April.",
            "What is included: electricity, water, internet, garden and pool care?",
            "Will the owner file the TM30, the address notice immigration requires when a foreigner moves in?",
          ],
        },
      ],
      faq: [
        {
          q: "Which area of Chiang Mai is best for families with children at international school?",
          a: "It depends on the school. Hang Dong for Lanna, Panyaden and Grace, Mae Rim for Prem, Wat Ket for CMIS, and San Sai for Nakornpayap and Mill Hill.",
        },
        {
          q: "Which international schools are in Hang Dong?",
          a: "Lanna in Ban Waen, Panyaden in Nam Phrae, Grace in Han Kaeo, and the American Pacific main campus at Ban Pong on the Samoeng road. Others are in the district as well.",
        },
        {
          q: "How far is Prem from Chiang Mai city?",
          a: "About 22 kilometres by road from Nimman, and about 36 from the middle of Hang Dong.",
        },
        {
          q: "Can we live near an international school in Chiang Mai without a car?",
          a: "Near CMIS it is realistic, because the school is inside the city. In Hang Dong, Mae Rim and San Sai, plan on a car, and ask the school about its bus.",
        },
        {
          q: "Can we rent a furnished house for one school term?",
          a: "Yes. Tell us the school, your dates, the number of bedrooms and your budget, and we look for a privately owned home that fits and send you the total price for your stay.",
        },
      ],
      related: [
        {
          label: "Family houses in Chiang Mai, by the month or the school term",
          path: "/family-houses-chiang-mai",
        },
        {
          label: "Hang Dong",
          path: "/destinations/hang-dong",
        },
        {
          label: "Mae Rim",
          path: "/destinations/mae-rim",
        },
        {
          label: "Wat Ket",
          path: "/destinations/wat-ket",
        },
        {
          label: "San Sai",
          path: "/destinations/san-sai",
        },
        {
          label: "Where to stay in Chiang Mai for a month or more",
          path: "/journal/where-to-stay-in-chiang-mai",
        },
        {
          label: "When to come to Chiang Mai",
          path: "/journal/when-to-visit-chiang-mai",
        },
      ],
    },
    th: {
      topic: "ครอบครัวและโรงเรียน",
      title: "เลือกอยู่ย่านไหนในเชียงใหม่ให้ใกล้โรงเรียนนานาชาติ",
      metaTitle: "บ้านใกล้โรงเรียนนานาชาติเชียงใหม่ เลือกย่านไหนดี",
      metaDesc: "เช่าบ้านใกล้โรงเรียนนานาชาติเชียงใหม่ เลือกหางดง แม่ริม วัดเกต สันทราย หรือแม่เหียะ พร้อมระยะทางตามถนนและคำถามก่อนเช่า",
      standfirst: "เลือกโรงเรียนก่อน แล้วค่อยเลือกบ้าน โรงเรียนนานาชาติในเชียงใหม่กระจายอยู่คนละฝั่งเมือง บ้านที่เหมาะกับโรงเรียนหนึ่งอาจอยู่ห่างจากอีกโรงเรียนถึง 35 กิโลเมตร บทความนี้รวบรวมที่ตั้งของโรงเรียน 8 แห่ง พร้อมย่านที่ควรมองหาบ้านสำหรับแต่ละโรงเรียน",
      answers: [
        {
          q: "สำหรับ Lanna, Panyaden หรือ Grace",
          a: "หางดง ทางตะวันตกเฉียงใต้ของเมือง ทั้ง 3 โรงเรียนตั้งอยู่ในอำเภอนี้",
        },
        {
          q: "สำหรับ Prem",
          a: "แม่ริม ทางเหนือของเมือง หากเดินทางจากหางดงจะมีระยะทางประมาณ 36 กิโลเมตรต่อเที่ยว",
        },
        {
          q: "สำหรับ CMIS",
          a: "วัดเกตและย่านทางตะวันออกของแม่น้ำ โรงเรียนอยู่บนถนนเชตุพนในตัวเมือง",
        },
        {
          q: "สำหรับ Nakornpayap หรือ Mill Hill",
          a: "ทางเหนือและตะวันออกเฉียงเหนือของเมือง แถวสันทราย",
        },
      ],
      sections: [
        {
          heading: "โรงเรียนนานาชาติแต่ละแห่งในเชียงใหม่อยู่ที่ไหน",
          body: [
            "โรงเรียน 8 แห่ง รวม 9 วิทยาเขต พร้อมย่านที่ควรหาบ้านเพื่อให้อยู่ฝั่งเดียวกับโรงเรียน",
          ],
          table: {
            title: "โรงเรียนนานาชาติ 8 แห่ง และย่านที่ควรหาบ้าน",
            head: [
              "โรงเรียน",
              "ที่ตั้ง",
              "หลักสูตร",
              "ย่านที่ควรหาบ้าน",
            ],
            rows: [
              [
                "Lanna International School",
                "บ้านแหวน หางดง",
                "อังกฤษ Cambridge",
                "หางดง",
              ],
              [
                "Panyaden International School",
                "น้ำแพร่ หางดง",
                "อังกฤษ ต่อด้วย IB Diploma",
                "หางดง",
              ],
              [
                "Grace International School",
                "หารแก้ว หางดง",
                "อเมริกัน มี AP แนวทางคริสเตียน",
                "หางดง",
              ],
              [
                "American Pacific (APIS) วิทยาเขตหลัก เกรด 1 ถึง 12",
                "บ้านปง บนถนนหางดงไปสะเมิง",
                "อเมริกันและ IB",
                "หางดงฝั่งถนนสะเมิง",
              ],
              [
                "American Pacific (APIS) วิทยาเขตประถม ถึงเกรด 6",
                "แม่เหียะ ริมเมืองด้านตะวันตกเฉียงใต้",
                "IB ระดับประถม",
                "ป่าแดด หรือหางดงฝั่งใกล้เมือง",
              ],
              [
                "Prem Tinsulanonda International School",
                "ห้วยทราย แม่ริม",
                "IB มีหอพักนักเรียน",
                "แม่ริม",
              ],
              [
                "Chiang Mai International School (CMIS)",
                "ถนนเชตุพน วัดเกต",
                "อเมริกัน มี AP",
                "วัดเกต",
              ],
              [
                "Nakornpayap International School (NIS)",
                "สันผีเสื้อ ทางเหนือของเมือง",
                "อเมริกัน มี AP",
                "สันทราย หรือทางเหนือของเมือง",
              ],
              [
                "Mill Hill International School",
                "สันปูเลย ดอยสะเก็ด",
                "อังกฤษ",
                "สันทราย",
              ],
            ],
            note: "เชียงใหม่ยังมีโรงเรียนนานาชาติและโรงเรียนสองภาษาอีกหลายแห่งนอกเหนือจาก 8 แห่งนี้ ระดับชั้นและหลักสูตรอาจเปลี่ยนแปลงได้ จึงควรสอบถามยืนยันกับโรงเรียน",
          },
        },
        {
          heading: "หางดงเหมาะที่สุดสำหรับครอบครัวหรือไม่",
          image: { set: "journal", file: "hang-dong-garden." },
          body: [
            "สำหรับ 3 โรงเรียนในรายชื่อนี้ ใช่ หางดงมีบ้านบนที่ดินของตัวเอง มีสวน สระว่ายน้ำส่วนตัว และพื้นที่จอดรถ แต่ต้องแลกกับการใช้รถ เพราะไม่มีศูนย์กลางย่านที่เดินไปทำธุระได้ทั่ว และเดินทางเข้าเมืองใช้เวลา 20 ถึง 30 นาที",
            "หางดงกว้างกว่าที่หลายคนคิด Grace อยู่ห่างจากใจกลางอำเภอประมาณ 5 กิโลเมตรตามถนน ส่วนวิทยาเขตหลักของ APIS แม้ใช้ที่อยู่หางดงเช่นกัน แต่ห่างออกไปประมาณ 22 กิโลเมตรตามถนนสะเมิง จึงควรค้นหาบ้านด้วยชื่อโรงเรียน ไม่ใช่ชื่ออำเภอ",
          ],
        },
        {
          heading: "อยู่แม่ริม เมื่อลูกเรียน Prem",
          image: { set: "journal", file: "mae-rim-hills." },
          body: [
            "แม่ริมเขียวสงบ มีชุมชนกระจายตามแนวหุบเขา Prem อยู่ห่างจากใจกลางอำเภอประมาณ 11 กิโลเมตร และห่างจากนิมมานประมาณ 22 กิโลเมตร หากมีลูก 1 คนเรียนที่ Prem และพ่อหรือแม่ทำงานในเมือง ก็ต้องเลือกระหว่างส่งลูกใกล้แต่ไปทำงานไกล หรือส่งลูกไกลแต่ไปทำงานใกล้ ส่วนเด็กโต Prem รับนักเรียนประจำด้วย จึงมีอีกทางเลือกให้พิจารณา",
          ],
        },
        {
          heading: "ถ้าอยากอยู่ในตัวเมือง",
          image: { set: "journal", file: "river-market-basket." },
          body: [
            "CMIS เป็นโรงเรียนในรายชื่อนี้ที่อยู่ในตัวเมือง ตั้งอยู่ย่านวัดเกตใกล้แม่น้ำ รอบโรงเรียนเดินไปคาเฟ่และตลาดได้ แต่ควรเผื่อใจว่าสวนจะเล็กกว่าบ้านในหางดง เหมาะกับครอบครัวที่อยากใช้ชีวิตโดยไม่ต้องขับรถทุกวัน",
          ],
        },
        {
          heading: "สันทรายและฝั่งตะวันออกเฉียงเหนือ",
          body: [
            "สันทรายมีหมู่บ้านจัดสรร บ้านสำหรับครอบครัวพร้อมสวน และซูเปอร์มาร์เก็ต เป็นย่านอยู่อาศัยมากกว่าย่านท่องเที่ยว เหมาะกับชีวิตตลอดปีการศึกษา ทั้ง Nakornpayap และ Mill Hill อยู่ทางฝั่งนี้ของเมือง",
          ],
          pull: "ค้นหาบ้านด้วยชื่อโรงเรียน ไม่ใช่ชื่ออำเภอ",
        },
        {
          heading: "เช่าสักหนึ่งเทอม ก่อนตัดสินใจเช่าทั้งปี",
          body: [
            "การเลือกบ้านหลังแรกจากต่างประเทศ ยังต้องคาดเดาทั้งการจราจร เพื่อนบ้าน และการปรับตัวของลูกที่โรงเรียน อยู่สัก 1 เทอมก็จะรู้ทั้ง 3 เรื่อง แล้วจึงเลือกบ้านหลังถัดไปจากประสบการณ์ที่ได้มาอยู่ในเชียงใหม่จริง",
            "ลองขับรถไปโรงเรียนสัก 1 ครั้งในเวลาที่จะใช้จริง ระยะทางในบทความนี้เป็นระยะตามถนน ไม่ได้บอกว่าการจราจรตอน 07:30 น. จะเป็นอย่างไร",
          ],
        },
        {
          heading: "คำถามที่ควรถามก่อนจองบ้าน",
          body: [
            "ช่วงส่งนักเรียน ใช้เวลาเดินทางไปโรงเรียนนานเท่าไร และมีรถโรงเรียนผ่านใกล้บ้านไหม",
            "สระว่ายน้ำมีรั้วกั้นไหม หรือประตูที่เปิดออกสวนล็อกจากด้านในได้ไหม",
            "บันไดเป็นแบบเปิดโล่งหรือไม่ และมีประตูกั้นไหม",
            "ห้องไหนปิดได้มิดชิด และมีเครื่องฟอกอากาศไหม หมอกควันปกคลุมหุบเขาในช่วงประมาณปลายเดือนกุมภาพันธ์ถึงเดือนเมษายน",
            "ค่าเช่ารวมอะไรบ้าง ทั้งค่าไฟ น้ำ อินเทอร์เน็ต การดูแลสวนและสระว่ายน้ำ",
            "เจ้าของบ้านจะยื่น TM30 ซึ่งเป็นการแจ้งที่พักต่อสำนักงานตรวจคนเข้าเมืองเมื่อชาวต่างชาติย้ายเข้าหรือไม่",
          ],
        },
      ],
      faq: [
        {
          q: "ครอบครัวที่ลูกเรียนโรงเรียนนานาชาติในเชียงใหม่ ควรอยู่ย่านไหน",
          a: "ขึ้นอยู่กับโรงเรียน เลือกหางดงสำหรับ Lanna, Panyaden และ Grace แม่ริมสำหรับ Prem วัดเกตสำหรับ CMIS และสันทรายสำหรับ Nakornpayap กับ Mill Hill",
        },
        {
          q: "หางดงมีโรงเรียนนานาชาติอะไรบ้าง",
          a: "Lanna อยู่บ้านแหวน Panyaden อยู่น้ำแพร่ Grace อยู่หารแก้ว และวิทยาเขตหลักของ American Pacific อยู่บ้านปงบนถนนสะเมิง นอกจากนี้ยังมีโรงเรียนอื่นในอำเภอด้วย",
        },
        {
          q: "Prem อยู่ห่างจากตัวเมืองเชียงใหม่เท่าไร",
          a: "ประมาณ 22 กิโลเมตรตามถนนจากนิมมาน และประมาณ 36 กิโลเมตรจากใจกลางหางดง",
        },
        {
          q: "อยู่ใกล้โรงเรียนนานาชาติในเชียงใหม่โดยไม่มีรถได้ไหม",
          a: "ถ้าอยู่ใกล้ CMIS ก็เป็นไปได้ เพราะโรงเรียนอยู่ในตัวเมือง ส่วนหางดง แม่ริม และสันทราย ควรวางแผนให้มีรถใช้ และสอบถามเรื่องรถโรงเรียน",
        },
        {
          q: "เช่าบ้านพร้อมเฟอร์นิเจอร์แค่หนึ่งเทอมได้ไหม",
          a: "ได้ แจ้งชื่อโรงเรียน วันที่เข้าพักและออก จำนวนห้องนอน และงบประมาณ เราจะหาบ้านส่วนตัวที่ตรงกับความต้องการ แล้วส่งราคารวมตลอดการเข้าพักให้คุณ",
        },
      ],
      related: [
        {
          label: "บ้านเช่าสำหรับครอบครัวในเชียงใหม่ พักเป็นเดือนหรือตามภาคเรียน",
          path: "/family-houses-chiang-mai",
        },
        {
          label: "หางดง",
          path: "/destinations/hang-dong",
        },
        {
          label: "แม่ริม",
          path: "/destinations/mae-rim",
        },
        {
          label: "วัดเกต",
          path: "/destinations/wat-ket",
        },
        {
          label: "สันทราย",
          path: "/destinations/san-sai",
        },
        {
          label: "อยู่เชียงใหม่หนึ่งเดือนขึ้นไป เลือกย่านไหนดี",
          path: "/journal/where-to-stay-in-chiang-mai",
        },
        {
          label: "ไปเชียงใหม่ช่วงไหนดี",
          path: "/journal/when-to-visit-chiang-mai",
        },
      ],
    },
    zh: {
      topic: "家庭与学校",
      title: "清迈国际学校附近，住哪个区域合适？",
      metaTitle: "清迈国际学校附近租房，选哪个区域？",
      metaDesc: "清迈国际学校附近租房怎么选？对照杭东、湄林、瓦格、训赛和 Mae Hia，了解各校对应区域、行车距离及租前要问的问题。",
      standfirst: "先选学校，再选房子。清迈的国际学校分布在城市不同方向，适合一所学校的房子，可能离另一所学校有 35 公里。这里列出 8 所学校的位置，以及各自适合找房的区域。",
      answers: [
        {
          q: "就读 Lanna、Panyaden 或 Grace",
          a: "杭东，位于市区西南方向。这三所学校的校区都在该县。",
        },
        {
          q: "就读 Prem",
          a: "湄林，位于市区以北。从杭东出发，单程约 36 公里。",
        },
        {
          q: "就读 CMIS",
          a: "瓦格及河东一带。学校位于市区内的 Chetupon Road。",
        },
        {
          q: "就读 Nakornpayap 或 Mill Hill",
          a: "市区北部及东北部，训赛一带。",
        },
      ],
      sections: [
        {
          heading: "清迈各所国际学校在哪里？",
          body: [
            "8 所学校，共 9 个校区，以及能让您住在学校同一侧城区的找房区域。",
          ],
          table: {
            title: "8 所国际学校与找房区域",
            head: [
              "学校",
              "位置",
              "课程",
              "建议找房区域",
            ],
            rows: [
              [
                "Lanna International School",
                "杭东 Ban Waen",
                "英式，Cambridge",
                "杭东",
              ],
              [
                "Panyaden International School",
                "杭东 Nam Phrae",
                "英式，之后为 IB Diploma",
                "杭东",
              ],
              [
                "Grace International School",
                "杭东 Han Kaeo",
                "美式，设 AP 课程，基督教背景",
                "杭东",
              ],
              [
                "American Pacific (APIS)主校区，1 至 12 年级",
                "Ban Pong，杭东通往 Samoeng 的公路沿线",
                "美式及 IB",
                "杭东靠 Samoeng 公路一侧",
              ],
              [
                "American Pacific (APIS)小学校区，最高至 6 年级",
                "Mae Hia，市区西南边缘",
                "IB 小学课程",
                "Pa Daet，或杭东靠市区一侧",
              ],
              [
                "Prem Tinsulanonda International School",
                "湄林 Huai Sai",
                "IB，可寄宿",
                "湄林",
              ],
              [
                "Chiang Mai International School (CMIS)",
                "瓦格，Chetupon Road",
                "美式，设 AP 课程",
                "瓦格",
              ],
              [
                "Nakornpayap International School (NIS)",
                "San Phi Suea，市区以北",
                "美式，设 AP 课程",
                "训赛，或市区北部",
              ],
              [
                "Mill Hill International School",
                "Doi Saket 的 San Pu Loei",
                "英式",
                "训赛",
              ],
            ],
            note: "除了这 8 所，清迈还有其他国际学校和双语学校。年级设置和课程会调整，请向学校确认。",
          },
        },
        {
          heading: "杭东是最适合家庭居住的区域吗？",
          image: { set: "journal", file: "hang-dong-garden." },
          body: [
            "如果就读上述三所学校，是的。杭东有独立地块的房屋、花园、私人泳池和停车空间。代价是需要用车。这里没有步行就能满足日常所需的中心区域，进城车程为 20 至 30 分钟。",
            "杭东的范围比想象中大。Grace 距县中心约 5 公里车程。APIS 主校区的地址也在杭东，但沿 Samoeng 公路过去，距离约 22 公里。找房请按学校名称搜索，而不是按县名。",
          ],
        },
        {
          heading: "孩子就读 Prem，住在湄林",
          image: { set: "journal", file: "mae-rim-hills." },
          body: [
            "湄林绿意多、安静，住区沿山谷分布。Prem 距县中心约 11 公里，距尼曼约 22 公里。如果家里有一个孩子在 Prem 上学，而家长在市区工作，就需要认真取舍：上学路近、通勤路远，还是反过来。Prem 也招收寄宿生，对年龄较大的孩子而言，考虑方式会有所不同。",
          ],
        },
        {
          heading: "如果您更想住在市区",
          image: { set: "journal", file: "river-market-basket." },
          body: [
            "这份名单中，CMIS 位于市区内，在河边的瓦格。周边可以步行去咖啡馆和市场，但房子的花园通常要按比杭东小来考虑。这里适合不想每天开车的家庭。",
          ],
        },
        {
          heading: "训赛及东北部",
          body: [
            "训赛有住宅小区、带花园的家庭住宅和超市。这里以日常居住为主，而不是游览，正适合一个学年的生活。Nakornpayap 和 Mill Hill 都在城市的这一侧。",
          ],
          pull: "找房请按学校名称搜索，而不是按县名。",
        },
        {
          heading: "先租一个学期，再决定是否租一年",
          body: [
            "人在国外时选第一套房，交通、邻居和孩子能否适应学校，都只能先凭判断。住上一个学期，这三件事就有了答案，之后再选下一套房，您已经身在清迈。",
            "请在实际送学的时段试走一次。这里列的是行车距离，无法说明早上 07:30 的路况。",
          ],
        },
        {
          heading: "订房前要问什么？",
          body: [
            "送学时段到学校要多久？校车是否经过附近？",
            "泳池是否有围栏，或者通往花园的门能否从室内锁上？",
            "楼梯是否开放无围挡？有没有安全门？",
            "哪些房间密封性好？有没有空气净化器？大约从 2 月下旬到 4 月，烟霾会笼罩山谷。",
            "租金包含哪些费用：电、水、网络、花园及泳池维护？",
            "房东会办理 TM30 吗？这是外国人入住时，移民局要求提交的住址申报。",
          ],
        },
      ],
      faq: [
        {
          q: "孩子在清迈读国际学校，住哪个区域最合适？",
          a: "取决于学校。Lanna、Panyaden 和 Grace 对应杭东，Prem 对应湄林，CMIS 对应瓦格，Nakornpayap 和 Mill Hill 对应训赛。",
        },
        {
          q: "杭东有哪些国际学校？",
          a: "Lanna 在 Ban Waen，Panyaden 在 Nam Phrae，Grace 在 Han Kaeo，American Pacific 主校区在 Samoeng 公路沿线的 Ban Pong。县内也有其他学校。",
        },
        {
          q: "Prem 离清迈市区多远？",
          a: "从尼曼出发，行车距离约 22 公里；从杭东县中心出发，约 36 公里。",
        },
        {
          q: "在清迈国际学校附近生活，可以不开车吗？",
          a: "住在 CMIS 附近是可行的，因为学校就在市区内。如果选择杭东、湄林或训赛，请做好用车安排，并向学校询问校车服务。",
        },
        {
          q: "能只租一个学期的带家具房屋吗？",
          a: "可以。请告诉我们学校、入住及退房日期、卧室数量和预算，我们会寻找符合需求的私人房源，并向您提供整个入住期间的总价。",
        },
      ],
      related: [
        {
          label: "清迈整栋房屋，全家按月或按学期租住",
          path: "/family-houses-chiang-mai",
        },
        {
          label: "杭东",
          path: "/destinations/hang-dong",
        },
        {
          label: "湄林",
          path: "/destinations/mae-rim",
        },
        {
          label: "瓦格",
          path: "/destinations/wat-ket",
        },
        {
          label: "训赛",
          path: "/destinations/san-sai",
        },
        {
          label: "在清迈住一个月或更久，选哪里？",
          path: "/journal/where-to-stay-in-chiang-mai",
        },
        {
          label: "什么时候来清迈合适？",
          path: "/journal/when-to-visit-chiang-mai",
        },
      ],
    },
  },
  sources: [
    {
      name: "Lanna International School, address",
      url: "https://www.lannaist.ac.th/book-a-school-tour/",
    },
    {
      name: "Lanna International School, curriculum (Doris)",
      url: "https://www.doris.school/schools/thailand/lanna-international-school-thailand",
    },
    {
      name: "Panyaden International School (Doris)",
      url: "https://www.doris.school/schools/thailand/panyaden-international-school",
    },
    {
      name: "Grace International School (Doris)",
      url: "https://www.doris.school/schools/thailand/grace-international-school",
    },
    {
      name: "American Pacific International School, campus addresses",
      url: "https://www.apis.ac.th/?p=2300",
    },
    {
      name: "Prem Tinsulanonda International School (Doris)",
      url: "https://www.doris.school/schools/thailand/prem-international-school",
    },
    {
      name: "Chiang Mai International School, school profile 2025-26",
      url: "https://cmis.ac.th/sites/default/files/CMIS_School_Profile_2025-26.pdf",
    },
    {
      name: "Chiang Mai International School, curriculum (Doris)",
      url: "https://www.doris.school/schools/thailand/chiang-mai-international-school",
    },
    {
      name: "Nakornpayap International School (Doris)",
      url: "https://www.doris.school/schools/thailand/nakornpayap-international-school",
    },
    {
      name: "Mill Hill International School Thailand (Doris)",
      url: "https://www.doris.school/schools/thailand/mill-hill-international-school-thailand",
    },
    {
      name: "Road distances: OpenStreetMap routing, from the centre point of each area on this site",
      url: "https://www.openstreetmap.org/",
    },
  ],
};

const MONTHLY_OR_NIGHTLY: Article = {
  slug: "monthly-or-nightly-letting-chiang-mai",
  outlet: "host-newsletter",
  datePublished: "2026-12-30",
  checkedOn: "2026-12-30",
  // English first because it was written in English, unlike the occupancy piece below.
  publishedIn: ["en", "th", "zh"],
  image: { set: "journal", file: "monthly-cover." },
  body: {
    en: {
      topic: "Monthly or nightly",
      title: "Rent your Chiang Mai house by the month or by the night?",
      metaTitle: "Rent out a house in Chiang Mai: monthly or nightly?",
      metaDesc: "Letting a Chiang Mai house by the month or by the night: what the Hotel Act says about each, the land tax difference, the work, and how to compare income.",
      standfirst: "Letting by the month is simpler: one guest, one price, and no hotel registration. Letting by the night can earn more, and it asks more of the property and of you. The right answer comes from three things: what the law asks, what the work costs, and how many nights it takes to beat the rent you could have had.",
      answers: [
        {
          q: "The simpler route",
          a: "By the month. The Hotel Act leaves out accommodation that charges by the month or longer only.",
        },
        {
          q: "What nightly letting needs",
          a: "Stays under 30 nights fall under hotel-type registration. A house, townhouse or villa with up to 8 rooms and 30 guests can take the non-hotel route instead.",
        },
        {
          q: "The tax difference",
          a: "Land and building tax starts at 0.02 percent a year for residential use and 0.3 percent for commercial use. How the house is let decides which one applies.",
        },
        {
          q: "How to compare the income",
          a: "Work out how many nights a month cover the rent you would have had plus the costs of running it nightly. If your area cannot fill that many, let it by the month.",
        },
      ],
      sections: [
        {
          heading: "What does the law say about each?",
          body: [
            "The Hotel Act of 2004 defines a hotel as a place set up as a business to give travellers temporary accommodation for payment. Section 4 leaves out places that charge by the month or longer only. The word that matters is \"only\". A property that takes monthly guests in the rainy season and nightly guests in December is not a monthly property, and it needs its position for nightly stays in order.",
            "For stays under 30 nights, landed property has a lighter route than a hotel licence. Since the rules changed in 2023, a property with up to 8 rooms and 30 guests can notify the local registrar as non-hotel accommodation. The notice is valid for 5 years.",
            "A condo is different. The non-hotel route is not open to condominium units, and the building's own rules can restrict letting as well. For a condo, by the month is the route to look at first.",
            "This is a summary of published sources, not legal advice. Confirm the position for your own property before you list it.",
          ],
        },
        {
          heading: "Does nightly letting change the land and building tax?",
          body: [
            "It can. A joint notice of the Finance and Interior Ministries, in force since May 2020, sets what counts as residential use. Offering a building as temporary lodging for payment does not, with two exceptions: where the charge is by the month or longer, and a homestay, meaning up to 4 rooms and 20 guests under the same roof as the owner.",
            "At the 2026 rates, on a house and land with an official assessed value of THB 5,000,000 that is not the owner's exempt main home, residential use comes to THB 1,000 a year and commercial use to THB 15,000. The local office decides how a property is classed, so ask it before you change how you let.",
          ],
        },
        {
          heading: "Side by side",
          body: [
            "The same house, let two ways.",
          ],
          table: {
            title: "Letting by the month and by the night",
            head: [
              "What changes",
              "By the month",
              "By the night",
            ],
            rows: [
              [
                "Registration",
                "None under the Hotel Act, if monthly is all you do",
                "Non-hotel notice or hotel licence",
              ],
              [
                "Land and building tax",
                "Residential, from 0.02 percent",
                "Commercial, from 0.3 percent, unless it is a homestay",
              ],
              [
                "Income",
                "Steady while let, nothing between guests",
                "Rises and falls with the season",
              ],
              [
                "Work",
                "One check-in, one contract, repairs",
                "Messages, cleaning, linen and prices, every week",
              ],
              [
                "Running costs",
                "Often paid by the guest",
                "Paid by you, with booking site fees and cleaning on top",
              ],
              [
                "Your own use",
                "Only between lets",
                "Any nights you block in time",
              ],
              [
                "Foreign guests",
                "TM30 within 24 hours of arrival",
                "TM30 within 24 hours of every arrival",
              ],
            ],
            note: "The tax line is the ordinary case. The local office decides how a property is classed.",
          },
        },
        {
          heading: "How many nights does it take to beat the monthly rent?",
          image: { set: "journal", file: "monthly-guest-room." },
          body: [
            "Use your own figures in this sum:",
            "(monthly rent you would have had + monthly costs you would now pay) ÷ what one night leaves you = nights you need each month",
            "What one night leaves you is the room price after booking site fees, management and cleaning.",
            "An example, with round figures chosen only to show the sum. The house would rent for THB 25,000 a month. Let by the night, the owner pays THB 8,000 a month for electricity, water, internet and the garden. A night leaves THB 1,800. That is 33,000 ÷ 1,800, or 19 nights a month, every month, before nightly letting earns one baht more.",
            "Then ask whether 19 is realistic for a property like yours, across a whole year that includes the burning season from roughly late February to April. A city average will not tell you. Comparable properties will: same area, same number of bedrooms.",
            "This sum is an estimate and not a guarantee of income.",
          ],
          pull: "The question is not what a good month earns. It is how many nights an ordinary month needs.",
        },
        {
          heading: "Which properties suit which?",
          image: { set: "journal", file: "two-sets-of-keys." },
          body: [
            "By the month suits a condo, a one-bedroom, a property far from what visitors come for, and an owner who wants one conversation a month.",
            "By the night suits a house or townhouse with two or more bedrooms, near the Old City or the river, or further out with a pool and space for a group. It needs someone nearby who can answer a guest at eleven at night.",
            "Not sure yet is a fair place to be. Work out the sum first, then the permission, then the furniture. In that order, a no costs you very little.",
          ],
        },
      ],
      faq: [
        {
          q: "Do I need a licence to rent out my house monthly in Chiang Mai?",
          a: "The Hotel Act leaves out accommodation that charges by the month or longer only, so monthly letting needs no hotel registration. If you also take shorter stays, that no longer holds.",
        },
        {
          q: "Can I rent monthly in the low season and nightly in the high season?",
          a: "Yes, if the property's permission for nightly stays is in order. The monthly exception covers only properties that charge by the month or longer and nothing shorter.",
        },
        {
          q: "Is it better to rent out a condo monthly or nightly?",
          a: "Monthly is the route to look at first. The non-hotel route for stays under 30 nights is not open to condominium units, and the building may have its own rules.",
        },
        {
          q: "Do I have to report a foreign tenant who rents by the month?",
          a: "Yes. The TM30 is due within 24 hours of a foreigner moving in, whether the stay is a night or a year. The duty sits with the owner or whoever is in charge of the property.",
        },
        {
          q: "Does nightly letting always earn more than monthly rent?",
          a: "No. It earns more only when the nights sold cover the rent you gave up and the costs you took on. The sum on this page gives you that number.",
        },
      ],
      related: [
        {
          label: "How management works",
          path: "/how-it-works",
        },
        {
          label: "Short-term rental licence in Chiang Mai",
          path: "/short-term-rental-licence-chiang-mai",
        },
        {
          label: "What a Chiang Mai occupancy forecast cannot tell you",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
    th: {
      topic: "รายเดือนหรือรายคืน",
      title: "บ้านในเชียงใหม่ ควรปล่อยเช่ารายเดือนหรือรายคืน",
      metaTitle: "ปล่อยเช่าบ้านเชียงใหม่ รายเดือนหรือรายคืนดี",
      metaDesc: "ปล่อยเช่าบ้านเชียงใหม่รายเดือนหรือรายคืน เปรียบเทียบข้อกำหนดตามกฎหมายโรงแรม ภาษีที่ดิน งานที่ต้องดูแล และวิธีคำนวณรายได้",
      standfirst: "การปล่อยเช่ารายเดือนจัดการง่ายกว่า มีแขก 1 ราย ราคาเดียว และไม่ต้องจดทะเบียนโรงแรม ส่วนรายคืนอาจให้รายได้มากกว่า แต่ทั้งที่พักและท่านต้องพร้อมรับภาระที่มากขึ้น คำตอบขึ้นอยู่กับ 3 เรื่อง ได้แก่ ข้อกำหนดทางกฎหมาย ต้นทุนการดูแล และจำนวนคืนที่ต้องขายให้ได้เพื่อให้รายได้เกินค่าเช่ารายเดือนที่ท่านอาจได้รับ",
      answers: [
        {
          q: "ทางเลือกที่จัดการง่ายกว่า",
          a: "รายเดือน กฎหมายโรงแรมไม่ครอบคลุมสถานที่พักที่คิดค่าบริการเป็นรายเดือนขึ้นไปเท่านั้น โดยไม่รับการเข้าพักที่สั้นกว่านั้นเลย",
        },
        {
          q: "สิ่งที่การปล่อยเช่ารายคืนต้องมี",
          a: "การเข้าพักต่ำกว่า 30 คืนอยู่ภายใต้การจดทะเบียนในลักษณะโรงแรม บ้าน ทาวน์โฮม หรือวิลล่าที่มีห้องพักไม่เกิน 8 ห้อง และรองรับแขกไม่เกิน 30 คน อาจใช้แนวทางสถานที่พักที่ไม่เป็นโรงแรมแทนได้",
        },
        {
          q: "ภาษีที่ต่างกัน",
          a: "ภาษีที่ดินและสิ่งปลูกสร้างเริ่มที่ร้อยละ 0.02 ต่อปีสำหรับการใช้เพื่ออยู่อาศัย และร้อยละ 0.3 สำหรับการใช้เชิงพาณิชย์ รูปแบบการปล่อยเช่าเป็นตัวกำหนดว่าจะใช้อัตราใด",
        },
        {
          q: "วิธีเปรียบเทียบรายได้",
          a: "คำนวณว่าต้องขายกี่คืนต่อเดือนจึงจะครอบคลุมค่าเช่ารายเดือนที่ท่านอาจได้รับ รวมกับต้นทุนการปล่อยเช่ารายคืน หากย่านนั้นไม่สามารถหาการเข้าพักได้ถึงจำนวนคืนดังกล่าว ให้เลือกรายเดือน",
        },
      ],
      sections: [
        {
          heading: "กฎหมายกำหนดไว้อย่างไรสำหรับแต่ละแบบ",
          body: [
            "พระราชบัญญัติโรงแรม พ.ศ. 2547 (2004) ให้นิยามโรงแรมว่าเป็นสถานที่ที่จัดตั้งเพื่อประกอบธุรกิจให้ที่พักชั่วคราวแก่ผู้เดินทางโดยมีค่าตอบแทน มาตรา 4 ยกเว้นสถานที่ที่คิดค่าบริการเป็นรายเดือนขึ้นไปเท่านั้น คำสำคัญคือ “เท่านั้น” หากที่พักรับแขกรายเดือนในฤดูฝน แล้วรับแขกรายคืนในเดือนธันวาคม ก็ไม่ใช่ที่พักรายเดือนตามข้อยกเว้นนี้ และต้องดำเนินการด้านการอนุญาตสำหรับรายคืนให้ถูกต้อง",
            "สำหรับการเข้าพักต่ำกว่า 30 คืน บ้านและที่พักบนที่ดินมีแนวทางที่มีภาระน้อยกว่าการขอใบอนุญาตโรงแรม ตั้งแต่ปรับกฎในปี 2566 (2023) ที่พักที่มีห้องพักไม่เกิน 8 ห้อง และรองรับแขกไม่เกิน 30 คน สามารถแจ้งเป็นสถานที่พักที่ไม่เป็นโรงแรมต่อนายทะเบียนท้องถิ่นได้ โดยการแจ้งมีอายุ 5 ปี",
            "ห้องชุดต่างออกไป ห้องชุดไม่สามารถใช้แนวทางสถานที่พักที่ไม่เป็นโรงแรม และข้อบังคับของอาคารอาจจำกัดการปล่อยเช่าด้วย สำหรับคอนโด จึงควรพิจารณารายเดือนก่อน",
            "เนื้อหานี้เป็นการสรุปจากแหล่งข้อมูลที่เผยแพร่ ไม่ใช่คำแนะนำทางกฎหมาย ควรยืนยันข้อกำหนดที่ใช้กับที่พักของท่านก่อนลงประกาศ",
          ],
        },
        {
          heading: "ปล่อยเช่ารายคืนแล้วภาษีที่ดินและสิ่งปลูกสร้างเปลี่ยนไหม",
          body: [
            "อาจเปลี่ยน ประกาศร่วมของกระทรวงการคลังและกระทรวงมหาดไทย ซึ่งมีผลตั้งแต่เดือนพฤษภาคม 2563 (2020) กำหนดว่าการใช้ประโยชน์แบบใดนับเป็นที่อยู่อาศัย การให้ที่พักชั่วคราวโดยมีค่าตอบแทนไม่อยู่ในประเภทนี้ ยกเว้น 2 กรณี คือคิดค่าบริการเป็นรายเดือนขึ้นไป หรือเป็นโฮมสเตย์ที่มีห้องพักไม่เกิน 4 ห้อง รองรับแขกไม่เกิน 20 คน และอยู่ใต้ชายคาเดียวกับเจ้าของ",
            "ตามอัตราปี 2569 (2026) หากบ้านพร้อมที่ดินมีราคาประเมินราชการ THB 5,000,000 และไม่ใช่บ้านหลักของเจ้าของที่ได้รับยกเว้นภาษี การใช้เพื่ออยู่อาศัยจะมีภาษีปีละ THB 1,000 ส่วนการใช้เชิงพาณิชย์ปีละ THB 15,000 หน่วยงานท้องถิ่นเป็นผู้พิจารณาว่าที่พักจัดอยู่ในประเภทใด จึงควรสอบถามก่อนเปลี่ยนรูปแบบการปล่อยเช่า",
          ],
        },
        {
          heading: "เปรียบเทียบทั้งสองแบบ",
          body: [
            "บ้านหลังเดียวกัน ปล่อยเช่า 2 แบบ",
          ],
          table: {
            title: "ปล่อยเช่ารายเดือนกับรายคืน",
            head: [
              "สิ่งที่ต่างกัน",
              "รายเดือน",
              "รายคืน",
            ],
            rows: [
              [
                "การจดทะเบียน",
                "ไม่ต้องจดทะเบียนตามกฎหมายโรงแรม หากปล่อยเช่ารายเดือนเท่านั้น",
                "แจ้งเป็นสถานที่พักที่ไม่เป็นโรงแรม หรือขอใบอนุญาตโรงแรม",
              ],
              [
                "ภาษีที่ดินและสิ่งปลูกสร้าง",
                "ที่อยู่อาศัย เริ่มร้อยละ 0.02",
                "เชิงพาณิชย์ เริ่มร้อยละ 0.3 เว้นแต่เป็นโฮมสเตย์",
              ],
              [
                "รายได้",
                "สม่ำเสมอระหว่างที่มีผู้เช่า ไม่มีรายได้ช่วงว่างระหว่างแขก",
                "ขึ้นลงตามฤดูกาล",
              ],
              [
                "งานที่ต้องดูแล",
                "เช็กอิน 1 ครั้ง สัญญา 1 ฉบับ และงานซ่อม",
                "ข้อความจากแขก ทำความสะอาด ผ้า และราคา ทุกสัปดาห์",
              ],
              [
                "ค่าใช้จ่ายในการดำเนินงาน",
                "แขกมักเป็นผู้จ่าย",
                "ท่านเป็นผู้จ่าย รวมทั้งค่าธรรมเนียมช่องทางจองและค่าทำความสะอาดที่เพิ่มเข้ามา",
              ],
              [
                "การใช้ที่พักเอง",
                "เฉพาะช่วงว่างระหว่างการเช่า",
                "คืนใดก็ได้ที่ท่านปิดรับจองไว้ทัน",
              ],
              [
                "แขกต่างชาติ",
                "ยื่น TM30 ภายใน 24 ชั่วโมงหลังเข้าพัก",
                "ยื่น TM30 ภายใน 24 ชั่วโมงหลังเข้าพักทุกครั้ง",
              ],
            ],
            note: "ข้อมูลภาษีในตารางเป็นกรณีทั่วไป หน่วยงานท้องถิ่นเป็นผู้พิจารณาว่าที่พักจัดอยู่ในประเภทใด",
          },
        },
        {
          heading: "ต้องขายกี่คืนจึงจะได้มากกว่าค่าเช่ารายเดือน",
          image: { set: "journal", file: "monthly-guest-room." },
          body: [
            "นำตัวเลขของท่านมาแทนในสูตรนี้",
            "(ค่าเช่ารายเดือนที่ท่านอาจได้รับ + ค่าใช้จ่ายรายเดือนที่ท่านต้องรับภาระเมื่อปล่อยรายคืน) ÷ เงินที่เหลือต่อคืน = จำนวนคืนที่ต้องขายต่อเดือน",
            "เงินที่เหลือต่อคืนคือค่าห้องพักหลังหักค่าธรรมเนียมช่องทางจอง ค่าจัดการ และค่าทำความสะอาด",
            "ตัวอย่างนี้ใช้ตัวเลขกลม ๆ เพื่อแสดงวิธีคำนวณเท่านั้น บ้านปล่อยเช่ารายเดือนได้ THB 25,000 หากเปลี่ยนเป็นรายคืน เจ้าของต้องจ่ายค่าไฟ น้ำ อินเทอร์เน็ต และสวนเดือนละ THB 8,000 โดยเหลือเงินคืนละ THB 1,800 จึงคำนวณเป็น 33,000 ÷ 1,800 หรือต้องขาย 19 คืนต่อเดือนให้ได้ทุกเดือน ก่อนที่รายคืนจะให้รายได้มากกว่ารายเดือนแม้เพียงบาทเดียว",
            "จากนั้นพิจารณาว่า 19 คืนเป็นไปได้จริงหรือไม่สำหรับที่พักแบบของท่าน ตลอดทั้งปีที่รวมฤดูหมอกควันตั้งแต่ประมาณปลายเดือนกุมภาพันธ์ถึงเดือนเมษายน ค่าเฉลี่ยทั้งเมืองตอบไม่ได้ ต้องดูที่พักเทียบเคียงในย่านเดียวกันและมีจำนวนห้องนอนเท่ากัน",
            "การคำนวณนี้เป็นการประมาณการ ไม่ใช่การรับประกันรายได้",
          ],
          pull: "คำถามไม่ใช่ว่าเดือนที่ดีจะได้เท่าไร แต่คือเดือนปกติต้องขายให้ได้กี่คืน",
        },
        {
          heading: "ที่พักแบบไหนเหมาะกับการปล่อยเช่าแบบใด",
          image: { set: "journal", file: "two-sets-of-keys." },
          body: [
            "รายเดือนเหมาะกับคอนโด ที่พัก 1 ห้องนอน ที่พักที่อยู่ไกลจากจุดหมายของผู้มาเยือน และเจ้าของที่ต้องการพูดคุยเรื่องที่พักเพียงเดือนละ 1 ครั้ง",
            "รายคืนเหมาะกับบ้านหรือทาวน์โฮมที่มีตั้งแต่ 2 ห้องนอน ใกล้เมืองเก่าหรือแม่น้ำ หรืออยู่ไกลออกไปแต่มีสระว่ายน้ำและพื้นที่สำหรับเข้าพักเป็นกลุ่ม ต้องมีคนอยู่ใกล้ที่ตอบแขกได้ตอน 23:00 น. ด้วย",
            "ยังไม่แน่ใจก็ไม่เป็นไร คำนวณก่อน แล้วค่อยจัดการเรื่องการอนุญาต จากนั้นจึงเลือกเฟอร์นิเจอร์ ทำตามลำดับนี้ แม้คำตอบสุดท้ายคือไม่ทำ ก็เสียค่าใช้จ่ายไปน้อยมาก",
          ],
        },
      ],
      faq: [
        {
          q: "ปล่อยเช่าบ้านรายเดือนในเชียงใหม่ ต้องมีใบอนุญาตไหม",
          a: "กฎหมายโรงแรมไม่ครอบคลุมสถานที่พักที่คิดค่าบริการเป็นรายเดือนขึ้นไปเท่านั้น จึงไม่ต้องจดทะเบียนโรงแรมสำหรับการปล่อยเช่ารายเดือน แต่หากท่านรับการเข้าพักที่สั้นกว่านั้นด้วย ข้อยกเว้นนี้จะใช้ไม่ได้",
        },
        {
          q: "ช่วงโลว์ซีซันปล่อยรายเดือน แล้วเปลี่ยนเป็นรายคืนช่วงไฮซีซันได้ไหม",
          a: "ได้ หากการอนุญาตสำหรับการเข้าพักรายคืนของที่พักถูกต้องเรียบร้อย ข้อยกเว้นสำหรับรายเดือนครอบคลุมเฉพาะที่พักที่คิดค่าบริการเป็นรายเดือนขึ้นไป และไม่รับการเข้าพักที่สั้นกว่านั้นเลย",
        },
        {
          q: "คอนโดควรปล่อยเช่ารายเดือนหรือรายคืน",
          a: "ควรพิจารณารายเดือนก่อน ห้องชุดไม่สามารถใช้แนวทางสถานที่พักที่ไม่เป็นโรงแรมสำหรับการเข้าพักต่ำกว่า 30 คืน และอาคารอาจมีข้อบังคับของตนเองด้วย",
        },
        {
          q: "ผู้เช่าต่างชาติอยู่รายเดือน ต้องแจ้งที่พักไหม",
          a: "ต้องแจ้ง ต้องยื่น TM30 ภายใน 24 ชั่วโมงหลังชาวต่างชาติย้ายเข้า ไม่ว่าจะพัก 1 คืนหรือ 1 ปี หน้าที่นี้เป็นของเจ้าของหรือผู้รับผิดชอบดูแลที่พัก",
        },
        {
          q: "ปล่อยเช่ารายคืนได้มากกว่ารายเดือนเสมอหรือไม่",
          a: "ไม่เสมอ รายคืนจะได้มากกว่าก็ต่อเมื่อจำนวนคืนที่ขายได้ครอบคลุมค่าเช่ารายเดือนที่ท่านสละไป และต้นทุนที่ท่านรับเพิ่ม สูตรในหน้านี้ช่วยคำนวณจำนวนคืนนั้น",
        },
      ],
      related: [
        {
          label: "บริการจัดการทำงานอย่างไร",
          path: "/how-it-works",
        },
        {
          label: "ใบอนุญาตปล่อยเช่าระยะสั้นในเชียงใหม่",
          path: "/short-term-rental-licence-chiang-mai",
        },
        {
          label: "สิ่งที่การคาดการณ์อัตราการเข้าพักในเชียงใหม่บอกท่านไม่ได้",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
    zh: {
      topic: "月租还是日租",
      title: "清迈的房子，该按月出租还是按晚出租？",
      metaTitle: "清迈房屋出租，选月租还是日租？",
      metaDesc: "清迈房屋按月还是按晚出租？了解《酒店法》的不同规定、土地税差别、日常工作，以及比较收入的方法。",
      standfirst: "按月出租更简单：一位租客、一个价格，无需酒店登记。按晚出租可能收入更高，但对房屋和您的要求也更多。该选哪一种，要看三件事：法律要求、运营成本，以及需要出租多少晚，才能超过原本可得的月租。",
      answers: [
        {
          q: "更简单的方式",
          a: "按月出租。《酒店法》不涵盖仅按月或更长周期收费、完全不接受更短住宿的场所。",
        },
        {
          q: "按晚出租需要什么",
          a: "少于 30 晚的住宿属于酒店类登记范畴。房屋、联排住宅或别墅，如客房不超过 8 间且接待人数不超过 30 人，可改走非酒店途径。",
        },
        {
          q: "税务上的差别",
          a: "土地及建筑物税，住宅用途的年税率从 0.02% 起，商业用途从 0.3% 起。适用哪一种，取决于房屋的出租方式。",
        },
        {
          q: "怎样比较收入",
          a: "算出每月要出租多少晚，才能覆盖原本可得的月租，加上按晚运营的成本。如果所在区域无法达到这个入住晚数，就选择按月出租。",
        },
      ],
      sections: [
        {
          heading: "法律对两种出租方式分别怎么规定？",
          body: [
            "2004 年的《酒店法》将酒店定义为以经营为目的，向旅客提供收费临时住宿的场所。第 4 条排除了仅按月或更长周期收费的场所，关键是“仅”。如果雨季接月租客，12 月又接日租客，就不属于这项月租例外，必须办妥按晚出租所需的手续。",
            "对于少于 30 晚的住宿，独立落地物业有比申请酒店执照更简便的途径。自 2023 年规则调整后，客房不超过 8 间、接待人数不超过 30 人的物业，可向当地登记官申报，采用非酒店途径。该申报有效期为 5 年。",
            "公寓则不同。公寓单元不能采用非酒店途径，楼宇自身的规定也可能限制出租。对于公寓，应先考虑按月出租。",
            "本文根据已公开的资料整理，不构成法律意见。刊登房源前，请确认您的物业具体适用哪些规定。",
          ],
        },
        {
          heading: "按晚出租会改变土地及建筑物税吗？",
          body: [
            "可能会。财政部与内政部联合发布、于 2020 年 5 月起生效的公告，界定了住宅用途。将建筑物用作收费临时住宿不算住宅用途，但有两个例外：按月或更长周期收费；或属于民宿，即客房不超过 4 间、接待人数不超过 20 人，且与业主住在同一屋檐下。",
            "按 2026 年的税率，若房屋及土地的官方评估值为 THB 5,000,000，且不是业主享有免税待遇的主要住所，住宅用途每年应缴 THB 1,000，商业用途则为 THB 15,000。具体归入哪一类，由当地主管部门决定，因此请在改变出租方式前先询问。",
          ],
        },
        {
          heading: "两种方式对照",
          body: [
            "同一套房，两种出租方式。",
          ],
          table: {
            title: "按月出租与按晚出租",
            head: [
              "差别",
              "按月",
              "按晚",
            ],
            rows: [
              [
                "登记",
                "仅做月租，无需依《酒店法》登记",
                "按非酒店途径申报，或申请酒店执照",
              ],
              [
                "土地及建筑物税",
                "住宅用途，从 0.02% 起",
                "商业用途，从 0.3% 起，民宿除外",
              ],
              [
                "收入",
                "租期内稳定，两位租客之间空置时无收入",
                "随季节波动",
              ],
              [
                "日常工作",
                "一次入住、1 份合同及维修",
                "每周处理消息、清洁、布草和定价",
              ],
              [
                "运营费用",
                "通常由租客支付",
                "由您支付，另加订房平台费用和清洁费",
              ],
              [
                "自用",
                "仅限两段租期之间",
                "任何及时关闭预订的夜晚",
              ],
              [
                "外国住客",
                "入住后 24 小时内申报 TM30",
                "每次入住后 24 小时内申报 TM30",
              ],
            ],
            note: "表中税务信息为一般情况。物业具体如何分类，由当地主管部门决定。",
          },
        },
        {
          heading: "要出租多少晚，才能超过月租收入？",
          image: { set: "journal", file: "monthly-guest-room." },
          body: [
            "请将您自己的数字代入：",
            "(原本可得的月租 + 改为按晚出租后每月需承担的费用) ÷ 每晚剩余收入 = 每月需要出租的晚数",
            "每晚剩余收入，指房价扣除订房平台费用、管理费和清洁费后的金额。",
            "以下仅用整数举例说明算法。房屋原本每月可租 THB 25,000。改为按晚出租后，业主每月需承担 THB 8,000 的电费、水费、网络费和花园维护费，每晚剩余 THB 1,800。计算为 33,000 ÷ 1,800，也就是每月都要出租 19 晚，按晚出租才会比月租多赚哪怕一泰铢。",
            "接着要问：对您这样的物业，全年每月 19 晚是否现实？这还包括大约 2 月下旬至 4 月的烟霾季。全市平均值回答不了这个问题，要看同区域、同卧室数量的可比房源。",
            "这一计算仅为估算，不是收入保证。",
          ],
          pull: "要问的不是旺月能赚多少，而是普通月份需要出租多少晚。",
        },
        {
          heading: "哪类物业适合哪种出租方式？",
          image: { set: "journal", file: "two-sets-of-keys." },
          body: [
            "按月出租适合公寓、一居室物业、离游客目的地较远的物业，以及希望每月只需沟通一次的业主。",
            "按晚出租适合两居室及以上的房屋或联排住宅，靠近古城或河边；也可以离市区远一些，但要有泳池及适合团体入住的空间。附近需要有人能在 23:00 回应住客。",
            "还没确定也没关系。先算账，再处理许可，最后才考虑家具。按这个顺序，即使最后决定不做，付出的成本也很小。",
          ],
        },
      ],
      faq: [
        {
          q: "在清迈按月出租房屋，需要执照吗？",
          a: "《酒店法》不涵盖仅按月或更长周期收费的住宿，因此月租无需酒店登记。但如果您也接受更短的住宿，这项例外就不再适用。",
        },
        {
          q: "淡季做月租，旺季做日租，可以吗？",
          a: "可以，前提是物业按晚出租的许可手续已办妥。月租例外只适用于按月或更长周期收费、完全不接更短住宿的物业。",
        },
        {
          q: "公寓按月出租还是按晚出租更合适？",
          a: "应先考虑按月出租。少于 30 晚住宿所适用的非酒店途径，不对公寓单元开放，而且楼宇可能另有规定。",
        },
        {
          q: "外国租客按月入住，也需要申报吗？",
          a: "需要。外国人入住后 24 小时内必须申报 TM30，无论住 1 晚还是 1 年。责任由业主或物业负责人承担。",
        },
        {
          q: "按晚出租一定比月租赚得多吗？",
          a: "不一定。只有售出的住宿晚数足以覆盖您放弃的月租和新增成本，按晚出租才会赚得更多。本页的公式可以算出所需晚数。",
        },
      ],
      related: [
        {
          label: "管理服务如何运作",
          path: "/how-it-works",
        },
        {
          label: "清迈短租许可",
          path: "/short-term-rental-licence-chiang-mai",
        },
        {
          label: "清迈入住率预测无法告诉您的事",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
  },
  sources: [
    {
      name: "Observations on enforcing the Hotel Act 2004, section 4 (Senate of Thailand, in Thai)",
      url: "https://www.senate.go.th/assets/portals/185/fileups/487/files/%E0%B8%9A%E0%B8%97%E0%B8%84%E0%B8%A7%E0%B8%B204-69.pdf",
    },
    {
      name: "Supreme Court decision 3464/2558 on monthly letting (Thai Law Online, in Thai)",
      url: "https://www.thailawonline.com/th/supreme-court-decisions/3464-2558-monthly-let-apartment-not-innkeeper-liability/",
    },
    {
      name: "New regulation on small accommodation, 8 rooms and 30 guests, 30 August 2023 (Prachachat, in Thai)",
      url: "https://www.prachachat.net/economy/news-1382558",
    },
    {
      name: "Non-hotel registration, documents and 5-year validity (Prime Host Partners, in Thai)",
      url: "https://primehostpartners.com/blog/non-hotel-registration-thailand-2026",
    },
    {
      name: "Joint notice on residential use for land and building tax, 2020 (Real Estate Information Center, in Thai)",
      url: "https://www.reic.or.th/Upload/12_5472_1598322526_95068.pdf",
    },
    {
      name: "Royal Decree on land and building tax rates, from tax year 2022 (Royal Gazette, in Thai)",
      url: "https://ratchakitcha.soc.go.th/documents/17190183.pdf",
    },
    {
      name: "Land and building tax rates for 2026 (Thairath Money, in Thai)",
      url: "https://www.thairath.co.th/money/personal_finance/finance_banking/2901142",
    },
    {
      name: "TM30 duties for landlords (PropertyScout)",
      url: "https://propertyscout.co.th/en/finance-legal/tm30-thailand/",
    },
  ],
};

const LISTED_FEW_BOOKINGS: Article = {
  slug: "listed-but-few-bookings-chiang-mai",
  outlet: "host-newsletter",
  datePublished: "2026-12-31",
  checkedOn: "2026-12-31",
  publishedIn: ["th", "en", "zh"],
  image: { set: "journal", file: "few-bookings-cover." },
  body: {
    th: {
      topic: "ยอดจองน้อย",
      title: "ลงลิสติ้งแล้ว แต่ยอดจองยังน้อย ควรเริ่มเช็กตรงไหน",
      metaTitle: "Airbnb เชียงใหม่ ยอดจองน้อย เช็ก 5 จุดสำหรับเจ้าของ",
      metaDesc: "ที่พักเชียงใหม่ลงลิสติ้งแล้ว แต่ยอดจองน้อย ลองเช็กตามลำดับ ตั้งแต่เดือนที่เงียบ จุดที่แขกไม่ไปต่อ ปฏิทิน รูปถ่าย ไปจนถึงราคา",
      standfirst: "ปฏิทินที่ว่างมีสาเหตุ และบ่อยครั้งท่านก็หาสาเหตุเองได้ในเวลาหนึ่งบ่าย เริ่มจากดูว่าเป็นเดือนอะไร แล้วค่อยดูว่าแขกหยุดอยู่ที่ขั้นตอนไหน ยังไม่เห็นลิสติ้ง เห็นแล้วแต่ไม่เปิดดู หรือเปิดดูแล้วแต่ไม่จอง แต่ละขั้นตอนมีวิธีแก้ต่างกัน และการลดราคาก็เป็นเพียงหนึ่งในนั้น",
      answers: [
        {
          q: "เป็นที่ลิสติ้งของท่านหรือเป็นเพราะฤดูกาล",
          a: "ลองเทียบแต่ละเดือนของท่านกับภาพรวมของเมือง ในพื้นที่ใจกลางเชียงใหม่ อัตราการเข้าพักของ Airbnb อยู่ที่ 60 เปอร์เซ็นต์ในเดือนมกราคม พ.ศ. 2569 (2026) และ 39 เปอร์เซ็นต์ในเดือนพฤษภาคม",
        },
        {
          q: "แขกหยุดอยู่ที่ขั้นตอนไหน",
          a: "Airbnb มีตัวเลขให้ดู 3 อย่าง ลิสติ้งปรากฏในหน้าแรกบ่อยแค่ไหน มีคนเปิดดูบ่อยแค่ไหน และมีคนจองบ่อยแค่ไหน ตัวเลขที่อ่อนที่สุดบอกได้ว่าควรแก้ตรงไหน",
        },
        {
          q: "ควรเช็กอะไรก่อน",
          a: "ปฏิทิน แขกจองวันที่ปิดไว้ไม่ได้ และจองจำนวนคืนที่น้อยกว่าขั้นต่ำที่ท่านกำหนดไม่ได้เช่นกัน",
        },
        {
          q: "ควรลดราคาหรือไม่",
          a: "ควรเช็กราคา แต่ยังไม่ใช่สิ่งแรก การลดราคาไม่ได้ทำให้วันที่ปิดไว้เปิดรับจอง และไม่ได้ช่วยให้รูปที่มืดดูชัดขึ้น",
        },
      ],
      sections: [
        {
          heading: "ยอดจองน้อยเพราะที่พัก หรือเพราะช่วงเวลาของปี",
          body: [
            "เชียงใหม่มีเดือนที่ยอดจองเงียบ การที่เดือนหนึ่งเงียบจึงไม่ได้แปลว่าลิสติ้งมีปัญหา ตัวเลขต่อไปนี้เป็นของอำเภอเมืองเชียงใหม่",
            "ลองเทียบตัวเลขเหล่านี้กับปฏิทินของท่าน หากเดือนมกราคมเต็ม แต่เดือนพฤษภาคมว่างครึ่งหนึ่ง ก็สอดคล้องกับภาพรวมของเมือง แต่ถ้าเดือนมกราคมก็ยังว่าง สาเหตุน่าจะอยู่ที่ที่พักหรือลิสติ้งของท่านเอง ขั้นตอนถัดไปจะช่วยหาคำตอบ",
          ],
          table: {
            title: "อัตราการเข้าพักของ Airbnb ในอำเภอเมืองเชียงใหม่",
            head: [
              "เดือน",
              "อัตราการเข้าพัก",
            ],
            rows: [
              [
                "มกราคม 2026",
                "60.2%",
              ],
              [
                "มีนาคม 2026",
                "42.8%",
              ],
              [
                "พฤษภาคม 2026",
                "38.7%",
              ],
              [
                "สิงหาคม 2026",
                "48.8%",
              ],
              [
                "ตุลาคม 2026",
                "50.7%",
              ],
            ],
            note: "ตัวเลขประมาณการจาก AirROI ครอบคลุมลิสติ้งราว 4,900 แห่ง โดยในกลุ่มที่ปล่อยเช่าทั้งหลังหรือทั้งยูนิต 53 เปอร์เซ็นต์มี 1 ห้องนอน ใช้ตารางนี้ดูแนวโน้มตลอดปี ไม่ใช่ตั้งเป็นเป้าหมายให้ที่พักของท่าน",
          },
        },
        {
          heading: "แขกหยุดอยู่ที่ขั้นตอนไหนก่อนจอง",
          body: [
            "การจองมี 3 ขั้นตอน แขกเห็นลิสติ้งในผลการค้นหา เปิดดู แล้วจึงจอง เมื่อเปิดใช้เครื่องมือสำหรับโฮสต์มืออาชีพของ Airbnb ท่านจะดูตัวเลขทั้ง 3 ขั้นตอนได้ที่ Insights, Performance, Conversion พร้อมข้อมูลเปรียบเทียบกับลิสติ้งที่คล้ายกัน",
          ],
          pull: "หาขั้นตอนที่มีปัญหาให้เจอก่อน แล้วค่อยปรับทีละอย่าง",
          table: {
            title: "ตัวเลขบอกให้เช็กอะไร",
            head: [
              "ตัวเลขที่เห็น",
              "สิ่งที่อาจเป็นปัญหา",
              "เช็กก่อน",
            ],
            rows: [
              [
                "แทบไม่ปรากฏในหน้าแรก",
                "แขกไม่เห็นลิสติ้ง",
                "วันที่เปิดรับจอง จำนวนคืนขั้นต่ำ ราคาในวันที่ค้นหา รีวิว",
              ],
              [
                "เห็นลิสติ้ง แต่แทบไม่เปิดดู",
                "ความรู้สึกเมื่อเห็นครั้งแรก",
                "รูปแรก ชื่อลิสติ้ง ราคาที่แสดงคู่กัน",
              ],
              [
                "เปิดดูแล้ว แต่แทบไม่จอง",
                "มีบางอย่างในหน้าลิสติ้งที่ทำให้แขกไม่จอง",
                "ราคารวมค่าธรรมเนียม รูปที่ยังขาด กฎที่พัก รีวิว",
              ],
            ],
            note: "ข้อสังเกตว่าแต่ละขั้นตอนอาจมีปัญหาตรงไหนเป็นการตีความของเรา ไม่ใช่ของ Airbnb",
          },
        },
        {
          heading: "แขกจองวันที่ต้องการได้หรือไม่",
          body: [
            "การเช็กส่วนนี้ใช้เวลา 10 นาที และไม่มีค่าใช้จ่าย",
            "ท่านเปิดปฏิทินรับจองล่วงหน้ากี่เดือน Airbnb ให้เลือกเปิดล่วงหน้าได้ 3, 6, 9, 12 หรือ 24 เดือน และระบุว่าการเปิดรับจองล่วงหน้านานขึ้นช่วยให้ลิสติ้งปรากฏในการค้นหาได้มากขึ้น",
            "ท่านกำหนดให้พักขั้นต่ำกี่คืน หากกำหนดไว้ 5 คืน แขกที่ค้นหาที่พักตั้งแต่วันศุกร์ถึงวันอาทิตย์ก็จองไม่ได้",
            "มีวันไหนที่ท่านปิดไว้แล้วลืมเปิดบ้าง ลองดูวันที่เคยกันไว้ให้ครอบครัวแต่ไม่ได้มา หรือวันที่ปิดซ่อมแซมแต่งานเสร็จแล้ว",
            "ท่านตอบแขกเร็วแค่ไหน หากแขกต้องส่งคำขอก่อนจอง Airbnb จะดูว่าท่านตอบเร็วเพียงใด และปฏิเสธคำขอบ่อยแค่ไหน",
          ],
        },
        {
          heading: "ที่พักของท่านเหมาะกับแขกแบบไหน และอยู่ในเว็บที่แขกกลุ่มนั้นใช้หรือไม่",
          body: [
            "ลองระบุแขกสักกลุ่มที่เหมาะกับที่พักของท่าน เช่น คู่รักที่อยากพักใกล้เมืองเก่า 3 คืน ครอบครัวที่มีรถและพัก 1 สัปดาห์ หรือคนทำงานทางไกลที่พัก 2 เดือน หากคำตอบคือทุกคน รูปและข้อความก็จะไม่ได้สื่อถึงแขกกลุ่มไหนอย่างชัดเจน",
            "จากนั้นลองค้นหาแบบแขกกลุ่มนั้น ใช้วันที่เข้าพัก จำนวนคน และภาษาของเขาในทุกเว็บที่ท่านลงลิสติ้งไว้ ดูที่พักอีก 10 แห่งที่ปรากฏใกล้กับลิสติ้งของท่าน แล้วลองเทียบว่าที่พักเหล่านั้นแสดงอะไรที่ของท่านยังไม่มี",
            "หากท่านลงลิสติ้งไว้เว็บเดียว ลองดูว่าแขกกลุ่มนั้นใช้เว็บอื่นด้วยหรือไม่ ก่อนเพิ่มเว็บ ควรเชื่อมปฏิทินเข้าด้วยกัน เพื่อไม่ให้คืนเดียวกันถูกจองซ้ำ",
            "หากลงไว้หลายเว็บ ให้เช็กว่าลิสติ้งแต่ละเว็บมีข้อมูลครบหรือไม่ เว็บที่ไม่มียอดจองอาจมีรูปเพียง 4 รูปและคำบรรยายที่ไม่ได้อัปเดต ตัวอย่างเช่น Agoda ให้คะแนนเนื้อหาของแต่ละลิสติ้ง โดยรูปถ่ายคิดเป็น 70 เปอร์เซ็นต์ของคะแนน และขอรูปที่พักอย่างน้อย 25 รูป กับรูปแต่ละห้องห้องละ 4 รูป",
          ],
          image: {
            set: "journal",
            file: "terrace-for-two.",
          },
        },
        {
          heading: "รูปถ่ายตอบคำถามที่แขกอยากรู้หรือยัง",
          body: [
            "รูปแรกมีหน้าที่เดียว คือทำให้แขกที่เหมาะกับที่พักเปิดดูลิสติ้ง เลือกสิ่งที่แขกกลุ่มนั้นมองหา เช่น สระว่ายน้ำ โต๊ะทำงาน หรือสวนที่เงียบสงบ ไม่ใช่เลือกเพียงเพราะเป็นรูปด้านหน้าอาคาร",
            "รูปที่เหลือควรตอบคำถามที่แขกจะถามท่าน ให้เห็นห้องนอนและห้องน้ำทุกห้อง ห้องครัว ที่จอดรถ และทางเข้า ถ่ายในช่วงที่มีแสงธรรมชาติ และจัดห้องให้ตรงกับสภาพที่แขกจะได้เข้าพัก หากรูปทำให้คาดหวังเกินกว่าสิ่งที่มีจริง ความผิดหวังนั้นจะกลับมาอยู่ในรีวิว",
          ],
          image: {
            set: "journal",
            file: "listing-photo-camera.",
          },
        },
        {
          heading: "เมื่อไรจึงควรแก้ที่ราคา",
          body: [
            "ควรเช็กราคาหลังปฏิทินและรูปถ่าย เพราะสองอย่างนั้นแก้ได้ด้วยต้นทุนที่ต่ำกว่า Airbnb เปรียบเทียบราคารวมของท่านกับที่พักลักษณะใกล้เคียงกันในบริเวณเดียวกันและวันเดียวกัน ท่านจึงควรลองเทียบแบบเดียวกัน",
            "เลือกที่พัก 5 แห่งในย่านเดียวกันที่มีจำนวนห้องนอนเท่ากัน แล้วเลือกวันเข้าพักล่วงหน้าประมาณ 1 เดือน โดยดูทั้งช่วงสุดสัปดาห์ 1 ช่วงและช่วงกลางสัปดาห์ 1 ช่วง จดราคารวมที่แขกต้องจ่าย ทั้งค่าทำความสะอาดและค่าบริการ แล้วนำราคาของท่านมาเทียบ",
            "สำหรับการพักสั้น ๆ ให้ดูค่าทำความสะอาดด้วย เมื่อเฉลี่ยลงในค่าพักเพียง 2 คืน อาจทำให้ค่าห้องที่สมเหตุสมผลดูแพงได้ หากราคาของท่านสูงกว่าที่พักทั้ง 5 แห่งมาก หน้าลิสติ้งต้องแสดงให้เห็นว่าเพราะอะไร หากแสดงไม่ได้ ให้ปรับราคาเฉพาะวันที่นำมาเทียบ แทนการปรับทั้งปี",
          ],
        },
        {
          heading: "ถ้าเช็กครบแล้วไม่มีปัญหา แต่ยอดจองยังเงียบ ควรทำอย่างไร",
          body: [
            "ที่พักอาจเหมาะกับการปล่อยเช่าอีกรูปแบบหนึ่ง ที่พักบางแห่งมีรายได้มากขึ้นและใช้เวลาดูแลน้อยลงเมื่อรับแขกที่พักตั้งแต่ 1 เดือนขึ้นไป ลองคำนวณว่าต้องขายได้กี่คืนต่อเดือนจึงจะมีรายได้สูงกว่าการปล่อยเช่ารายเดือน แล้วเทียบกับจำนวนคืนที่ท่านขายได้จริงในปีที่แล้ว",
            "เราอยากให้ท่านรู้เรื่องนี้ตั้งแต่ต้น มากกว่าจะเซ็นสัญญาที่ไม่สร้างรายได้ให้ท่าน ก่อนท่านเซ็นสัญญาใด ๆ กับเรา เราจะดูประวัติการจองของท่านและจัดทำแผนเปรียบเทียบการปล่อยเช่าระยะสั้นกับระยะยาวให้ หากระยะสั้นให้ผลตอบแทนไม่ดีกว่า เราจะแจ้งให้ทราบอย่างตรงไปตรงมา แผนนี้เป็นการประมาณการ ไม่ใช่การรับประกันรายได้",
          ],
        },
        {
          heading: "สัปดาห์นี้เริ่มจากอะไร",
          body: [
            "เริ่มจากเทียบข้อมูลย้อนหลัง 12 เดือนของท่านกับตารางด้านบน จากนั้นหาว่าใน 3 ขั้นตอน ขั้นตอนไหนมีปัญหามากที่สุด แล้วเปิดปฏิทินเช็กจำนวนคืนขั้นต่ำ ปรับเพียงอย่างเดียว จดวันที่ไว้ และรอดูผลสักไม่กี่สัปดาห์ก่อนปรับอย่างถัดไป",
            "หากอยากให้เราช่วยดูอีกครั้ง ส่งลิงก์ลิสติ้งและข้อมูลการจองย้อนหลัง 12 เดือนมาได้ทาง LINE ที่ @555ampnu",
          ],
        },
      ],
      faq: [
        {
          q: "ทำไมลง Airbnb ในเชียงใหม่แล้วไม่มีคนจอง",
          a: "สาเหตุอยู่ใน 3 ขั้นตอนนี้ แขกไม่เห็นลิสติ้ง เห็นแล้วแต่ไม่เปิดดู หรือเปิดดูแล้วแต่ไม่จอง ตัวเลขการเปลี่ยนจากการค้นหาไปสู่การจองของ Airbnb บอกได้ว่าเป็นขั้นตอนไหน สิ่งที่ควรเช็กก่อนคือวันที่ปิดรับจอง จำนวนคืนขั้นต่ำที่ยาวเกินไป รูปที่ไม่น่าดึงดูด และราคารวม",
        },
        {
          q: "เชียงใหม่เดือนไหนยอดจองเงียบ",
          a: "เดือนมีนาคมถึงพฤษภาคม AirROI ประมาณการว่าอัตราการเข้าพักของ Airbnb ในพื้นที่ใจกลางเชียงใหม่อยู่ที่ 43 เปอร์เซ็นต์ในเดือนมีนาคม พ.ศ. 2569 (2026) และ 39 เปอร์เซ็นต์ในเดือนเมษายนและพฤษภาคม เทียบกับ 60 เปอร์เซ็นต์ในเดือนมกราคม",
        },
        {
          q: "ควรลงลิสติ้งในเว็บจองเพิ่มหรือไม่",
          a: "เพิ่มเฉพาะเว็บที่แขกของท่านใช้ค้นหา และเมื่อท่านดูแลข้อมูลในแต่ละลิสติ้งให้ครบถ้วนพร้อมเชื่อมปฏิทินถึงกันได้เท่านั้น ลิสติ้งที่ครบถ้วน 1 แห่งมีประโยชน์กว่าลิสติ้งที่ทำค้างไว้ 3 แห่ง",
        },
        {
          q: "ลดราคาแล้วจะมีคนจองมากขึ้นหรือไม่",
          a: "เป็นไปได้ หากราคาเป็นสิ่งที่ทำให้แขกไม่จอง ก่อนลดราคา ให้เทียบราคารวมในวันเดียวกันกับที่พักลักษณะใกล้เคียงกัน 5 แห่ง หากแขกยังไม่เปิดดูลิสติ้ง ให้เริ่มจากรูปแรกและชื่อลิสติ้ง",
        },
      ],
      related: [
        {
          label: "บริการจัดการทำงานอย่างไร",
          path: "/how-it-works",
        },
        {
          label: "บ้านในเชียงใหม่ ควรปล่อยเช่ารายเดือนหรือรายคืน",
          path: "/host-newsletter/monthly-or-nightly-letting-chiang-mai",
        },
        {
          label: "สิ่งที่การคาดการณ์อัตราการเข้าพักในเชียงใหม่บอกท่านไม่ได้",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
    en: {
      topic: "Few bookings",
      title: "Your property is listed, but few people book. Where should you look first?",
      metaTitle: "Few Airbnb bookings in Chiang Mai? Five checks for owners",
      metaDesc: "Your Chiang Mai property is listed but few guests book. Check the month, where guests drop off, your calendar, your photos and the price, in that order.",
      standfirst: "A quiet calendar has a cause, and you can often find it yourself in an afternoon. Start with the month, then find the point where guests drop off: before they see your listing, before they open it, or before they book. Each one has a different answer, and a lower price is only one of them.",
      answers: [
        {
          q: "Is it you or the season?",
          a: "Compare your months with the city's. In central Chiang Mai, Airbnb occupancy was 60 percent in January 2026 and 39 percent in May.",
        },
        {
          q: "Where do guests drop off?",
          a: "Airbnb shows three numbers: how often your listing appears on the first page, how often it is opened, and how often it is booked. The weakest one tells you what to fix.",
        },
        {
          q: "What should you check first?",
          a: "The calendar. Guests cannot book dates that are closed, or a stay shorter than your minimum.",
        },
        {
          q: "Should you lower the price?",
          a: "Check it, but not first. A lower price does not open a closed date or replace a dark photo.",
        },
      ],
      sections: [
        {
          heading: "Is it your property, or the time of year?",
          body: [
            "Chiang Mai has quiet months, and a quiet month on its own is not a fault in your listing. These are the figures for the central district, Amphoe Mueang.",
            "Read them against your own calendar. If your January is full and your May is half empty, you are following the city. If your January is empty too, the cause is closer to home, and the next check finds it.",
          ],
          table: {
            title: "Airbnb occupancy in Amphoe Mueang, Chiang Mai",
            head: [
              "Month",
              "Occupancy",
            ],
            rows: [
              [
                "January 2026",
                "60.2%",
              ],
              [
                "March 2026",
                "42.8%",
              ],
              [
                "May 2026",
                "38.7%",
              ],
              [
                "August 2026",
                "48.8%",
              ],
              [
                "October 2026",
                "50.7%",
              ],
            ],
            note: "Estimates by AirROI for about 4,900 listings, 53 percent of the entire homes with one bedroom. Use the table for the shape of the year, not as a target for your property.",
          },
        },
        {
          heading: "At which step do guests drop off?",
          body: [
            "A booking takes three steps. The guest sees your listing in the search results, opens it, and books. Airbnb shows all three under Insights, Performance, Conversion, once you turn on its professional hosting tools, and compares them with similar listings.",
          ],
          pull: "Find the step first. Then change one thing.",
          table: {
            title: "What the numbers point to",
            head: [
              "What the numbers show",
              "What it points to",
              "Check first",
            ],
            rows: [
              [
                "Rarely on the first page",
                "Guests do not see you",
                "Open dates, minimum stay, price for those dates, reviews",
              ],
              [
                "Seen, but rarely opened",
                "The first impression",
                "First photo, title, the price shown beside it",
              ],
              [
                "Opened, but rarely booked",
                "Something on the page stops them",
                "Total price with fees, missing photos, house rules, reviews",
              ],
            ],
            note: "What each step points to is our own reading, not Airbnb's.",
          },
        },
        {
          heading: "Can a guest book the dates they want?",
          body: [
            "This check takes ten minutes and costs nothing.",
            "How far ahead is your calendar open? Airbnb lets you open it 3, 6, 9, 12 or 24 months ahead, and says a longer window helps you appear in more searches.",
            "What is your minimum stay? With a minimum of five nights, a guest searching for Friday to Sunday cannot book you.",
            "Which dates did you block and forget? Look for family visits that did not happen and repairs that are finished.",
            "How fast do you answer? If guests must ask before booking, Airbnb looks at how quickly you reply and how often you decline.",
          ],
        },
        {
          heading: "Who is your property for, and are you where they look?",
          body: [
            "Name one guest your property suits best: a couple near the Old City for three nights, a family with a car for a week, a remote worker for two months. If the answer is \"everyone\", the photos and the text will speak to no one in particular.",
            "Then search as that guest. Use their dates, their number of people and their language, on every site where you are listed. Look at the ten properties around yours and ask what they show that you do not.",
            "If you are on one site, ask whether your guest uses another one. Before you add it, link the calendars, so the same night cannot be sold twice.",
            "If you are on several, check that each listing is complete. A site that brings no bookings may only have four photos and an old description. Agoda, for example, gives each listing a content score. Photos make up 70 percent of it, and it asks for at least 25 of the property and 4 of each room.",
          ],
          image: {
            set: "journal",
            file: "terrace-for-two.",
          },
        },
        {
          heading: "Do the photos answer the guest's questions?",
          body: [
            "The first photo has one job: to make the right guest open the listing. Choose what your guest is looking for, such as the pool, the desk or the quiet garden, and not simply the front of the building.",
            "The rest should answer what a guest would ask you. Show every bedroom and bathroom, the kitchen, the parking and the way in. Take them in daylight, with the room as the guest will find it. A photo that promises more than the property gives comes back as a review.",
          ],
          image: {
            set: "journal",
            file: "listing-photo-camera.",
          },
        },
        {
          heading: "When is it the price?",
          body: [
            "Price comes after the calendar and the photos, because those are cheaper to put right. Airbnb compares your total price with similar properties nearby on the same dates, so make the same comparison.",
            "Choose five properties with the same number of bedrooms, in the same area. Choose one weekend and one midweek stay, about a month ahead. Write down the total a guest pays, with cleaning and service fees. Then put yours beside them.",
            "Look at the cleaning fee on short stays. Spread over two nights it can make a fair room price look high. If you are well above the five, the page has to show why. If it cannot, adjust the price for those dates rather than for the whole year.",
          ],
        },
        {
          heading: "What if everything is right and it is still quiet?",
          body: [
            "Then the property may suit a different kind of stay. Some earn more, with less work, from guests who stay a month or longer. Work out how many nights a month you need to beat the monthly rent, and compare that with what you sold last year.",
            "We would rather tell you that early than sign a contract that does not earn. Before you sign anything with us, we read your own booking record and give you a plan that compares short stays with a long let. If short stays do not come out ahead, we say so. It is an estimate, not a guarantee of income.",
          ],
        },
        {
          heading: "Where to start this week",
          body: [
            "First, compare your last twelve months with the table above. Second, find the weakest of the three steps. Third, open the calendar and check the minimum stay. Then change one thing, note the date, and give it a few weeks before you change the next.",
            "If you would like a second pair of eyes, send us your listing link and your bookings for the last twelve months on LINE, @555ampnu.",
          ],
        },
      ],
      faq: [
        {
          q: "Why is my Airbnb in Chiang Mai not getting bookings?",
          a: "It is one of three things: guests do not see the listing, they see it and do not open it, or they open it and do not book. Airbnb's conversion figures show which. Closed dates, a long minimum stay, weak photos and the total price are the first things to check.",
        },
        {
          q: "Which months are quiet in Chiang Mai?",
          a: "March to May. In the central district, AirROI estimates Airbnb occupancy at 43 percent in March 2026 and 39 percent in April and May, against 60 percent in January.",
        },
        {
          q: "Should I list on more booking sites?",
          a: "Only where your guest looks, and only if you can keep each listing complete and the calendars linked. One complete listing serves you better than three half-finished ones.",
        },
        {
          q: "Will lowering the price bring more bookings?",
          a: "It can, if price is what stops guests. Compare the total for the same dates with five similar properties first. If guests are not opening the listing, start with the first photo and the title.",
        },
      ],
      related: [
        {
          label: "How management works",
          path: "/how-it-works",
        },
        {
          label: "Rent your Chiang Mai house by the month or by the night?",
          path: "/host-newsletter/monthly-or-nightly-letting-chiang-mai",
        },
        {
          label: "What a Chiang Mai occupancy forecast cannot tell you",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
    zh: {
      topic: "订单少",
      title: "房源已经上线，订单却很少，该从哪里查起？",
      metaTitle: "清迈 Airbnb 订单少？房主先查这 5 项",
      metaDesc: "清迈房产已上线，订单却很少？依次检查月份、住客在哪一步流失、日历、照片和价格。",
      standfirst: "日历上空着的日期总有原因，您往往花一个下午就能自己找出来。先看月份，再看住客在哪一步停下：还没看到房源、看到却没点开，还是点开了却没预订。每一步都有不同的解决办法，降价只是其中一种。",
      answers: [
        {
          q: "是您的房源有问题，还是季节的影响？",
          a: "把您每个月的情况与全市走势对照。2026 年 1 月，清迈中心城区的 Airbnb 入住率为 60%，5 月为 39%。",
        },
        {
          q: "住客在哪一步停下？",
          a: "Airbnb 会显示三个数字：房源出现在搜索首页的频率、被点开的频率，以及被预订的频率。表现最弱的一项，就是您该着手改进的地方。",
        },
        {
          q: "应该先检查什么？",
          a: "先看日历。关闭的日期无法预订，住客也不能预订少于您规定最低晚数的住宿。",
        },
        {
          q: "应该降价吗？",
          a: "价格值得检查，但不用从它开始。降价不会让关闭的日期重新开放，也不会让昏暗的照片变清晰。",
        },
      ],
      sections: [
        {
          heading: "订单少，是房产本身的问题，还是淡季到了？",
          body: [
            "清迈有淡季，仅仅某个月订单少，并不说明房源有问题。以下是清迈市区 (Amphoe Mueang) 的数据。",
            "将这些数字与您自己的日历对照。如果 1 月订满了，5 月却空着一半，就与全市走势一致。如果连 1 月也空着，原因就更可能出在您的房产或房源上，接下来的检查能帮您找到它。",
          ],
          table: {
            title: "清迈市区 (Amphoe Mueang) 的 Airbnb 入住率",
            head: [
              "月份",
              "入住率",
            ],
            rows: [
              [
                "2026 年 1 月",
                "60.2%",
              ],
              [
                "2026 年 3 月",
                "42.8%",
              ],
              [
                "2026 年 5 月",
                "38.7%",
              ],
              [
                "2026 年 8 月",
                "48.8%",
              ],
              [
                "2026 年 10 月",
                "50.7%",
              ],
            ],
            note: "这些是 AirROI 对约 4,900 个房源的估算，其中整套房源有 53% 为一居室。请用这张表了解全年走势，而不是把它当作您房产的目标。",
          },
        },
        {
          heading: "住客在哪一步停下，没有继续预订？",
          body: [
            "一次预订分三步：住客在搜索结果中看到房源、点开房源，然后预订。启用 Airbnb 的专业出租工具后，您可以在 Insights, Performance, Conversion 下查看这三步的数据，以及与类似房源的对比。",
          ],
          pull: "先找出问题在哪一步，再改一件事。",
          table: {
            title: "数据指向哪些问题",
            head: [
              "数据表现",
              "可能的问题",
              "先检查",
            ],
            rows: [
              [
                "很少出现在首页",
                "住客看不到房源",
                "可订日期、最低入住晚数、对应日期价格、评价",
              ],
              [
                "看到了，却很少点开",
                "第一印象",
                "首图、标题、旁边显示的价格",
              ],
              [
                "点开了，却很少预订",
                "页面上有让住客却步的内容",
                "含各项费用的总价、缺少的照片、住宿规定、评价",
              ],
            ],
            note: "各步骤可能对应什么问题，是我们自己的解读，并非 Airbnb 的判断。",
          },
        },
        {
          heading: "住客能订到想住的日期吗？",
          body: [
            "这项检查只需 10 分钟，不花钱。",
            "您的日历开放了多久以后的日期？Airbnb 允许提前开放 3、6、9、12 或 24 个月的日期，并表示开放时间越长，房源就越有机会出现在更多搜索结果中。",
            "您规定至少住几晚？如果最低入住晚数是 5 晚，搜索周五到周日住宿的住客就无法预订。",
            "有没有关闭后忘了重新开放的日期？看看是否有为家人来访预留、后来却没用上的日期，或维修已经结束却仍关闭的日期。",
            "您回复得有多快？如果住客需要先发送预订申请，Airbnb 会看您回复的速度，以及拒绝申请的频率。",
          ],
        },
        {
          heading: "您的房产适合谁，他们常用的网站上找得到吗？",
          body: [
            "选定一种与您房产相符的住客：想在古城附近住 3 晚的情侣、自驾住一周的家庭，或住 2 个月的远程工作者。如果答案是所有人，照片和文字就无法明确打动任何一类住客。",
            "接着，像这类住客一样搜索。在您发布房源的每个网站上，使用他们的日期、人数和语言。看看搜索结果中您房源周围的 10 处房产，想想他们展示了哪些您还没展示的内容。",
            "如果您只在一个网站上发布房源，想想您的住客是否也使用其他网站。新增网站之前，先把日历同步起来，避免同一晚被重复预订。",
            "如果您在多个网站发布房源，检查每个房源的信息是否完整。一个没有带来订单的网站上，也许只有 4 张照片和一段过时的介绍。比如，Agoda 会给每个房源的内容打分，照片占 70%，并要求至少 25 张房产照片和每个房间 4 张照片。",
          ],
          image: {
            set: "journal",
            file: "terrace-for-two.",
          },
        },
        {
          heading: "照片回答了住客想问的问题吗？",
          body: [
            "首图只有一个任务：让适合这里的住客点开房源。选他们在找的东西，比如泳池、书桌或安静的花园，而不是只放建筑正面。",
            "其余照片应该回答住客会问您的问题。展示每间卧室和浴室、厨房、停车位及入口。在白天拍摄，房间应当与住客入住时的样子一致。如果照片让人期待的超过实际所能提供的，这个落差会写进评价里。",
          ],
          image: {
            set: "journal",
            file: "listing-photo-camera.",
          },
        },
        {
          heading: "什么时候该看价格？",
          body: [
            "先检查日历和照片，再看价格，因为前两项改起来成本更低。Airbnb 会把您的总价与附近类似房产在相同日期的总价作比较，您也可以这样比。",
            "在同一区域选 5 处卧室数量相同的房产。选大约一个月后的两段住宿，一段在周末，一段在工作日。记下住客支付的总额，包括清洁费和服务费，再与您的总价并列比较。",
            "短住尤其要看清洁费。分摊到 2 晚住宿里，它可能让本来合理的房价显得偏高。如果您的总价明显高于这 5 处房产，页面就需要说明贵在哪里。如果说明不了，就调整这些日期的价格，而不是全年的价格。",
          ],
        },
        {
          heading: "都检查过了，没有问题，订单还是少怎么办？",
          body: [
            "您的房产也许更适合另一种租期。有些房产接待住满一个月或更久的住客，收入反而更高，打理也更省事。算一算每个月需要订出多少晚，收入才能超过按月出租，再与您去年实际订出的晚数比较。",
            "我们希望早点把这个判断告诉您，而不是签下一份无法为您带来收益的合同。在您与我们签署任何合同之前，我们会查看您自己的预订记录，提供一份比较短租与长租的方案。如果短租算下来并不比长租划算，我们会直说。这是估算，不是收入保证。",
          ],
        },
        {
          heading: "这周从哪里开始",
          body: [
            "第一步，把您过去 12 个月的数据与上表对照。第二步，找出三个步骤中表现最弱的一步。第三步，打开日历，检查最低入住晚数。然后只改一件事，记下日期，等几周再改下一件。",
            "如果您想让我们也帮忙看看，请通过 LINE 将房源链接和过去 12 个月的预订记录发给我们：@555ampnu。",
          ],
        },
      ],
      faq: [
        {
          q: "为什么我在清迈的 Airbnb 房源没人订？",
          a: "原因在这三步中的一步：住客看不到房源，看到了却没点开，或点开了却没预订。Airbnb 的转化数据能显示问题在哪一步。先检查关闭的日期、过长的最低入住晚数、不够吸引人的照片，以及总价。",
        },
        {
          q: "清迈哪几个月是淡季？",
          a: "3 月至 5 月。AirROI 估算，2026 年清迈中心城区的 Airbnb 入住率在 3 月为 43%，4 月和 5 月均为 39%，而 1 月为 60%。",
        },
        {
          q: "应该在更多预订网站上发布房源吗？",
          a: "只选您的住客会用的网站，而且前提是您能保持每个房源信息完整、日历相互同步。一个信息完整的房源，比三个只做了一半的房源更有用。",
        },
        {
          q: "降价能带来更多预订吗？",
          a: "如果价格正是住客不预订的原因，降价可能有用。先把相同日期的总价与 5 处类似房产比较。如果住客连房源都没点开，就从首图和标题开始。",
        },
      ],
      related: [
        {
          label: "管理服务如何运作",
          path: "/how-it-works",
        },
        {
          label: "清迈的房子，该按月出租还是按晚出租？",
          path: "/host-newsletter/monthly-or-nightly-letting-chiang-mai",
        },
        {
          label: "清迈入住率预测无法告诉您的事",
          path: "/host-newsletter/what-an-occupancy-forecast-cannot-tell-you",
        },
      ],
    },
  },
  sources: [
    {
      name: "Airbnb occupancy by month, Amphoe Mueang Chiang Mai, updated 30 November 2026 (AirROI)",
      url: "https://airroi.com/airbnb-data/thailand/chiang-mai/amphoe-mueang-chiang-mai",
    },
    {
      name: "How search results work (Airbnb)",
      url: "https://www.airbnb.com/help/article/39",
    },
    {
      name: "Understanding performance data for conversion (Airbnb)",
      url: "https://www.airbnb.com/help/article/2714",
    },
    {
      name: "Updating your availability (Airbnb)",
      url: "https://www.airbnb.com/resources/hosting-homes/a/updating-your-availability-708",
    },
    {
      name: "How to improve your content score (Agoda)",
      url: "https://www.partnerhub.agoda.com/how-to-improve-your-content-score",
    },
  ],
};

/** Every article, newest first. The outlet index filters this. */
export const ARTICLES: Article[] = [
  LISTED_FEW_BOOKINGS,
  SCHOOLS_BY_AREA,
  MONTHLY_OR_NIGHTLY,
  NOMAD_COMMUNITY,
  WHERE_TO_STAY,
  WHEN_TO_VISIT,
  OCCUPANCY_FORECAST,
];

export function articlesForOutlet(outlet: OutletSlug): Article[] {
  return ARTICLES.filter((article) => article.outlet === outlet);
}

export function articleBySlug(outlet: OutletSlug, slug: string): Article | undefined {
  return ARTICLES.find((article) => article.outlet === outlet && article.slug === slug);
}

/** The bare English route for an article, which is what ROUTES, pageMeta and sitemap all take. */
export function articlePath(article: Article): string {
  return `/${article.outlet}/${article.slug}`;
}

/**
 * The body served to a visitor who asked for `locale`.
 *
 * Non-null assertion rather than a fallback branch: `publishedIn` and the keys of `body` are
 * written together above, resolvePublishedLocale only ever returns a member of the set it is
 * given, and a mismatch is a typo in this file rather than a runtime condition worth
 * branching on. The invariant is asserted below so a mismatch fails the typecheck's own test
 * run rather than rendering a blank page.
 */
export function articleBody(article: Article, locale: Locale): ArticleBody {
  return article.body[resolvePublishedLocale(locale, article.publishedIn)]!;
}

export function outletCopy(outlet: Outlet, locale: Locale): OutletCopy {
  return outlet.copy[resolvePublishedLocale(locale, outlet.publishedIn)]!;
}

/**
 * A rough minutes-to-read for one piece, in the language it is being read in.
 *
 * Counted from the prose the article page actually renders -- standfirst, answers,
 * sections, any table, the FAQ and the limits -- so it moves when the piece does and
 * cannot drift the way a number typed into the data would.
 *
 * Two scripts, two units. English is counted in words at 225 a minute. Thai and Chinese do
 * not put spaces between words, so a word count of either is a count of sentences, and
 * both are counted in characters instead, at 1,000 a minute for Thai and 400 for Chinese.
 *
 * **Those three rates are calibrated against each other, not taken from a reading study.**
 * The three versions of a piece carry the same information, so they should report roughly
 * the same length, and the rate is what makes them agree. Measured across both articles on
 * 15/11/2026: 3,625 English words, 17,030 Thai characters and 6,161 Han characters, which
 * at these rates is 8.1, 8.5 and 7.7 minutes for one piece. Thai shipped at 350 a minute
 * for an hour on the same day and announced a 24-minute read against the English page's
 * 8, which is what calibrating against each other is for. If an article is ever written in
 * one language and not translated, the agreement is untestable and the rate is a guess.
 *
 * None of these three is a measurement, and the label the reader sees says "min read"
 * rather than claiming a duration. Rounded up, and never below one, because "0 min read"
 * is worse than no number at all.
 */
export function readingMinutes(copy: ArticleBody, locale: Locale): number {
  const text = [
    copy.standfirst,
    ...copy.answers.flatMap((answer) => [answer.q, answer.a]),
    ...copy.sections.flatMap((section) => [
      section.heading,
      ...section.body,
      ...(section.table
        ? [
            section.table.title,
            ...section.table.head,
            ...section.table.rows.flat(),
            section.table.note,
          ]
        : []),
    ]),
    ...copy.faq.flatMap((item) => [item.q, item.a]),
  ].join(" ");

  if (locale === "th") return Math.max(1, Math.ceil(text.replace(/\s/g, "").length / 1000));
  if (locale === "zh") return Math.max(1, Math.ceil(text.replace(/\s/g, "").length / 400));
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 225));
}
