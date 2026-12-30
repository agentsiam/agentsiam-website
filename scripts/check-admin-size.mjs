/**
 * Refuses a build in which the CRM admin has grown: more tabs, more pages or more fields than
 * the numbers below. README, "Keeping the CRM small", says who may raise one and what goes in
 * the commit. Taking something out needs nobody: lower the number in the same commit.
 */
import { readdirSync, readFileSync } from "node:fs";

const LIMITS = { "Lead CRM tabs": 5, "Guest Service tabs": 7, "admin pages": 35, "fields on the CRM forms": 189 };

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const nav = read("src/components/admin/admin-nav.tsx");
const panel = (name) => nav.slice(nav.indexOf(`const ${name}: Panel`)).split("\n};")[0];
const tabs = (name) => (panel(name).match(/\bhref:/g) ?? []).length;

const found = {
  "Lead CRM tabs": tabs("CRM"),
  "Guest Service tabs": tabs("GUESTS"),
  "admin pages": readdirSync(new URL("../src/app/admin", import.meta.url), { recursive: true }).filter((file) =>
    /(^|[\\/])page\.tsx$/.test(file),
  ).length,
  "fields on the CRM forms": (read("src/lib/admin/records.ts").match(/\bkey: "[a-z_]+",\s*label: "[^"]*",\s*kind:/g) ?? [])
    .length,
};

const grown = Object.entries(found).filter(([what, count]) => count > LIMITS[what]);
const unread = Object.entries(found).filter(([, count]) => count === 0);
if (unread.length > 0) {
  console.error(`[admin size] found no ${unread.map(([what]) => what).join(", no ")}: the file has moved, so correct this check.`);
  process.exit(1);
}
if (grown.length > 0) {
  for (const [what, count] of grown) console.error(`[admin size] ${what}: ${count}, and the limit is ${LIMITS[what]}.`);
  console.error('[admin size] Put it on what exists, or take something out. README, "Keeping the CRM small".');
  process.exit(1);
}
console.log(`[admin size] ${Object.entries(found).map(([what, count]) => `${count} ${what}`).join(", ")}: none has grown.`);
