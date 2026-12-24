/**
 * Writes src/lib/property-facts.generated.ts, the public facts of the houses AgentSiam does not
 * manage, from the CRM's property pool. The pool is the only place those facts are kept.
 *
 *   A production build runs it (prebuild) and reads the CRM live, so a changed fact is on the
 *   page with that build. If the CRM cannot be read the build fails and the live site stays as it is.
 *
 *   npm run facts   writes the committed copy from CRM_LOCAL_PATH or CRM_GITHUB_TOKEN. Run it
 *   when a house gets a page, when its map point moves, and after its page text was reread
 *   against changed facts. Previews, local builds and the tests use that copy.
 *
 * It also writes src/lib/admin/listing-text.generated.ts: for each house, the facts that changed
 * since the committed copy, which is when its page text was last checked.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compile, repo } from "./crm-test-compile.mjs";

const atBuild = process.argv.includes("--build");
if (atBuild && process.env.VERCEL_ENV !== "production") {
  console.log("property facts: not a production build, so the committed copy is used");
  process.exit(0);
}

const FACTS = join(repo, "src/lib/property-facts.generated.ts");
const TEXT = join(repo, "src/lib/admin/listing-text.generated.ts");
const HEADER = `// GENERATED FILE -- do not edit by hand.
// Written by scripts/build-property-facts.mjs from the CRM's property pool. To change a fact,
// change it in the CRM. To refresh this copy: \`npm run facts\`.
`;

const built = compile("property-facts", [
  "src/lib/admin/public-facts.ts",
  "src/lib/admin/site-house-rows.ts",
  "src/lib/admin/store.ts",
  "src/lib/admin/owner-delivery.ts",
], { images: true });

try {
  const { publicFacts, mergeLive, textToCheck } = built.load("lib/admin/public-facts.js");
  const { SITE_HOUSE_POOL_ROWS } = built.load("lib/admin/site-house-rows.js");
  const { readProperties, readPriceBook, storeProblem } = built.load("lib/admin/store.js");
  const { introductionFee } = built.load("lib/admin/owner-delivery.js");
  const problem = storeProblem();
  if (problem) throw new Error(problem);

  const committed = existsSync(FACTS)
    ? JSON.parse(readFileSync(FACTS, "utf8").match(/= (\{[\s\S]*\}) satisfies/)[1])
    : {};
  const [rows, priceBook] = await Promise.all([readProperties(), readPriceBook()]);
  const fee = priceBook ? introductionFee(priceBook) : null;
  // Without the fee every renter-paid price would read as blank and leave its page.
  if (!fee) throw new Error("the renter introduction fee could not be read from the price book");
  const facts = {};
  const text = {};
  for (const [slug, id] of Object.entries(SITE_HOUSE_POOL_ROWS)) {
    const row = rows.find((one) => one.property_id === id);
    const read = row ? publicFacts(row, fee.ratePct) : { facts: null, problems: ["its CRM record is gone"], notShown: [] };
    const before = committed[slug];
    if (!read.facts && !before) throw new Error(`${slug} (${id}) has a page and cannot be read: ${read.problems.join("; ")}`);
    const live = atBuild && before ? mergeLive(before, read) : { facts: read.facts ?? before, held: read.problems };
    facts[slug] = live.facts;
    const check = atBuild && before ? textToCheck(before, live.facts) : [];
    if (check.length > 0) text[slug] = check;
    for (const line of [...live.held, ...read.notShown]) console.warn(`property facts: ${slug} (${id}): ${line}`);
  }
  writeFileSync(
    FACTS,
    `${HEADER}\nimport type { PublicFacts } from "./property-facts";\n\nexport const PROPERTY_FACTS = ${JSON.stringify(facts, null, 2)} satisfies Record<string, PublicFacts>;\n`,
  );
  writeFileSync(
    TEXT,
    `${HEADER}\n/** Facts that changed since the page's text was last checked against them, by site slug. */\nexport const LISTING_TEXT_TO_CHECK: Record<string, string[]> = ${JSON.stringify(text, null, 2)};\n`,
  );
  console.log(`property facts: ${Object.keys(facts).length} houses written from the CRM`);
} finally {
  built.done();
}
