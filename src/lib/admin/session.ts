/**
 * Who is signed in to the admin, and nothing else.
 *
 * Everyone who signs in is an AS Admin: any AgentSiam colleague, as many as are listed. No
 * accounts, no database. A passphrase per person, held in the Vercel project's environment
 * variables, is exchanged for a signed cookie that lasts thirty days. The cookie carries the
 * name it was issued to, so every save in the admin records which colleague made it.
 *
 * This module uses Web Crypto and nothing from node:, so it would run on either runtime. The
 * proxy at src/proxy.ts imports it as well as the route handlers; since Next 16 the proxy runs
 * on Node too. Keep the store out of it all the same, so the proxy's first gate stays a cookie
 * read and nothing more.
 *
 * Fail closed, deliberately. Without ADMIN_COOKIE_SECRET nothing can be signed, so nobody
 * can sign in and every admin URL stays shut. An unconfigured admin is an inaccessible
 * admin, never an open one.
 *
 * A cookie is worth less than a signed name, because it can be copied. So each one carries an
 * id of its own, which a sign-out records as ended in the store (session-store.ts, checked
 * by currentSession), and a fingerprint of the passphrase it was issued against, so changing a
 * colleague's passphrase ends every session they have at the next deploy, as removing them
 * does. The fingerprint is an HMAC under the cookie secret: without the secret it says nothing
 * about the passphrase, not even enough to test a guess against.
 */

export const ADMIN_COOKIE = "as_admin";

/** Thirty days. Long enough that a phone does not ask every morning, short enough that a
 * stolen cookie is not a permanent key. */
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const SECRET = process.env.ADMIN_COOKIE_SECRET ?? "";

/** A name is written into commit messages and CSV history, so it is kept to letters,
 * spaces, apostrophes, dots and hyphens, and short. */
const NAME_PATTERN = /^[\p{L}][\p{L} .'-]{0,39}$/u;

/**
 * The colleagues, from ADMIN_PEOPLE: one JSON object of name to passphrase, such as
 * {"Paul": "...", "Nils": "...", "Ploy": "..."}. Adding a colleague is adding a key and
 * redeploying; removing one is deleting the key. JSON because a passphrase can hold any
 * character, so no separator is safe.
 *
 * Fail closed on a bad value: ADMIN_PEOPLE that is not a JSON object of strings contributes
 * nobody, and a name outside NAME_PATTERN is skipped. ADMIN_PEOPLE_ERROR says which, so the
 * sign-in page can tell whoever set it up.
 *
 * The reference is a literal process.env.ADMIN_PEOPLE. It had to be while the proxy ran on the
 * edge, where Next inlined process.env references at build time and a dynamic lookup resolved
 * to undefined; on Node either works, and the literal is kept.
 *
 * Trimmed at both ends, here and on the way in. Whitespace around a passphrase is never
 * part of it: a value pasted into the Vercel field can arrive with a newline, a phone
 * keyboard adds a space after a word, and a copied string carries whatever came with it.
 * None of those should shut a colleague out of a live admin, and the set of passphrases
 * that differ only by the space around them has one member.
 */
/**
 * What is wrong with a value that does not parse, without any of the value itself. The
 * engine's own message is never shown, because it quotes the text around the failure, and
 * that text is a passphrase. Only its character position is taken from it.
 */
function describeBadJson(raw: string, thrown: unknown): string {
  const facts: string[] = [];
  const first = raw.charAt(0);
  const last = raw.charAt(raw.length - 1);
  if (first !== "{") {
    facts.push("does not start with {");
  }
  if (last !== "}") facts.push("does not end with }");
  if (/[\u201c\u201d\u2018\u2019]/.test(raw)) facts.push("contains curly quotes");
  if (/\\/.test(raw)) facts.push("contains a backslash");
  const message = thrown instanceof Error ? thrown.message : "";
  const position = /position (\d+)/.exec(message);
  if (position) facts.push(`fails at character ${Number(position[1]) + 1}`);
  return facts.length > 0
    ? `ADMIN_PEOPLE is not valid JSON: ${facts.join(", ")}.`
    : "ADMIN_PEOPLE is not valid JSON.";
}

function readPeople(): { people: Array<{ who: string; passphrase: string }>; error: string | null } {
  const byName = new Map<string, string>();

  let error: string | null = null;
  const raw = (process.env.ADMIN_PEOPLE ?? "").trim();
  if (raw) {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw);
    } catch (thrown) {
      error = describeBadJson(raw, thrown);
    }
    if (!error && (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))) {
      error = "ADMIN_PEOPLE is not a JSON object of name to passphrase.";
    }
    if (!error) {
      const skipped: string[] = [];
      for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
        const who = name.trim();
        const passphrase = typeof value === "string" ? value.trim() : "";
        if (!NAME_PATTERN.test(who) || !passphrase) {
          skipped.push(who || "(empty name)");
          continue;
        }
        byName.set(who, passphrase);
      }
      if (skipped.length > 0) {
        error = `ADMIN_PEOPLE skipped ${skipped.length} entr${skipped.length === 1 ? "y" : "ies"} with a bad name or an empty passphrase.`;
      }
    }
  }

  return {
    people: [...byName].map(([who, passphrase]) => ({ who, passphrase })),
    error,
  };
}

const { people: PEOPLE, error: PEOPLE_ERROR } = readPeople();

/** Why part of ADMIN_PEOPLE was not used, or null. Says nothing about any value. */
export const ADMIN_PEOPLE_ERROR = PEOPLE_ERROR;

/** A secret shorter than this is a typo, not a secret. `openssl rand -base64 32` gives 44
 * characters. */
const MIN_SECRET_LENGTH = 32;

export const SESSION_SIGNING_READY = SECRET.length >= MIN_SECRET_LENGTH;

/** Sign-in is possible only when the secret can sign and at least one passphrase is set. */
export const ADMIN_CONFIGURED =
  SESSION_SIGNING_READY && PEOPLE.some((person) => person.passphrase.length > 0);

/** `sid` is the session's own id, which a sign-out ends. */
export type AdminSession = { who: string; expires: number; sid: string };

function encodeBase64Url(bytes: Uint8Array): string {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(value: string): Uint8Array {
  const standard = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = standard + "=".repeat((4 - (standard.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

async function signingKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

async function signature(payload: string): Promise<string> {
  const signed = await crypto.subtle.sign(
    "HMAC",
    await signingKey(),
    new TextEncoder().encode(payload),
  );
  return encodeBase64Url(new Uint8Array(signed));
}

/** Compares in time that does not depend on where the first difference is. The strings here
 * are short and attacker-supplied, so the cheap `===` would leak their shape. */
function sameString(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/** The name the passphrase belongs to, or null. Every passphrase is checked even after one
 * matches, so a wrong guess takes the same time whichever person it was aimed at. A
 * passphrase two colleagues share signs in neither of them, because the admin could not say
 * which one made a change. */
export function whoSignedIn(passphrase: string): string | null {
  const typed = passphrase.trim();
  let matched: string | null = null;
  let matches = 0;
  for (const person of PEOPLE) {
    if (person.passphrase.length > 0 && sameString(person.passphrase, typed)) {
      matched = person.who;
      matches += 1;
    }
  }
  return matches === 1 ? matched : null;
}

/** The fingerprint of the passphrase `who` signs in with now, or null when they have none.
 * Domain-separated from the cookie signature by its prefix: a cookie payload is base64url and
 * can never contain the NUL that starts this one. */
async function passphraseFingerprint(who: string): Promise<string | null> {
  const person = PEOPLE.find((item) => item.who === who);
  if (!person || !person.passphrase) return null;
  return signature(`\u0000passphrase\u0000${who}\u0000${person.passphrase}`);
}

function newSessionId(): string {
  return encodeBase64Url(crypto.getRandomValues(new Uint8Array(16)));
}

export async function issueSession(who: string): Promise<string> {
  const pf = await passphraseFingerprint(who);
  if (!pf) throw new Error("There is no passphrase to issue a session against.");
  const payload = encodeBase64Url(
    new TextEncoder().encode(
      JSON.stringify({ who, expires: Date.now() + ADMIN_COOKIE_MAX_AGE * 1000, sid: newSessionId(), pf }),
    ),
  );
  return `${payload}.${await signature(payload)}`;
}

/**
 * The session a cookie carries, or null for anything that is not a live, correctly signed
 * one. Null is the only failure: a malformed cookie, a forged signature and an expired
 * session are the same answer to the caller, which is no.
 *
 * Whether the session was signed out is not known here, because that is in the store, which
 * the proxy does not read. currentSession in guard.ts asks.
 */
export async function readSession(token: string | undefined): Promise<AdminSession | null> {
  if (!token || !SESSION_SIGNING_READY) return null;
  const [payload, provided] = token.split(".");
  if (!payload || !provided) return null;
  if (!sameString(await signature(payload), provided)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload))) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const { who, expires, sid, pf } = parsed as { who?: unknown; expires?: unknown; sid?: unknown; pf?: unknown };
    if (typeof who !== "string" || typeof expires !== "number") return null;
    // A cookie from before sessions had ids cannot be signed out, so it is not honoured: the
    // colleague signs in once more and gets one that can.
    if (typeof sid !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(sid) || typeof pf !== "string") return null;
    if (expires < Date.now()) return null;
    // A name taken out of ADMIN_PEOPLE ends that colleague's session at the next redeploy,
    // rather than when the cookie would have expired, and so does a changed passphrase.
    const current = await passphraseFingerprint(who);
    if (!current || !sameString(current, pf)) return null;
    return { who, expires, sid };
  } catch {
    return null;
  }
}
