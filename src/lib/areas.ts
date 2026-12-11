/**
 * The Chiang Mai neighbourhoods AgentSiam covers.
 *
 * These are real places, and the coordinates and one-line descriptions come from the
 * design handoff's own `AS_AREAS`. That matters: the handoff's 50 properties are invented
 * and were deliberately not imported, but the areas are not invented, so an area page can
 * carry honest content long before there is a single property in it.
 *
 * Which is the whole reason these pages can exist ahead of inventory. `/destinations/nimman`
 * saying "here is what Nimman is like, we do not manage anything here yet" is true and
 * useful. A property tile claiming a house we do not manage would not be.
 *
 * The city is a separate axis. The handoff's search offers three cities where only one is
 * live, on the argument that naming a city you cannot yet serve is a deliberate signal of
 * intent -- but only if the resulting page says so plainly rather than returning nothing.
 */

/** The dictionary keys that hold a city's name. */
export type CityNameKey = "cityNameChiangMai" | "cityNameBangkok" | "cityNamePhuket";

export type Area = {
  slug: string;
  name: string;
  /** One line on what the neighbourhood is actually like. Shown under the name. */
  vibe: string;
  /** Centre point, for the map and for distance-from-centre badges. */
  lat: number;
  lng: number;
  /** Rough radius in degrees, used to frame the map on this area. */
  radius: number;
};

export const AREAS: Area[] = [
  {
    slug: "nimman",
    name: "Nimman",
    vibe: "cafés, co-working and the city's design district",
    lat: 18.7963,
    lng: 98.9673,
    radius: 0.01,
  },
  {
    slug: "old-city",
    name: "Old City",
    vibe: "inside the moat, temples and the Sunday walking street",
    lat: 18.7883,
    lng: 98.9853,
    radius: 0.008,
  },
  {
    slug: "santitham",
    name: "Santitham",
    vibe: "local markets, quieter streets, walkable to Nimman",
    lat: 18.8005,
    lng: 98.979,
    radius: 0.008,
  },
  {
    slug: "chang-khlan",
    name: "Chang Khlan",
    vibe: "Night Bazaar, riverside restaurants, close to everything",
    lat: 18.7808,
    lng: 98.999,
    radius: 0.008,
  },
  {
    slug: "wat-ket",
    name: "Wat Ket",
    vibe: "along the Ping, slower pace, garden houses",
    lat: 18.79,
    lng: 99.002,
    radius: 0.01,
  },
  {
    slug: "hang-dong",
    name: "Hang Dong",
    vibe: "pool villas, space and mountain views south of town",
    lat: 18.689,
    lng: 98.921,
    radius: 0.03,
  },
  {
    slug: "mae-rim",
    name: "Mae Rim",
    vibe: "valley resorts and rice fields north of the city",
    lat: 18.916,
    lng: 98.894,
    radius: 0.035,
  },
  {
    slug: "san-sai",
    name: "San Sai",
    vibe: "suburban, family houses, near the international schools",
    lat: 18.858,
    lng: 99.045,
    radius: 0.03,
  },
  // The three below were added for K. Mike's pool villas. Each centre is the
  // neighbourhood's own, read off the area rather than off a property: an area centre that
  // sits on a house is a house published as a landmark.
  {
    slug: "chang-khian",
    name: "Chang Khian",
    vibe: "quiet lanes at the foot of Doi Suthep, a short drive from Nimman",
    lat: 18.823,
    lng: 98.96,
    radius: 0.012,
  },
  {
    slug: "chang-phueak",
    name: "Chang Phueak",
    vibe: "north of the old city, markets and the university quarter",
    lat: 18.81,
    lng: 98.972,
    radius: 0.012,
  },
  {
    slug: "pa-daet",
    name: "Pa Daet",
    vibe: "south of the centre, near Central Airport and the ring road",
    lat: 18.758,
    lng: 98.98,
    radius: 0.015,
  },
  // Added for the Arise Charoen Mueang listing (Paul, 06/12/2026). The centre is a point on
  // Charoen Mueang Road between the river and the railway station, read off the road rather
  // than off the condo, approximate.
  {
    slug: "charoen-mueang",
    name: "Charoen Mueang",
    vibe: "east of the Ping river, around Charoen Mueang Road and the railway station",
    lat: 18.787,
    lng: 99.015,
    radius: 0.015,
  },
  // Added for the Saraphi Tiny House listing, pool row P-0039 (Nils, 11/12/2026). The centre is
  // the district's northern villages between the Superhighway and the house's own area,
  // approximate, read off the map rather than off the house.
  {
    slug: "saraphi",
    name: "Saraphi",
    vibe: "south-east of the city past the Superhighway, villages and longan orchards",
    lat: 18.71,
    lng: 99.04,
    radius: 0.03,
  },
];

export function areaBySlug(slug: string): Area | undefined {
  return AREAS.find((area) => area.slug === slug);
}

/**
 * The Old City: the square inside the moat, corner to corner in order around it. Each point
 * is the corner bastion as OpenStreetMap places it: Si Phum (north east), Katam (south east),
 * Ku Hueang (south west) and Hua Lin (north west).
 *
 * Every distance the site shows is measured to this square, not to one gate: anywhere inside
 * the moat is in the Old City, and a house 300 m from the moat is 0.3 km from it whichever
 * side of the square it faces.
 */
const OLD_CITY_CORNERS = [
  { lat: 18.79503, lng: 98.99364 },
  { lat: 18.78142, lng: 98.99273 },
  { lat: 18.78184, lng: 98.97812 },
  { lat: 18.7953, lng: 98.9785 },
] as const;

/**
 * Kilometres from a point to the nearest edge of the Old City, and 0 inside it.
 *
 * Worked on a flat projection centred on the square. Across the distances this site covers,
 * out to Mae Rim, the error is metres, which the one decimal shown never reaches.
 */
export function distanceToOldCityKm(point: { lat: number; lng: number }): number {
  const KM_PER_DEG_LAT = 110.574;
  const kmPerDegLng = 111.32 * Math.cos((18.788 * Math.PI) / 180);
  const toXY = (p: { lat: number; lng: number }) => ({
    x: p.lng * kmPerDegLng,
    y: p.lat * KM_PER_DEG_LAT,
  });
  const p = toXY(point);
  const corners = OLD_CITY_CORNERS.map(toXY);

  let inside = false;
  let nearest = Infinity;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    nearest = Math.min(nearest, Math.hypot(p.x - (a.x + along * dx), p.y - (a.y + along * dy)));
  }
  return inside ? 0 : nearest;
}

/**
 * The words for a distance to the Old City: "In the Old City" inside the moat, otherwise
 * "1.2 km from the Old City", one decimal under 10 km and whole kilometres from there. Never
 * "0.0 km": anything outside the moat shows at least 0.1.
 */
export function oldCityDistanceLabel(
  km: number,
  t: { kmFromOldCity: string; inOldCity: string },
): string {
  if (km === 0) return t.inOldCity;
  const n = km < 10 ? Math.max(km, 0.1).toFixed(1) : String(Math.round(km));
  return t.kmFromOldCity.replace("{n}", n);
}

/**
 * Straight-line kilometres between two points.
 *
 * Deliberately the crow-flies figure, not a routed one: it answers "roughly where is this",
 * and a routing service would be a network call per figure for no real gain.
 */
export function distanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const EARTH_RADIUS_KM = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.sqrt(a));
}

// -- cities ----------------------------------------------------------------------
//
// The search's "Where" is city-level. Only Chiang Mai returns results; the other two are
// selectable and land on a page that names what is coming and offers one action. The
// handoff is explicit that an unexplained empty result would read as a broken site, so a
// city that is not live must never silently return nothing.

export type City = {
  slug: string;
  /** English. What reaches a URL, a record or structured data. */
  name: string;
  /** What a reader sees, in their language. */
  nameKey: CityNameKey;
  live: boolean;
};

export const CITIES: City[] = [
  { slug: "chiang-mai", name: "Chiang Mai", nameKey: "cityNameChiangMai", live: true },
  { slug: "bangkok", name: "Bangkok", nameKey: "cityNameBangkok", live: false },
  { slug: "phuket", name: "Phuket", nameKey: "cityNamePhuket", live: false },
];

export function cityBySlug(slug: string): City | undefined {
  return CITIES.find((city) => city.slug === slug);
}

export const DEFAULT_CITY = CITIES[0];
