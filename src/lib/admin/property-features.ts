/** Everything `features` can hold, and the site's own key where a page has a label for it. A
 * label promises something ("Full kitchen", "Fast Wi-Fi", "Private garden"), so the plain kind
 * is its own word here and is not shown as the better one. The PDF's labels for the same words
 * are in the property-presentation skill, scripts/crm_facts.py. The pool is not here: it has its own column. */
export const PROPERTY_FEATURES: Record<string, string | null> = {
  aircon: null,
  "fast-wifi": "wifi",
  wifi: null,
  "full-kitchen": "kitchen",
  kitchen: null,
  washer: "washer",
  workspace: "workspace",
  coworking: null,
  parking: "parking",
  "smart-tv": "smart-tv",
  tv: "tv",
  bbq: "bbq",
  "private-garden": "garden",
  garden: null,
  rooftop: "rooftop",
  balcony: null,
  "soaking-tub": "soaking-tub",
  "outdoor-bath": null,
  safe: "safe",
  "pet-friendly": "pet-friendly",
  gym: null,
  sauna: null,
  security: null,
  "pool-table": null,
};

/** What `lacks` can hold: the features a guest can ask for as a must-have, for a house known not to
 * have them. Blank says nothing is known, never that it has everything. */
export const LACKS = ["aircon", "wifi", "kitchen", "washer", "workspace", "parking", "pet-friendly"];

/** The whole `landmarks` cell, for the form: readLandmarks below reads each one. */
export const LANDMARKS_PATTERN =
  "[^|;]+\\| ?(?:walk|drive) ?\\| ?\\d{1,3} min ?\\| ?\\d+(?:\\.\\d+)? k?m ?\\| ?\\d{2}/\\d{2}/\\d{4}(?:; ?[^|;]+\\| ?(?:walk|drive) ?\\| ?\\d{1,3} min ?\\| ?\\d+(?:\\.\\d+)? k?m ?\\| ?\\d{2}/\\d{2}/\\d{4})*";

/** One landmark: name | walk or drive | minutes | distance | the day it was measured. */
const LANDMARK = /^([^|;]+?)\s*\|\s*(walk|drive)\s*\|\s*(\d{1,3}) min\s*\|\s*(\d+(?:\.\d+)?) (km|m)\s*\|\s*(\d{2}\/\d{2}\/\d{4})$/;
export type Landmark = { name: string; mode: "walk" | "drive"; minutes: number; km: number };

export const splitList = (value: string, by: string) =>
  value
    .split(by)
    .map((part) => part.trim())
    .filter(Boolean);

export function readLandmarks(value: string): { landmarks: Landmark[]; unread: string[] } {
  const landmarks: Landmark[] = [];
  const unread: string[] = [];
  for (const part of splitList(value, ";")) {
    const found = part.match(LANDMARK);
    if (!found) unread.push(part);
    else
      landmarks.push({
        name: found[1],
        mode: found[2] as Landmark["mode"],
        minutes: Number(found[3]),
        km: found[5] === "km" ? Number(found[4]) : Number(found[4]) / 1000,
      });
  }
  return { landmarks, unread };
}
