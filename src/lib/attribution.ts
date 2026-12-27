/**
 * What brought a visitor to the site, read in the browser and sent with the owner form and the
 * renter request form.
 *
 * Two places to read it from. Both are on, and the first page of the visit wins when it
 * carried anything.
 *
 * - **The page the form sits on.** Read at the moment of submitting, from that page's own
 *   URL and `document.referrer`. Stores nothing anywhere, so it passes the test the layout
 *   writes down for every tag: storage exists only because someone asked for something. It
 *   only sees UTM tags on a link that lands straight on /contact.
 * - **The first page of the visit.** Kept in `sessionStorage` on arrival, so a visitor who
 *   lands on /how-it-works from an ad and only then opens /contact is still attributed. That
 *   is storage written on page view, which the layout's rule does not otherwise admit. Paul
 *   chose to admit it, knowing that, because owner links go to /how-it-works and the form
 *   page alone would leave most owner leads unattributed. It is written only when the
 *   arrival carries campaign tags or an external referrer, holds nothing that identifies
 *   the visitor, dies with the tab, and the privacy policy's Cookies section says all of
 *   that. `KEEP_LANDING` is the switch.
 *
 * Nothing here is sent anywhere except inside a form the visitor chose to submit.
 */

import type { Attribution } from "@/lib/admin/types";

/** On, by Paul's decision: see the file comment. Turning it off also means taking the
 * session storage paragraph out of the privacy policy's Cookies section. */
export const KEEP_LANDING = true;

const STORAGE_KEY = "agentsiam:landing";

const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

/** The longest any one value may be, here and again on the server. */
export const ATTRIBUTION_MAX = 200;

/** Whatever the browser sent, cut to strings of a sane length. Never trusted for anything
 * but the record: it is the visitor's own URL, and anyone can type a URL. */
export function cleanAttribution(value: unknown): Attribution {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out = {} as Attribution;
  for (const key of [...PARAMS, "referrer", "landing_path", "captured"] as const) {
    const raw = input[key];
    out[key] = typeof raw === "string" ? raw.trim().slice(0, ATTRIBUTION_MAX) : "";
  }
  return out;
}

/** The campaign in one line, for the notification email. */
export function campaignLine(attribution: Attribution): string {
  return (
    [attribution.utm_source, attribution.utm_medium, attribution.utm_campaign].filter(Boolean).join(" / ") || "none"
  );
}

/** The whole of it as the admin lists it, on an owner lead and on a guest lead. */
export function attributionRows(attribution: Attribution): [string, string][] {
  return [
    ["Captured from", attribution.captured],
    ["Landing page", attribution.landing_path],
    ["Referrer", attribution.referrer],
    ["UTM source", attribution.utm_source],
    ["UTM medium", attribution.utm_medium],
    ["UTM campaign", attribution.utm_campaign],
    ["UTM term", attribution.utm_term],
    ["UTM content", attribution.utm_content],
    ["Google click ID", attribution.gclid],
    ["Facebook click ID", attribution.fbclid],
  ];
}

function clip(value: string | null): string {
  return (value ?? "").trim().slice(0, ATTRIBUTION_MAX);
}

/** An external referrer as its origin and path, never its query string, which can carry a
 * search term or a token. A referrer on this site is dropped: it says which page they
 * clicked from, and `landing_path` already says where they started. */
function externalReferrer(referrer: string, ownHost: string): string {
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    if (url.host === ownHost) return "";
    return clip(`${url.origin}${url.pathname}`);
  } catch {
    return "";
  }
}

/** Pure, so it can be read from any URL: the landing page or the page the form is on. */
export function attributionFrom(href: string, referrer: string, captured: string): Attribution {
  const url = new URL(href);
  const values = Object.fromEntries(PARAMS.map((key) => [key, clip(url.searchParams.get(key))]));
  return {
    utm_source: values.utm_source,
    utm_medium: values.utm_medium,
    utm_campaign: values.utm_campaign,
    utm_term: values.utm_term,
    utm_content: values.utm_content,
    gclid: values.gclid,
    fbclid: values.fbclid,
    referrer: externalReferrer(referrer, url.host),
    landing_path: clip(url.pathname),
    captured,
  };
}

function says(attribution: Attribution): boolean {
  return PARAMS.some((key) => attribution[key] !== "") || attribution.referrer !== "";
}

/** Called once per page view. Does nothing while `KEEP_LANDING` is off, and keeps only the
 * first page of a visit that carried something: first touch, not last. */
export function keepLanding(): void {
  if (!KEEP_LANDING || typeof window === "undefined") return;
  try {
    if (window.sessionStorage.getItem(STORAGE_KEY)) return;
    const attribution = attributionFrom(window.location.href, document.referrer, "landing");
    if (says(attribution)) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  } catch {
    // Storage refused, private mode or a full quota: attribution is never worth an error.
  }
}

/** What to send with the form: the kept landing if there is one, else the form's own page. */
export function attributionForForm(): Attribution {
  if (KEEP_LANDING) {
    try {
      const kept = window.sessionStorage.getItem(STORAGE_KEY);
      if (kept) return JSON.parse(kept) as Attribution;
    } catch {
      // Fall through to the page itself.
    }
  }
  return attributionFrom(window.location.href, document.referrer, "form page");
}
