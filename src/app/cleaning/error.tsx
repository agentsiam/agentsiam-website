"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_TEAM_LANG, asTeamLang, teamStrings, written } from "@/lib/cleaning/strings";

/**
 * What a cleaner's screen shows when the store did not answer.
 *
 * **It exists so that a blip is not mistaken for anything else.** Until 06/12/2026 a store
 * that did not answer for a second was read as a revoked phone, as a schedule with nothing in
 * it, or as a wrong PIN, depending on which read failed; each of those said something untrue,
 * and the first two were answered 200 or as a redirect the service worker acts on. A page
 * under /cleaning now throws when the store does not answer, Next renders this in its place,
 * and the answer is an error. public/cleaning-sw.js answers an error with the copy of that
 * page it saved last time, so on a phone that has opened the page before, this is never seen.
 *
 * **What it says is the app's sentence for a schedule it cannot show**, which is the nearest
 * thing the reviewed Thai has to "not now". A sentence of its own, saying the store did not
 * answer and to try again, needs Paul's Thai first; strings.ts says why nothing is shipped
 * in one language only.
 *
 * It tries again on its own every ten seconds while it is on screen, because the app is
 * installed to a home screen where there is no reload button, and a store that did not
 * answer usually answers the next time.
 */

/** How long to wait before asking again. Short enough that a blip clears while she looks,
 * long enough that a phone left open on this screen is a handful of requests a minute. */
const RETRY_MS = 10_000;

function nothingToWatch(): () => void {
  return () => {};
}

/** The language the root layout rendered this document in, which is her phone's choice. */
function pageLang(): string {
  return document.documentElement.lang;
}

function serverLang(): string {
  return DEFAULT_TEAM_LANG;
}

export default function CleaningError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const lang = asTeamLang(useSyncExternalStore(nothingToWatch, pageLang, serverLang));
  const t = teamStrings(lang ?? DEFAULT_TEAM_LANG);

  useEffect(() => {
    const timer = setTimeout(() => unstable_retry(), RETRY_MS);
    return () => clearTimeout(timer);
  }, [unstable_retry]);

  const said = written(t.noSchedule);
  return (
    <main>
      {said ? (
        <p
          role="status"
          className="mt-8 rounded-panel border border-hairline bg-surface p-5 text-[17px] leading-7 text-body"
        >
          {said}
        </p>
      ) : null}
    </main>
  );
}
