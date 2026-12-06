/**
 * The check every admin page and every admin route handler makes for itself.
 *
 * src/proxy.ts already turns a signed-out visitor away before any page runs, but that check
 * reads a cookie and cannot be the only thing standing between a URL and the document store.
 * Next's own guidance is that the proxy is an optimistic filter and the real check belongs
 * where the data is read. So both exist, and this is the one that counts.
 *
 * Node side only: it reaches for next/headers.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, readSession, type AdminSession } from "./session";
import { sessionEnded } from "./session-store";
import { ADMIN_ROOT, ADMIN_SIGN_IN } from "./routes";

/** The session, or a redirect to sign-in. For pages. */
export async function requireSession(nextPath?: string): Promise<AdminSession> {
  const session = await currentSession();
  if (session) return session;
  const target = nextPath && nextPath.startsWith(ADMIN_ROOT) ? nextPath : "";
  redirect(target ? `${ADMIN_SIGN_IN}?next=${encodeURIComponent(target)}` : ADMIN_SIGN_IN);
}

/** The session, or null. For route handlers, which answer 401 rather than redirect. A
 * correctly signed cookie for a session that was signed out is null too, wherever it is used
 * from: this is where the store is asked, because the proxy cannot ask it. */
export async function currentSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const session = await readSession(store.get(ADMIN_COOKIE)?.value);
  if (!session) return null;
  return (await sessionEnded(session.sid)) ? null : session;
}

/** Where a path really goes is read the way a browser reads it, against a placeholder origin
 * nothing can share. */
const PLACEHOLDER = "http://admin.invalid";

/**
 * Only a path inside the admin is ever followed after sign-in, so a crafted `next` cannot
 * turn the sign-in form into an open redirect, or into a way off the admin on this site.
 *
 * The path is resolved before it is judged. `/admin/../` starts with /admin and is the home
 * page once a browser has read it, and the dot segments can be percent-encoded too, which
 * the browser decodes as well; an encoded slash or backslash is refused outright, because
 * what a server makes of one is its own business. Anything with a control character or a
 * backslash goes to the admin's front page: a line break in a redirect is a server error at
 * best and a forged header at worst.
 */
export function safeNext(value: string | undefined): string {
  if (!value) return ADMIN_ROOT;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return ADMIN_ROOT;
  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER);
  } catch {
    return ADMIN_ROOT;
  }
  if (url.origin !== PLACEHOLDER) return ADMIN_ROOT;
  const path = url.pathname;
  if (path !== ADMIN_ROOT && !path.startsWith(`${ADMIN_ROOT}/`)) return ADMIN_ROOT;
  if (/%(?:2f|5c|2e)/i.test(path)) return ADMIN_ROOT;
  return `${path}${url.search}`;
}
