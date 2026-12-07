"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Vercel Analytics, minus our own visits.
 *
 * Vercel has no IP exclusion, and the `va-disable` switch older versions of its script read
 * is gone from the current one, so the exclusion is this file's job. A browser that carries
 * the flag below sends nothing: no page views, no events.
 *
 * Setting it: open any page with `?exclude-me=1` once per browser. `?exclude-me=0` clears
 * it. The flag is written only because someone asked for it, which keeps it inside the
 * storage test in the layout's comment. Google Analytics is excluded separately, by the
 * Internal Traffic data filter on the property.
 */

const EXCLUDE_KEY = "as-exclude-me";

function isExcluded(): boolean {
  try {
    const toggle = new URL(window.location.href).searchParams.get("exclude-me");
    if (toggle === "1") window.localStorage.setItem(EXCLUDE_KEY, "1");
    if (toggle === "0") window.localStorage.removeItem(EXCLUDE_KEY);
    return window.localStorage.getItem(EXCLUDE_KEY) === "1";
  } catch {
    // Storage blocked: nobody can have set the flag, so the visit counts.
    return false;
  }
}

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  return isExcluded() ? null : event;
}

export function VercelAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
