/**
 * Houses on agentsiam.com that are also pool rows, by site slug. Kept here rather than on
 * the house in src/lib/property.ts, which ships to the browser: a CRM ID has no business in
 * the public JavaScript. Add a line when a pool house is given a page.
 */
export const SITE_HOUSE_POOL_ROWS: Record<string, string> = {
  changkhlanpoolvilla: "P-0012",
  gardenpavilion: "P-0007",
  thaigardenhouse: "P-0024",
  arisecharoenmueang: "P-0025",
  changkhlantownhouse: "P-0015",
  hangdonggardenhouse: "P-0023",
  condonearcentralairport: "P-0019",
  saraphitinyhouse: "P-0039",
  saraphitinyhouse2: "P-0040",
  bantawaigardenestate: "P-0046",
  cosmoshouse: "P-0026",
  maerimhouse: "P-0027",
  courtyardvilla: "P-0028",
  jasminevilla: "P-0029",
  silveroakvilla: "P-0030",
  midcenturyvilla: "P-0031",
  atriumvilla: "P-0032",
  gardenvilla: "P-0033",
};
