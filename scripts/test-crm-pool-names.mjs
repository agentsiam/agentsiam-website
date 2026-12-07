/**
 * The pool's two names (Paul, 07/12/2026): `name` is AgentSiam's, `owner_property_name` is
 * what the owner calls the house. Owner messages use the owner's, and a candidate typed from
 * the owner's post finds the row by either. Run with `npm run test:crm-pool-names`.
 */
import { checker, compile } from "./crm-test-compile.mjs";

const built = compile("crm-pool-names", ["src/lib/admin/owner-delivery.ts", "src/lib/admin/store.ts"]);
const delivery = built.load("lib/admin/owner-delivery.js");
const store = built.load("lib/admin/store.js");
const { check, failures } = checker();

const ours = { property_id: "P-0012", name: "Chang Khlan Pool Villa", owner_property_name: "Pillar Haus Pool Villa Chiang Mai" };
const found = { property_id: "P-0008", name: "3-bed house, San Sai (the details give no name)", owner_property_name: "" };
const pool = [ours, found];

console.log("the name an owner reads");
check("the owner's name when the pool has one", delivery.ownerNameOf(ours) === "Pillar Haus Pool Villa Chiang Mai");
check("the found name, brackets gone, when it has none", delivery.ownerNameOf(found) === "3-bed house, San Sai");

console.log("\nfinding the row");
check("by the owner's name", store.poolRowFor({ property_id: "", property_name: "pillar haus pool villa, chiang mai" }, pool)?.property_id === "P-0012");
check("by ours", store.poolRowFor({ property_id: "", property_name: "Chang Khlan Pool Villa" }, pool)?.property_id === "P-0012");
check("an empty owner's name matches nothing", store.poolRowFor({ property_id: "", property_name: "" }, pool) === null);
check("by id first", store.poolRowFor({ property_id: "P-0008", property_name: "Pillar Haus" }, pool)?.property_id === "P-0008");

built.done();
console.log(failures() === 0 ? "\nAll checks passed." : `\n${failures()} failed.`);
process.exit(failures() === 0 ? 0 : 1);
