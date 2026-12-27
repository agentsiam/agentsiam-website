import { en } from "@/i18n/dictionaries/en";
import { LANDMARK_PLACES, type LandmarkKind, type LandmarkPlace } from "./landmark-places";
import { isClosedHouse } from "./pool-state";
import { metres, TOO_CLOSE_M } from "./public-facts";
import type { PoolProperty } from "./types";

/**
 * Fills a pool house's blank `landmarks` from its public point (Paul, 27/12/2026: automatic, and
 * never over what a person typed). One place for daily needs, one sight, and one way in: the
 * airport or the Old City, whichever is quicker. Times are routed, never estimated.
 */

/** The foot and car routers are two servers: the car one answers a walk with a drive. */
const ROUTERS = {
  walk: "https://routing.openstreetmap.de/routed-foot/table/v1/foot",
  drive: "https://routing.openstreetmap.de/routed-car/table/v1/driving",
};
/** Their policy: one request a second at most, and a user agent that names the caller. */
const PAUSE_MS = 1100;
const USER_AGENT = "agentsiam-website/1.0 (+https://www.agentsiam.com)";

const KINDS: LandmarkKind[] = ["daily", "sight", "hub"];
/** The nearest of each kind in a straight line that are routed. The quickest is kept. */
const ROUTED_PER_KIND = 4;
const WALK_MAX_MIN = 20;
/** Further than this in a straight line is never a walk of WALK_MAX_MIN. */
const WALK_MAX_M = 1700;

type Point = [number, number];
type Leg = { minutes: number; metres: number };
type Found = Leg & { place: LandmarkPlace; mode: "walk" | "drive" };

const nameOf = (place: LandmarkPlace) => en[place.key];

/** The point to measure from, or why there is none. Two decimals is a neighbourhood, not a place. */
export function measurablePoint(row: Pick<PoolProperty, "map_link"> & { public_point?: string }): Point | string {
  const text = (row.public_point ?? "").trim();
  if (!text) return "no public point";
  const found = text.match(/^(\d{2}\.\d+), ?(\d{2,3}\.\d+)$/);
  if (!found) return "the public point is not a latitude and longitude";
  const decimals = Math.max(...[found[1], found[2]].map((one) => one.split(".")[1].length));
  if (decimals < 3) return "the public point is rounded, not a real place";
  const point: Point = [Number(found[1]), Number(found[2])];
  const pin = (row.map_link ?? "").match(/(\d{2}\.\d{3,}),\s*(\d{2,3}\.\d{3,})/);
  if (pin && metres(point, [Number(pin[1]), Number(pin[2])]) < TOO_CLOSE_M) return "the public point is the house itself";
  return point;
}

/** Whether the site fills this house in, and from where. */
export function wantsLandmarks(row: PoolProperty): Point | null {
  if ((row.landmarks ?? "").trim() || isClosedHouse(row)) return null;
  const point = measurablePoint(row);
  return typeof point === "string" ? null : point;
}

async function legs(mode: "walk" | "drive", from: Point, places: LandmarkPlace[]): Promise<Leg[]> {
  const spots = [from, ...places.map((one): Point => [one.lat, one.lng])];
  const path = spots.map(([lat, lng]) => `${lng},${lat}`).join(";");
  const response = await fetch(`${ROUTERS[mode]}/${path}?sources=0&annotations=duration,distance`, {
    headers: { "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`the ${mode} router answered ${response.status}`);
  const answer = (await response.json()) as { code?: string; durations?: (number | null)[][]; distances?: (number | null)[][] };
  const seconds = answer.durations?.[0];
  const far = answer.distances?.[0];
  if (answer.code !== "Ok" || seconds?.length !== spots.length || far?.length !== spots.length) {
    throw new Error(`the ${mode} router gave no usable answer`);
  }
  return places.map((_, at) => ({
    minutes: (seconds[at + 1] ?? Infinity) / 60,
    metres: far[at + 1] ?? Infinity,
  }));
}

export const routerPause = () => new Promise((done) => setTimeout(done, PAUSE_MS));

/** The three landmarks as the `landmarks` cell holds them, nearest first. */
export async function measureLandmarks(from: Point, day: string, places = LANDMARK_PLACES): Promise<string> {
  const away = (place: LandmarkPlace) => metres(from, [place.lat, place.lng]);
  const nearest = KINDS.flatMap((kind) =>
    places
      .filter((one) => one.kind === kind)
      .sort((a, b) => away(a) - away(b))
      .slice(0, ROUTED_PER_KIND),
  );
  const drives = await legs("drive", from, nearest);
  const close = nearest.filter((one) => away(one) <= WALK_MAX_M);
  const walks = new Map<LandmarkPlace, Leg>();
  if (close.length > 0) {
    await routerPause();
    (await legs("walk", from, close)).forEach((leg, at) => walks.set(close[at], leg));
  }
  const all = nearest.map((place, at): Found => {
    const walk = walks.get(place);
    return walk && walk.minutes <= WALK_MAX_MIN ? { place, mode: "walk", ...walk } : { place, mode: "drive", ...drives[at] };
  });
  const chosen = KINDS.flatMap((kind) => {
    const best = all
      .filter((one) => one.place.kind === kind && Number.isFinite(one.minutes) && Number.isFinite(one.metres))
      .sort((a, b) => a.metres - b.metres)[0];
    return best ? [best] : [];
  });
  if (chosen.length === 0) throw new Error("no landmark could be reached from the public point");
  const [year, month, date] = day.split("-");
  return chosen
    .sort((a, b) => a.metres - b.metres)
    .map(({ place, mode, minutes, metres: far }) => {
      const distance = mode === "walk" ? `${Math.max(10, Math.round(far / 10) * 10)} m` : `${(far / 1000).toFixed(1)} km`;
      return `${nameOf(place)} | ${mode} | ${Math.max(1, Math.round(minutes))} min | ${distance} | ${date}/${month}/${year}`;
    })
    .join("; ");
}
