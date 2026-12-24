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

/** The whole `landmarks` cell, for the form: readLandmarks in public-facts.ts reads each one. */
export const LANDMARKS_PATTERN =
  "[^|;]+\\| ?(?:walk|drive) ?\\| ?\\d{1,3} min ?\\| ?\\d+(?:\\.\\d+)? k?m ?\\| ?\\d{2}/\\d{2}/\\d{4}(?:; ?[^|;]+\\| ?(?:walk|drive) ?\\| ?\\d{1,3} min ?\\| ?\\d+(?:\\.\\d+)? k?m ?\\| ?\\d{2}/\\d{2}/\\d{4})*";
