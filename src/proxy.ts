import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALES } from "@/i18n/config";
import { ADMIN_COOKIE, readSession } from "@/lib/admin/session";
import { ADMIN_ROOT, ADMIN_SIGN_IN } from "@/lib/admin/routes";
import {
  CLEANING_COOKIE,
  CLEANING_PIN_COOKIE,
  readDeviceCookie,
  readPinCookie,
} from "@/lib/cleaning/session";
import {
  CLEANING_ENROL,
  CLEANING_GATE_HEADER,
  CLEANING_NEW,
  CLEANING_NO_ACCESS,
  CLEANING_ROOT,
  CLEANING_SCHEDULE,
} from "@/lib/cleaning/routes";

// `proxy` is Next 16's rename of `middleware`. Same file position, same API.
//
// Every page lives under src/app/[locale], but English has to stay on the bare path so the
// URLs already published (/how-it-works, /lotushouse) do not change. Two rules do that:
//
//   /how-it-works     -> rewritten to /en/how-it-works   (URL bar unchanged)
//   /en/how-it-works  -> redirected to /how-it-works     (one canonical URL, not two)
//   /th/how-it-works  -> passed through untouched
//
// Deliberately no Accept-Language redirect. A visitor who follows a link to an English
// page should land on that page; a browser language header is a weaker signal than the URL
// someone chose, and auto-redirecting breaks shared links and confuses crawlers.
//
// /admin is the exception to all of it. It is not localised, so it is answered before the
// locale rules and never rewritten, and it is the one part of the site that refuses a
// visitor who is not signed in.
//
// /cleaning is the second exception, for the same reasons. It is the cleaning team's
// schedule app: not localised, because the language is a roster fact carried by each
// person's own published document, and shut to a phone with no enrolled device cookie. It
// answers on this one host and at this one prefix. There is deliberately no subdomain for
// it; the README section on that app says why, and nothing here reads a host.

const PREFIXED = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

/**
 * The cleaning team's app: the first gate in front of three phones and a door code.
 *
 * It reads the cookie's signature and nothing else, which is all an edge check should do.
 * Every page and every /api/cleaning route then checks again for itself, and that second
 * check is the one that counts: revocation is a store lookup, the edge does not reach the
 * store, and a cookie Paul has revoked still carries a valid signature.
 *
 * Two paths answer without a cookie, and only two. The enrolment link, because it is how a
 * phone gets a cookie in the first place, and the page that says to ask Paul for a new
 * link, because that is the whole of the recovery flow.
 */
async function cleaning(request: NextRequest, pathname: string) {
  if (pathname === CLEANING_NO_ACCESS) return NextResponse.next();
  if (pathname === CLEANING_ENROL || pathname.startsWith(`${CLEANING_ENROL}/`)) {
    return NextResponse.next();
  }

  const session = await readDeviceCookie(request.cookies.get(CLEANING_COOKIE)?.value);
  if (session) {
    const response = NextResponse.next();

    // One path turns on whether her PIN is live, so it is read only there. **No door code
    // passes through here any more**: since 17/11/2026 the codes are data from
    // /api/cleaning/codes, which sets its own no-store and its own deadline, because a
    // route handler can set a header and a server component cannot. That is the whole of
    // what this branch used to be for.
    const pin =
      pathname === CLEANING_SCHEDULE
        ? await readPinCookie(
            request.cookies.get(CLEANING_PIN_COOKIE)?.value,
            session.person,
            session.device,
          )
        : null;

    // The schedule URL answers with the PIN gate to a phone that has not given it, and the
    // service worker saves every schedule that loads. Marked so the worker can tell the
    // two apart, because one save of the gate would overwrite the saved schedule she needs
    // when the house has no signal. A hint about storage, never the gate itself: the gate
    // is the pinGiven check inside the page, which also knows about revocation.
    //
    // The new-work screen is marked for a related reason of its own: it is a prompt about this
    // moment, it stops existing the instant she has answered everything on it, and a saved
    // copy would be a screen asking her to accept cleans she accepted last week. It is served
    // and never kept.
    if ((pathname === CLEANING_SCHEDULE && !pin) || pathname === CLEANING_NEW) {
      response.headers.set(CLEANING_GATE_HEADER, "1");
    }

    return response;
  }

  // No "next" parameter and no sign-in form to carry it to. A phone with no working cookie
  // has exactly one thing to do, which is ask Paul in LINE for a new link.
  const url = request.nextUrl.clone();
  url.pathname = CLEANING_NO_ACCESS;
  url.search = "";
  return NextResponse.redirect(url);
}

/** The admin's API. Not in routes.ts, which holds page paths. */
const ADMIN_API = "/api/admin";

/** Methods that change nothing, which a page on another site may cause freely. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Every write to the admin's API passes here first, whichever route it is for, and is refused
 * unless it comes from a page of this same site. The session cookie is SameSite=Lax, which
 * keeps it off a post from another site but not off one from a subdomain: to the browser,
 * anything under agentsiam.com is the same site. Each route still checks the session itself;
 * this is the one place that checks where the request came from, so a new route cannot forget.
 *
 * Browsers say where a request came from in Sec-Fetch-Site, and only same-origin, or none for
 * one the person started themselves, is let through. A browser too old to send it sends
 * Origin, which has to name this host, as the platform reports it. A request with neither is
 * not from a browser page, so it carries no cookie a page could borrow, and is let through to
 * the route's own session check.
 */
function adminApi(request: NextRequest) {
  if (SAFE_METHODS.has(request.method)) return NextResponse.next();
  const site = request.headers.get("sec-fetch-site");
  if (site !== null) return site === "same-origin" || site === "none" ? NextResponse.next() : refuseCrossSite();
  const origin = request.headers.get("origin");
  if (origin === null) return NextResponse.next();
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  let from = "";
  try {
    from = new URL(origin).host;
  } catch {
    from = "";
  }
  return from !== "" && from.toLowerCase() === host.toLowerCase() ? NextResponse.next() : refuseCrossSite();
}

function refuseCrossSite() {
  return NextResponse.json(
    { error: "The admin only takes changes from its own pages. Open the admin itself and try again there." },
    { status: 403 },
  );
}

/**
 * The admin's first gate. It reads the cookie and nothing else, which is all an edge check
 * should do, so every admin page and every /api/admin route verifies the session again for
 * itself. This one exists so a signed-out visitor never reaches a page at all, and so the
 * locale rewrite below never touches /admin: without this branch, /admin would be rewritten
 * to /en/admin, which nothing serves.
 */
async function admin(request: NextRequest, pathname: string) {
  if (pathname === ADMIN_SIGN_IN) return NextResponse.next();

  const session = await readSession(request.cookies.get(ADMIN_COOKIE)?.value);
  if (session) return NextResponse.next();

  // Sent back to where they were going, once they are in. Nothing else is carried: the
  // original query string could hold anything, and the sign-in page only honours a path
  // inside /admin anyway.
  const url = request.nextUrl.clone();
  url.pathname = ADMIN_SIGN_IN;
  url.search = "";
  if (pathname !== ADMIN_ROOT) url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === ADMIN_API || pathname.startsWith(`${ADMIN_API}/`)) return adminApi(request);

  if (pathname === ADMIN_ROOT || pathname.startsWith(`${ADMIN_ROOT}/`)) {
    return admin(request, pathname);
  }

  if (pathname === CLEANING_ROOT || pathname.startsWith(`${CLEANING_ROOT}/`)) {
    return cleaning(request, pathname);
  }

  // /en/... is the internal shape, never the public one.
  if (pathname === `/${DEFAULT_LOCALE}` || pathname.startsWith(`/${DEFAULT_LOCALE}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(`/${DEFAULT_LOCALE}`.length) || "/";
    return NextResponse.redirect(url, 308);
  }

  if (PREFIXED.some((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except the API, Next's own assets, and files in public/ (anything with a
  // dot in the last segment). Without this the rewrite would mangle asset URLs.
  //
  // `opengraph-image` is listed explicitly because it is the one metadata route with no
  // dot in it: robots.txt, sitemap.xml and favicon.ico are caught by the dot rule, but
  // /opengraph-image was being rewritten to /en/opengraph-image, which nothing serves.
  // That 404'd the og:image and twitter:image on every page in every language -- every
  // share card on the site was broken, silently, because nothing on the site links to it.
  //
  // The admin's API is the one part of /api that comes through, so that every write to it is
  // checked for where it came from in one place. See adminApi above.
  matcher: ["/((?!api|_next/static|_next/image|opengraph-image|.*\\..*).*)", "/api/admin/:path*"],
};
