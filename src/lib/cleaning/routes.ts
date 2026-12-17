/**
 * The cleaning team app's own URLs, written once.
 *
 * Separate from src/lib/site.ts for the same reason the admin's routes are: that list feeds
 * the sitemap, and nothing here should ever be advertised to a crawler. Separate from
 * src/lib/admin/routes.ts because this is a different subtree with a different sign-in and
 * a different set of readers.
 *
 * Everything under CLEANING_ROOT is one route group with one root layout, so these paths
 * are also the shape src/proxy.ts matches on.
 */

import { PHOTO_PREFIX } from "./comment-shape";

export const CLEANING_ROOT = "/cleaning";

/**
 * Her schedule, behind her PIN.
 *
 * Since 17/11/2026 this one URL answers with two different documents: the PIN gate to a
 * phone that has not given it, and her schedule to one that has. That is the whole reason
 * CLEANING_GATE_HEADER below exists.
 */
export const CLEANING_SCHEDULE = CLEANING_ROOT;

/**
 * The new work, and the one screen in this app she cannot walk past.
 *
 * Paul, 18/11/2026: the accept screen has to be a different screen from the calendar and the
 * list, because that is what makes her answer everything new before she goes into her
 * schedule. So this is a screen of its own and the schedule, the day and the month grid all
 * send her here while anything ahead of her is unanswered. It sends her back to the schedule
 * the moment nothing is, so it is never an empty screen and never a stop she has to dismiss.
 *
 * **Only cleans from today onwards hold her here.** A clean last Tuesday that nobody ever
 * answered is a fact about last week, and gating on it would lock her out of her own schedule
 * for good.
 *
 * It carries the gate header, so the service worker serves it and saves nothing: this is a
 * prompt about a moment and not a schedule to read at a gate with no signal. src/proxy.ts sets
 * it and CLEANING_GATE_HEADER below says why that layer.
 */
export const CLEANING_NEW = `${CLEANING_ROOT}/new`;

/**
 * One job: the house, the line, the address, the codes on the day, and the thread.
 *
 * New with more than one property, and the screen the comparable products all have and we
 * did not. With one house every question but "when" was answered by there being only one
 * house; with two, "which one and where" is the question, and it needs somewhere to live.
 */
export const CLEANING_JOB = `${CLEANING_ROOT}/job`;

export function cleaningJobPath(slug: string): string {
  return `${CLEANING_JOB}/${slug}`;
}

/**
 * One day, and everything it asks of her.
 *
 * Reached by tapping a date on the month grid, which until 17/11/2026 was a picture: it
 * showed her which days were busy and gave her no way to ask what was on them. Paul asked
 * for the tap, and the screen behind it is the one the research called for and we had not
 * built, because with two houses the question a day raises is what it holds and in what
 * order.
 *
 * The date is in the path and is a calendar date, which is the one kind of date this app is
 * allowed to handle, because it sorts and compares rather than reads.
 */
export const CLEANING_DAY = `${CLEANING_ROOT}/day`;

export function cleaningDayPath(date: string): string {
  return `${CLEANING_DAY}/${date}`;
}

/** What a phone with no working device cookie is shown: ask Paul for a new link, and
 * nothing else. There is no sign-in form here and no recovery flow, by design. */
export const CLEANING_NO_ACCESS = `${CLEANING_ROOT}/no-access`;

/** The enrolment link Paul sends in LINE. Answers without a cookie, which is the point. */
export const CLEANING_ENROL = `${CLEANING_ROOT}/enrol`;

export function cleaningEnrolPath(token: string): string {
  return `${CLEANING_ENROL}/${token}`;
}

/** The API routes the app talks to. The comment one is the only place anybody on the team
 * sends words rather than a fact about their own phone, and the codes one is the only path
 * under /api/ that the service worker is allowed to keep. */
export const CLEANING_API_ENROL = "/api/cleaning/enrol";
export const CLEANING_API_PIN = "/api/cleaning/pin";
export const CLEANING_API_SEEN = "/api/cleaning/seen";

/** Where she takes a clean on. Separate from the comment route because a comment is words
 * about a clean and this is her answer to being given one. */
export const CLEANING_API_ACCEPT = "/api/cleaning/accept";

/**
 * The switch between Thai and English, which is a form post and not a link.
 *
 * A post rather than a `?lang=` on the page itself, because the service worker keeps every
 * schedule that loads and a cache is keyed on the URL: a language in the query string would
 * mean two saved copies of one schedule, and a phone offline would open whichever of them it
 * happened to save. Everything under /api/ is a path the worker never keeps, so the switch
 * leaves no copy of anything, and what comes back is an ordinary redirect to the page she was
 * already on.
 */
export const CLEANING_API_LANG = "/api/cleaning/lang";

/**
 * One job's door codes, as data.
 *
 * There is no codes page any more. Paul, 17/11/2026: the code shows inside the schedule
 * without opening a new page, and only for her assigned cleaning day at that house. It is
 * fetched rather than rendered because the page it appears on is one the service worker
 * saves without a deadline, and a door code in that copy would still be there next week.
 * This answer carries its own deadline instead, and the worker keeps this one path and no
 * other under /api/.
 */
export const CLEANING_API_CODES = "/api/cleaning/codes";
/** She says she knows a clean she had accepted is cancelled. */
export const CLEANING_API_CANCELLED = "/api/cleaning/cancelled";
export const CLEANING_API_COMMENT = "/api/cleaning/comment";

/** Where a photograph goes before the comment that carries it. Two requests rather than
 * one, so a comment that fails does not take the upload with it, and so neither route has
 * to parse multipart. */
export const CLEANING_API_PHOTO = "/api/cleaning/photo";

/**
 * The URL that streams one stored photograph, which is the only way to see one.
 *
 * The store is private, so there is no link to put in an `img` and nothing with an expiry
 * to keep fresh. A comment holds the blob's pathname and a screen asks this route for it,
 * on this origin, with her cookies on the request, behind the same gates as her schedule.
 *
 * **The prefix is dropped on the way out and put back on the way in.** What travels is the
 * date and the name, so a request cannot point at a blob outside this app's own prefix even
 * if the store holds one. The segments are escaped because a pathname is not ours to trust
 * once it has been to a client and back, although nothing this app writes needs escaping.
 */
export function cleaningPhotoSrc(path: string): string {
  const inside = path.startsWith(PHOTO_PREFIX) ? path.slice(PHOTO_PREFIX.length) : path;
  const parts = inside.split("/").map((part) => encodeURIComponent(part));
  return `${CLEANING_API_PHOTO}/${parts.join("/")}`;
}

/** Paul's board of the next two weeks: every clean, who is on it and how each of them has
 * answered, with whatever is waiting on him at the top. Never a door code. */
export const ADMIN_CLEANING = "/admin/cleaning";

/** The team's phones, PINs and enrolment links: device bookkeeping, kept off the board so the
 * screen he opens every day shows only the work. A static segment, so it wins over the
 * person route beside it, and a person keyed `team` could never have a messages page. */
export const ADMIN_CLEANING_TEAM = `${ADMIN_CLEANING}/team`;

/**
 * One clean, from Paul's end: everyone on it, the photographs of the work, and the box the
 * payment slip goes in.
 *
 * Paul, 15/12/2026: paying for a clean meant three screens. The board says a clean happened
 * and links to a person; her page lists every job she has ever had, newest first, and the
 * photographs and the payslip box are somewhere down it; and the laundry on the same
 * turnover is a different person's page again. The two things he does before paying, look
 * at the work and send the slip, were never on one screen.
 *
 * **Keyed on the slug, not on a person**, which is what lets one screen hold both halves of
 * a turnover: the cleaner and the laundry share the slug, the thread and the ledger row. It
 * is the same grouping the board's cards already use.
 *
 * A static segment, so it wins over the person route beside it, exactly as `team` does, and
 * a person keyed `job` could never have a messages page.
 */
export const ADMIN_CLEANING_JOB = `${ADMIN_CLEANING}/job`;

export function adminCleaningJobPath(slug: string): string {
  return `${ADMIN_CLEANING_JOB}/${slug}`;
}

/** One person's cleans and the conversation about each, which is Paul's end of the thread
 * her job screen shows. Its own screen rather than a section of the phones screen, which
 * deliberately carries no schedule at all. */
export function adminCleaningPersonPath(person: string): string {
  return `${ADMIN_CLEANING}/${person}`;
}
export const ADMIN_API_CLEANING = "/api/admin/cleaning";

/** Airport pickups and drop-offs still ahead, read off the invoices. The admin alone has it: a
 * driver is booked each time and never opens this app. A static segment, like `team`. */
export const ADMIN_CLEANING_TRANSFERS = `${ADMIN_CLEANING}/transfers`;
export const ADMIN_API_TRANSFERS = "/api/admin/transfers";

/** Where Paul's photograph of a payment goes, before the comment that carries it. Her
 * photographs go to CLEANING_API_PHOTO; the store and the month are the same, and what is
 * checked before the upload is not. */
export const ADMIN_API_CLEANING_PHOTO = "/api/admin/cleaning/photo";

/**
 * The service worker and the manifest, both static files in public/.
 *
 * The worker is served from the root rather than from inside /cleaning because a worker's
 * maximum scope is the directory it is served from: at the root it can claim the /cleaning
 * scope with no Service-Worker-Allowed header, and at /cleaning/sw.js it could not claim
 * /cleaning itself, only /cleaning/.
 */
export const CLEANING_SERVICE_WORKER = "/cleaning-sw.js";
export const CLEANING_MANIFEST = "/cleaning/manifest.webmanifest";

/**
 * The header that tells the service worker it is looking at the PIN gate and not a
 * schedule, so that it serves the page and saves nothing.
 *
 * It exists because CLEANING_SCHEDULE is one URL serving two documents. The worker saves
 * every schedule that loads, which is what lets her read one at a gate with no signal, and
 * a cache is keyed on the URL alone. Without this, one load of the gate replaces the saved
 * schedule with a PIN form, and the next time she has no signal the phone shows her a form
 * whose submit cannot reach the network: the thing the worker exists for becomes the one
 * thing it cannot do.
 *
 * Set in src/proxy.ts, which is the only layer here that can set a header, because a server
 * component cannot. **It is a hint about storage and never the gate.** The gate is the
 * pinGiven check inside the page, which also knows about revocation; if this header were
 * wrong in either direction the cost would be a stale cache entry or a missed one, never a
 * door code on a screen.
 *
 * public/cleaning-sw.js carries the same string as a literal, because a static file in
 * public/ cannot import from src/. It is the second value that file duplicates, after
 * /cleaning itself, and both are commented there.
 */
export const CLEANING_GATE_HEADER = "X-Cleaning-Gate";

/**
 * The header that tells the service worker it may keep this door code page, and the moment
 * its copy stops being allowed.
 *
 * It carries an absolute deadline in epoch milliseconds, never a flag, because the phone
 * checking it may have been offline for days and a flag would mean "keep this forever". The
 * number is codesKeepUntil in src/lib/cleaning/session.ts, which is the shorter of her
 * remaining PIN session and seven days, and that file carries the reasoning for both.
 *
 * **A codes response that arrives without this header is served and never saved**, the same
 * way the PIN gate is, so a copy fetched by anything that did not come through src/proxy.ts
 * is not written down. The worker is the only cache allowed to hold these at all: the page
 * still answers no-store, so the browser's own HTTP cache and anything in between still may
 * not keep them, and the one copy that exists is under this app's control, with a deadline
 * on it and a wipe that fires the moment a phone is revoked.
 *
 * public/cleaning-sw.js carries the same string as a literal, for the reason given above
 * CLEANING_GATE_HEADER: a static file in public/ cannot import from src/. Changing one
 * means changing both.
 */
export const CLEANING_KEEP_HEADER = "X-Cleaning-Keep-Until";
