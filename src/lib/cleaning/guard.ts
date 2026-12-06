/**
 * The check every cleaning-app page and route handler makes for itself.
 *
 * src/proxy.ts already turns a phone with no signed cookie away at the edge, but an edge
 * check reads a cookie and cannot be the only thing between a URL and a door code. Next's
 * own guidance is that the proxy is an optimistic filter and the real check belongs where
 * the data is read, and here there is a second reason: revocation is a store lookup, and
 * the edge does not reach the store. A cookie Paul has revoked still has a valid
 * signature. This is the check that notices.
 *
 * Node side only: it reaches for next/headers and the store.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { resolveDevice } from "./devices";
import { CLEANING_NO_ACCESS } from "./routes";
import {
  CLEANING_COOKIE,
  CLEANING_PIN_COOKIE,
  readDeviceCookie,
  readPinCookie,
} from "./session";
import { storeMode } from "./store";

export type Holder = { person: string; device: string };

/**
 * Whose phone this is, or null.
 *
 * Null covers every way a phone is not allowed in, because each has the same remedy: ask
 * Paul for a new link. A missing cookie, a forged one, a revoked device and an app with no
 * store configured are not distinguished on screen.
 *
 * **A store that did not answer is not one of them, and throws.** It was folded into null
 * until 06/12/2026, so a blip of a second sent her to the page saying this phone cannot open
 * the schedule and to ask Paul for a new link, and the service worker, reading that redirect
 * as a revocation, deleted the copy of her schedule and the door codes it had saved for a
 * house with no signal. Still closed rather than open: nothing is shown that the store has
 * not vouched for. A page that throws is answered with an error, which the worker answers
 * from the saved copy, and a route answers 503 through `holderForRoute` below.
 */
export async function currentHolder(): Promise<Holder | null> {
  const store = await cookies();
  const session = await readDeviceCookie(store.get(CLEANING_COOKIE)?.value);
  if (!session) return null;
  if (storeMode() === "none") return null;
  const record = await resolveDevice(session.person, session.device);
  if (!record) return null;
  return { person: session.person, device: session.device };
}

/** Whose phone this is, or the page that tells her to ask Paul. For pages. A store that did
 * not answer throws past this to src/app/cleaning/error.tsx. */
export async function requireHolder(): Promise<Holder> {
  const holder = await currentHolder();
  if (holder) return holder;
  redirect(CLEANING_NO_ACCESS);
}

/**
 * Whose phone this is, for a route handler: the holder, null for nobody's, or "unavailable"
 * when the store did not answer. A route answers the last with 503 rather than 401, so a
 * phone that was asked to try again is never told it has been signed out.
 */
export async function holderForRoute(): Promise<Holder | null | "unavailable"> {
  try {
    return await currentHolder();
  } catch {
    return "unavailable";
  }
}

/** The answer a route gives when the store did not answer: nothing was done, try again. */
export function storeUnavailable(): NextResponse {
  return NextResponse.json({ ok: false, reason: "unavailable" }, { status: 503 });
}

/** Whether her PIN has been given on this phone in the last few minutes. */
export async function pinGiven(holder: Holder): Promise<boolean> {
  const store = await cookies();
  const session = await readPinCookie(
    store.get(CLEANING_PIN_COOKIE)?.value,
    holder.person,
    holder.device,
  );
  return session !== null;
}
