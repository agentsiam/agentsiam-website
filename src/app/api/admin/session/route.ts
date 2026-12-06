import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_CONFIGURED,
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  issueSession,
  readSession,
  whoSignedIn,
} from "@/lib/admin/session";
import {
  clearWrongPassphrases,
  countWrongPassphrase,
  endSession,
  SESSION_STORE_READY,
  signInAddress,
  signInBlocked,
} from "@/lib/admin/session-store";

// Node runtime, like the other POST routes on this site.
export const runtime = "nodejs";

/**
 * Signing in and out of the renter shortlist admin.
 *
 * POST takes a passphrase and sets the cookie. DELETE ends the session: it records the
 * session as ended in the store, so a copy of the cookie stops working as well, and clears the
 * cookie. There is nothing to register, nothing to reset and no account: the passphrases live
 * in the Vercel project's environment variables, and rotating one means editing a variable and
 * redeploying, which also ends every session issued against the old one.
 *
 * Ten wrong passphrases from one address in ten minutes, then a wait. Counted in the shared
 * store, so the limit holds across instances, and only wrong passphrases count: a colleague
 * signing in on every device they own is never the one locked out. The address is the client's
 * as the platform reports it; session-store.ts says what that means off Vercel. What actually
 * protects a passphrase is still its length.
 */

export async function POST(request: Request) {
  if (!ADMIN_CONFIGURED) {
    return NextResponse.json(
      { error: "This admin has no passphrases set, so nobody can sign in." },
      { status: 503 },
    );
  }

  const address = signInAddress(request);
  if (await signInBlocked(address)) {
    return NextResponse.json(
      { error: "Too many wrong passphrases from this connection. Wait ten minutes, then try again." },
      { status: 429 },
    );
  }

  // JSON that parses to null, a number or a list is malformed too: reading a field off null
  // threw, and the person saw an empty server error.
  const parsed: unknown = await request.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  const body = parsed as { passphrase?: unknown };

  const passphrase = typeof body.passphrase === "string" ? body.passphrase : "";
  const who = whoSignedIn(passphrase);
  if (!who) {
    await countWrongPassphrase(address);
    return NextResponse.json({ error: "That passphrase is not right." }, { status: 401 });
  }
  await clearWrongPassphrases(address);

  const store = await cookies();
  store.set(ADMIN_COOKIE, await issueSession(who), {
    httpOnly: true,
    sameSite: "lax",
    // Off in development only, because a secure cookie is dropped over plain http and
    // `npm run dev` serves plain http.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE,
  });

  return NextResponse.json({ who });
}

export async function DELETE() {
  const store = await cookies();
  const session = await readSession(store.get(ADMIN_COOKIE)?.value);
  store.delete(ADMIN_COOKIE);
  if (!session || !SESSION_STORE_READY) return NextResponse.json({ ok: true });
  if (await endSession(session.sid, session.expires)) return NextResponse.json({ ok: true });
  // Signed out here, since the cookie is gone, but a copy of it elsewhere would still work.
  return NextResponse.json(
    {
      error:
        "Signed out in this browser, but the store did not answer, so a copy of this session elsewhere stays signed in until it expires. Sign in and out again in a minute.",
    },
    { status: 503 },
  );
}
