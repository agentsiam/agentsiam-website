/**
 * Writes the houses AgentSiam lists and does not manage: which ones, their public facts and the
 * words of their pages, from the CRM's property pool and page.json in each house's photo folder.
 * Those two are the only places any of it is kept.
 *
 *   A production build runs it (prebuild) and reads the CRM live, so a change is on the page with
 *   that build. If the CRM cannot be read at all the build fails and the live site stays as it is.
 *   One house that cannot be read keeps the page it had, and never stops the others.
 *
 *   npm run houses   writes the committed copy from CRM_LOCAL_PATH or CRM_GITHUB_TOKEN. Previews,
 *   local builds and the tests use that copy, and a production build falls back on it for a house
 *   it cannot read when its own copy of the last build is gone.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { compile, repo } from "./crm-test-compile.mjs";

const atBuild = process.argv.includes("--build");
if (atBuild && process.env.VERCEL_ENV !== "production") {
  console.log("listed houses: not a production build, so the committed copy is used");
  process.exit(0);
}

const HEADER = `// GENERATED FILE -- do not edit by hand.
// Written by scripts/build-listed-houses.mjs from the CRM: the house's row in the property pool,
// and page.json in its photo folder. To change something, change it there. To refresh this copy:
// \`npm run houses\`.
`;
// Vercel keeps .next/cache from one build to the next: the houses as the last build had them.
const LAST = join(repo, ".next/cache/listed-houses.json");

const built = compile("listed-houses", [
  "src/lib/admin/house-page.ts",
  "src/lib/admin/live-houses.ts",
  "src/lib/admin/store.ts",
  "src/lib/admin/owner-delivery.ts",
], { images: true });

try {
  const { nextHouses } = built.load("lib/admin/house-page.js");
  const { LIVE_HOUSES } = built.load("lib/admin/live-houses.js");
  const { readPageFiles, readProperties, readPriceBook, storeProblem } = built.load("lib/admin/store.js");
  const { introductionFee } = built.load("lib/admin/owner-delivery.js");
  const problem = storeProblem();
  if (problem) throw new Error(problem);

  let before = LIVE_HOUSES;
  if (atBuild && existsSync(LAST)) {
    try {
      before = JSON.parse(readFileSync(LAST, "utf8"));
    } catch {
      console.warn("listed houses: the last build's copy cannot be read, so the committed one is the fallback");
    }
  }
  const [rows, priceBook, files] = await Promise.all([readProperties(), readPriceBook(), readPageFiles()]);
  const fee = priceBook ? introductionFee(priceBook) : null;
  // Without the fee every renter-paid price would read as blank and leave its page.
  if (!fee) throw new Error("the renter introduction fee could not be read from the price book");
  const { houses, held } = nextHouses(rows, files, fee.ratePct, before);
  for (const [id, lines] of Object.entries(held)) {
    for (const line of lines) console.warn(`listed houses: ${id}: ${line}`);
  }

  const write = (file, body) => writeFileSync(join(repo, file), `${HEADER}\n${body}`);
  const json = (value) => JSON.stringify(value, null, 2);
  // The types are written out rather than inferred, so a value that is blank today and filled
  // tomorrow never changes what the code compiles against.
  write(
    "src/lib/listed-houses.generated.ts",
    `import type { ListedHouse } from "./listed-house";\n\nexport const LISTED_HOUSES: ListedHouse[] = ${json(houses.map((one) => one.house))};\n`,
  );
  write(
    "src/lib/house-pages.generated.ts",
    `import type { HousePage } from "./listed-house";\n\n/** The words of each house's page, by its address. Server only: it is every house in every language. */\nexport const HOUSE_PAGES: Record<string, HousePage> = ${json(Object.fromEntries(houses.map((one) => [one.house.slug, one.page])))};\n`,
  );
  write(
    "src/lib/admin/site-house-rows.generated.ts",
    `/** Each listed house's pool row and the day its page went up, by its address. Kept out of the public file: a CRM ID has\n * no business in the browser. */\nexport const SITE_HOUSE_ROWS: Record<string, { row: string; since: string }> = ${json(Object.fromEntries(houses.map((one) => [one.house.slug, { row: one.row, since: one.since }])))};\n`,
  );
  if (atBuild) {
    mkdirSync(dirname(LAST), { recursive: true });
    writeFileSync(LAST, JSON.stringify(houses));
  }
  console.log(`listed houses: ${houses.length} written from the CRM`);
} finally {
  built.done();
}
