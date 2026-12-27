"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ADDED_PARAM, SAVED_ID, SAVED_PARAM } from "@/lib/admin/saved";

/**
 * "Saved L-0003." at the foot of the screen for a few seconds after a save lands, then gone.
 *
 * The notice is read from the address, and taking the parameter out of the address after five
 * seconds is what takes the notice away, so a reload after that does not say it again. Shown
 * only once the page is running in the browser, so it arrives as a change to a live region and
 * a screen reader announces it. It sits above the form's own save bar and takes no clicks.
 */

const never = () => () => {};

/**
 * Takes the last save's notice away at once, for a form that is about to save again without
 * leaving the page: the next save then says so afresh, for its own five seconds.
 */
export function clearSavedNotice(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(SAVED_PARAM) && !url.searchParams.has(ADDED_PARAM)) return;
  url.searchParams.delete(SAVED_PARAM);
  url.searchParams.delete(ADDED_PARAM);
  // No state of our own. Next.js keeps its router in step with a replaceState from the
  // page and copies its own history state in, but it treats a call that already carries
  // that state as one of its own and skips both: passing `window.history.state` here
  // changed the address and left the notice reading the old one, on screen for good.
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function SavedNotice() {
  const params = useSearchParams();
  const saved = params.get(SAVED_PARAM);
  const id = saved ?? params.get(ADDED_PARAM);
  const valid = id !== null && SAVED_ID.test(id);
  const inBrowser = useSyncExternalStore(never, () => true, () => false);

  useEffect(() => {
    if (id === null) return;
    const timer = window.setTimeout(clearSavedNotice, valid ? 5000 : 0);
    return () => window.clearTimeout(timer);
  }, [id, valid]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4">
      {inBrowser && valid ? (
        <p className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg shadow-lg">
          {saved ? `Saved ${id}.` : `Added ${id}.`}
        </p>
      ) : null}
    </div>
  );
}
