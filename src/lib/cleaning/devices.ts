/**
 * Enrolled phones, enrolment links, and the PIN in front of the door codes.
 *
 * Everything here is the Node half of the sign-in: it reaches the store, which the edge
 * never does. src/lib/cleaning/session.ts holds the cookie half and runs in both runtimes.
 *
 * The shape, which follows the gate-and-door asymmetry the team already lives with:
 *
 *   enrolment    a link Paul sends in LINE, opened with her PIN. Every browser she opens it
 *                in gets its own record. Without the PIN the link is worth nothing.
 *   schedule     the device cookie resolving against a device record. No PIN.
 *   codes        the same, plus her PIN, checked against a counter in the shared store.
 *   revocation   Paul deletes the device record. The cookie stops resolving at once and no
 *                door is reprogrammed, which is the whole point of doing it this way.
 *
 * There is no recovery flow and that is the feature, not an omission. A lost phone is
 * re-enrolled by Paul sending a new link. Nothing here mails or texts a way back in.
 *
 * **A phone is not a device record and one person holds several.** A record is one browser's
 * cookie jar, so the same handset in LINE's in-app browser and in its own browser is two of
 * them, revoked separately. Nothing here caps the number, and `label` exists because nothing
 * else on the record tells them apart.
 *
 * **The link is not the secret any more, her PIN is.** That is the change of 20/11/2026 and
 * everything above follows from it. A single-use link had to die on its first open because
 * possession of it was the whole proof, which meant it enrolled whichever browser she
 * happened to tap it in and left the other one at a PIN gate with no cookie behind it,
 * looking spent. Now the same link opens any browser she has and five wrong PINs kill it.
 */

import { cleanDeviceLabel } from "./device-shape";
import {
  CLEANING_COOKIE_MAX_AGE,
  DEVICE_ID,
  PERSON_KEY,
  mintDeviceId,
  mintEnrolToken,
} from "./session";
import {
  DEVICE_INDEX_PREFIX,
  del,
  deviceIndexKey,
  deviceKey,
  enrolFailKey,
  enrolKey,
  get,
  getJson,
  incr,
  keysUnder,
  pinFailKey,
  pinKey,
  set,
  setIfPresent,
  withLock,
} from "./store";

/**
 * How long an enrolment link lives. Thirty days, which was a week until 20/11/2026.
 *
 * It is a window now rather than slack, because the link is the thing she opens on each new
 * browser instead of once: LINE's browser today, her own browser when she gets to it, a
 * replacement phone the week after. A week meant Paul minting another link for every one of
 * those. Thirty days is the PIN session's own length, which is the other number she lives
 * with, and it still dies on its own, so a link in a LINE thread is not there for ever.
 */
export const ENROL_TOKEN_TTL = 60 * 60 * 24 * 30;

/** Wrong PINs allowed on one phone before it stops answering, and for how long. A four or
 * six digit PIN has almost no entropy, so the counter is what protects the codes and not
 * the hash. It lives in the shared store for exactly that reason. */
export const PIN_MAX_FAILURES = 5;
export const PIN_LOCK_SECONDS = 60 * 15;

/** Wrong PINs allowed against one enrolment link before the link itself is deleted. The
 * same five a phone gets, and a dead link rather than a locked one, for the reasons in
 * spendEnrolToken. */
export const ENROL_MAX_FAILURES = 5;

/** PBKDF2 rounds. The PIN is short, so this buys little against a stolen store and is
 * still worth having: nothing here ever holds a PIN that can be read back. */
const PIN_ITERATIONS = 120_000;

/** A device record outlives its cookie by a month, so a phone that has been away longer
 * than the cookie lasts does not leave a record Paul has to tidy up by hand. */
const DEVICE_TTL = CLEANING_COOKIE_MAX_AGE + 60 * 60 * 24 * 30;

/** lastSeen is refreshed at most this often, so reading a schedule is not a write on every
 * open. An hour is plenty for telling Paul which phone is in use. */
const LAST_SEEN_REFRESH_MS = 60 * 60 * 1000;

export type DeviceRecord = {
  person: string;
  /** ISO. When this phone was enrolled. */
  enrolledAt: string;
  /** ISO. Roughly when it last opened the app, within an hour. */
  lastSeenAt: string;
  /**
   * What the user agent said at enrolment, truncated. The fallback for telling two
   * enrolments apart and a poor one, because two browsers on one handset differ by a
   * version string in the middle of a line nobody reads at a glance. It is a bookkeeping
   * note, never an identity check: a cookie resolves because the record exists, not
   * because the agent still matches.
   */
  agent?: string;
  /**
   * Paul's own word for this enrolment, typed on his screen and shown in front of the
   * agent string.
   *
   * One person holds as many of these as she has browsers, and they are not always as many
   * phones: LINE's in-app browser and the phone's own browser are separate cookie jars, so
   * the same handset enrolled in both is two records with near-identical agents. Which of
   * them he is revoking has to be answerable before he presses the button.
   */
  label?: string;
};

type EnrolRecord = { person: string; createdAt: string };
type PinRecord = { salt: string; hash: string; iterations: number; setAt: string };

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- *
 * Enrolment
 * -------------------------------------------------------------------------- */

/** Mint a link for one person. Returns the token; the path is built by the caller so this
 * module needs no opinion about URLs. */
export async function createEnrolToken(person: string): Promise<string> {
  if (!PERSON_KEY.test(person)) throw new Error("Not a roster key.");
  const token = mintEnrolToken();
  const record: EnrolRecord = { person, createdAt: new Date().toISOString() };
  await set(enrolKey(token), JSON.stringify(record), ENROL_TOKEN_TTL);
  return token;
}

/** Who a link is for, without spending it, so the page the link opens can greet her by
 * name before she taps anything. */
export async function peekEnrolToken(token: string): Promise<string | null> {
  if (!token || token.length > 128) return null;
  return parse<EnrolRecord>(await get(enrolKey(token)))?.person ?? null;
}

/** What came of offering a link and a PIN. Four answers, because three of them need
 * different words on her screen: try again, ask Paul to set your code, ask Paul for a new
 * link. */
export type EnrolSpend =
  | { state: "ok"; person: string; device: string }
  | { state: "wrong" }
  | { state: "unset" }
  | { state: "dead" };

/**
 * Enrol this browser, against a link and her PIN.
 *
 * **A link is not single-use, since 20/11/2026.** What it binds is one browser's cookie jar
 * and one woman has several, so a link that died on its first open enrolled her wherever she
 * tapped it and nowhere else. She would then open the app in her other browser, meet the PIN
 * gate with no cookie behind it, and report that the link had not worked. One link now opens
 * every browser she has, each as its own record with its own name and its own revoke.
 *
 * **Her PIN is what the link used to be.** Possession of the token was the whole proof,
 * which is why spending it had to destroy it; the proof is now four to eight digits she
 * already types on the screen after this one, so a forwarded or screenshotted link is worth
 * nothing without them. Five wrong answers delete the link rather than lock it: she will not
 * miss five times typing her own code, and a stranger holding the link should not get a
 * sixth. The cost is that a stranger can kill the link by guessing at it, which costs Paul
 * one press of a button and is the cheaper of the two failures.
 *
 * **The counter is in the shared store and keyed on the link**, because at this moment there
 * is no phone to key it to, and because the per-instance limiter in src/lib/rate-limit.ts is
 * one bucket per warm instance by its own admission, which is no defence of a four-digit
 * number.
 *
 * **Nothing caps how many browsers one link may enrol.** A cap would be a number nobody can
 * name, it would fail in the middle of her setting up a new phone, and the screen it would
 * protect already lists every enrolment with a revoke on each.
 *
 * Still a POST and never a GET, because LINE fetches a link to build its preview card.
 */
export async function spendEnrolToken(
  token: string,
  pin: string,
  agent?: string,
): Promise<EnrolSpend> {
  if (!token || token.length > 128) return { state: "dead" };
  const record = parse<EnrolRecord>(await get(enrolKey(token)));
  if (!record || !PERSON_KEY.test(record.person)) return { state: "dead" };

  const her = await readPin(record.person);
  // No PIN set for her is Paul's to fix and nothing she can get right, so it is not counted
  // against the link.
  if (!her) return { state: "unset" };

  // **Counted before it is checked**, for the reason `checkPin` gives: twelve tries sent at
  // once had eleven wrong PINs checked against a link that dies after five, and the right one
  // still enrolled a phone. Each try now takes its own number first, and a number past the
  // limit is never compared with anything.
  const count = await incr(enrolFailKey(token), ENROL_TOKEN_TTL);
  if (count > ENROL_MAX_FAILURES || !(await samePin(her, pin))) {
    if (count >= ENROL_MAX_FAILURES) {
      await del(enrolKey(token));
      return { state: "dead" };
    }
    return { state: "wrong" };
  }

  const device = mintDeviceId();
  const now = new Date().toISOString();
  const stored: DeviceRecord = {
    person: record.person,
    enrolledAt: now,
    lastSeenAt: now,
    agent: agent ? agent.slice(0, 120) : undefined,
  };
  await enrolInIndex(record.person, device, stored);
  await del(enrolFailKey(token));
  return { state: "ok", person: record.person, device };
}

/**
 * The phones enrolled to one person, as ids.
 *
 * **An index that cannot be read is an error, not an empty one.** Enrolling a phone reads
 * this, adds one id and writes it back, so "empty" would be written back as an index holding
 * only the new phone: every other phone would still open the app and would be gone from
 * Paul's screen, which is the one place he can revoke it.
 */
async function readIndex(person: string): Promise<string[]> {
  const parsed = await getJson(deviceIndexKey(person));
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((id): id is string => typeof id === "string" && DEVICE_ID.test(id));
}

/**
 * The lock every change to one person's index is made under.
 *
 * Enrolling, revoking and the tidy-up in `listDevices` each read the index and write it back
 * whole, so two of them at once kept only the second one's change. The one that loses
 * matters: a phone enrolled while another was being revoked could drop out of the index and
 * keep opening the app, on no screen Paul can revoke it from.
 */
const indexLock = (person: string) => `devices:${person}`;

/**
 * Put a new phone in her index and write its record, as one step under the index lock.
 *
 * **Into the index first, then the record.** The index is how Paul's screen lists a phone,
 * and the record is what makes it open the app. Written the other way round, a store that
 * failed between the two left a phone that worked and that no screen could list or revoke.
 * This way round the worst case is an id with no record, which the list drops on sight. Both
 * under the lock, so the list's tidy-up never sees the id before its record exists and
 * drops a phone that is about to work.
 */
async function enrolInIndex(person: string, device: string, stored: DeviceRecord): Promise<void> {
  await withLock(indexLock(person), async () => {
    const ids = await readIndex(person);
    if (!ids.includes(device)) ids.push(device);
    await set(deviceIndexKey(person), JSON.stringify(ids));
    await set(deviceKey(device), JSON.stringify(stored), DEVICE_TTL);
  });
}

/**
 * Take ids out of her index whose record has gone. Each one is checked again under the lock,
 * so an id is only ever dropped for a phone that no longer opens the app.
 */
async function dropFromIndex(person: string, candidates: string[]): Promise<void> {
  await withLock(indexLock(person), async () => {
    const ids = await readIndex(person);
    const gone = new Set<string>();
    for (const id of candidates) {
      if (!ids.includes(id)) continue;
      const record = parse<DeviceRecord>(await get(deviceKey(id)));
      if (!record || record.person !== person) gone.add(id);
    }
    if (gone.size === 0) return;
    await set(deviceIndexKey(person), JSON.stringify(ids.filter((id) => !gone.has(id))));
  });
}

/**
 * The lock a change to one device record is made under.
 *
 * Two things rewrite a record whole: a visit moving its last-seen time and Paul naming it.
 * Each re-reads the record under this lock and writes only if the record is still there, so
 * neither undoes the other and neither brings back a phone revoked in between.
 */
const deviceLock = (device: string) => `device:${device}`;

/* -------------------------------------------------------------------------- *
 * Resolving a phone
 * -------------------------------------------------------------------------- */

/**
 * Whether this phone is still enrolled to this person.
 *
 * The signature on the cookie says it was issued by us. This says it has not been revoked,
 * which is a different question and the one that matters: Paul deleting the record is how a
 * lost phone is killed without touching a lock, so the record is checked on every page and
 * every route rather than trusted from the edge.
 */
export async function resolveDevice(person: string, device: string): Promise<DeviceRecord | null> {
  if (!PERSON_KEY.test(person) || !DEVICE_ID.test(device)) return null;
  const record = parse<DeviceRecord>(await get(deviceKey(device)));
  if (!record || record.person !== person) return null;

  if (stale(record)) {
    // **Best effort.** The question this function answers is whether the phone is still
    // enrolled, and the read above has answered it. A last-seen time that could not be
    // written is an hour's bookkeeping for Paul's screen, not a reason to refuse her.
    try {
      await withLock(deviceLock(device), async () => {
        const now = parse<DeviceRecord>(await get(deviceKey(device)));
        if (!now || now.person !== person || !stale(now)) return;
        // **Only over a record that is still there.** Until 06/12/2026 this was a plain write
        // of the copy read above, so a phone Paul revoked between that read and this write was
        // written straight back: it opened the app again, and it was in no index, so no screen
        // listed it to revoke a second time.
        await setIfPresent(
          deviceKey(device),
          JSON.stringify({ ...now, lastSeenAt: new Date().toISOString() }),
          DEVICE_TTL,
        );
      });
    } catch {
      // Written on the next visit instead.
    }
  }
  return record;
}

/** Whether a record's last-seen time is old enough to move. */
function stale(record: DeviceRecord): boolean {
  const last = Date.parse(record.lastSeenAt);
  return !Number.isFinite(last) || Date.now() - last > LAST_SEEN_REFRESH_MS;
}

/**
 * Every phone enrolled to one person, newest first, with the ones whose record has gone
 * dropped from the index as they are noticed.
 *
 * The tidy-up takes out the ids found dead and nothing else, from the index as it reads at
 * that moment and after checking each one again. Until 06/12/2026 it wrote back the list it
 * read at the top, which also dropped a phone enrolled while this page was being built.
 */
export async function listDevices(
  person: string,
): Promise<Array<DeviceRecord & { device: string }>> {
  const ids = await readIndex(person);
  const found: Array<DeviceRecord & { device: string }> = [];
  const gone: string[] = [];
  for (const id of ids) {
    const record = parse<DeviceRecord>(await get(deviceKey(id)));
    if (!record || record.person !== person) {
      gone.push(id);
      continue;
    }
    found.push({ ...record, device: id });
  }
  if (gone.length > 0) await dropFromIndex(person, gone);
  return found.sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
}

/**
 * Name one enrolment, or remove the name by saving an empty one.
 *
 * Read, amend, write, under the record's lock, because a visit moving lastSeenAt rewrites the
 * same record and the two used to undo each other. Written only over a record that is still
 * there, so naming a phone at the moment it is revoked cannot bring it back. The TTL is
 * renewed with it, the same way a visit renews it, which cannot widen access: a cookie past
 * CLEANING_COOKIE_MAX_AGE is refused on its own terms whatever the record says.
 */
export async function setDeviceLabel(
  person: string,
  device: string,
  label: string,
): Promise<boolean> {
  if (!PERSON_KEY.test(person) || !DEVICE_ID.test(device)) return false;
  return withLock(deviceLock(device), async () => {
    const record = parse<DeviceRecord>(await get(deviceKey(device)));
    if (!record || record.person !== person) return false;
    const named: DeviceRecord = { ...record, label: cleanDeviceLabel(label) || undefined };
    return setIfPresent(deviceKey(device), JSON.stringify(named), DEVICE_TTL);
  });
}

/** Revoke one phone. The cookie on it stops resolving immediately and no lock is touched. */
export async function revokeDevice(person: string, device: string): Promise<boolean> {
  if (!PERSON_KEY.test(person) || !DEVICE_ID.test(device)) return false;
  const record = parse<DeviceRecord>(await get(deviceKey(device)));
  if (!record || record.person !== person) return false;
  await del(deviceKey(device));
  await dropFromIndex(person, [device]);
  // Her PIN counter on that phone goes with it, so a re-enrolled phone does not inherit a
  // lockout from the phone that was lost.
  await del(pinFailKey(person, device));
  return true;
}

/** Everyone the store knows about: whoever has a published document, plus anyone who has a
 * phone enrolled but nothing published. This app holds no roster of its own, so the store
 * is the only answer to "who exists", and a person with an expired document still needs a
 * row on Paul's screen. */
export async function knownPeople(): Promise<string[]> {
  const notes = await keysUnder("cleaning:note:");
  const indexes = await keysUnder(DEVICE_INDEX_PREFIX);
  const people = new Set<string>();
  for (const key of notes) people.add(key.slice("cleaning:note:".length));
  for (const key of indexes) people.add(key.slice(DEVICE_INDEX_PREFIX.length));
  return [...people].filter((person) => PERSON_KEY.test(person)).sort();
}

/* -------------------------------------------------------------------------- *
 * The PIN
 * -------------------------------------------------------------------------- */

function toBase64Url(bytes: Uint8Array): string {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function derive(pin: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: new TextEncoder().encode(salt),
      iterations,
    },
    key,
    256,
  );
  return toBase64Url(new Uint8Array(bits));
}

/** Digits only, four to eight of them. Paul sets it and tells her in LINE, and a PIN she
 * cannot type on a numeric keypad at a gate is the wrong kind of secret. */
export const PIN_SHAPE = /^\d{4,8}$/;

export async function setPin(person: string, pin: string): Promise<void> {
  if (!PERSON_KEY.test(person)) throw new Error("Not a roster key.");
  if (!PIN_SHAPE.test(pin)) throw new Error("A PIN is four to eight digits.");
  const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const record: PinRecord = {
    salt,
    hash: await derive(pin, salt, PIN_ITERATIONS),
    iterations: PIN_ITERATIONS,
    setAt: new Date().toISOString(),
  };
  await set(pinKey(person), JSON.stringify(record));
  // A new PIN clears whatever counters were standing against the old one.
  for (const device of await readIndex(person)) await del(pinFailKey(person, device));
}

export async function pinSetAt(person: string): Promise<string | null> {
  return (await readPin(person))?.setAt ?? null;
}

export type PinCheck = "ok" | "wrong" | "locked" | "unset";

/** Her PIN record, or null when Paul has not set one. */
async function readPin(person: string): Promise<PinRecord | null> {
  return parse<PinRecord>(await get(pinKey(person)));
}

/**
 * Whether this is her PIN. Nothing counted, nothing written, no opinion about tries.
 *
 * The comparison on its own, because two different things now stand in front of a PIN and
 * they count their failures in different places: her phone counts against the phone, an
 * enrolment link counts against the link. Both ask this the same question, and both count
 * the try before they ask it.
 */
async function samePin(record: PinRecord, pin: string): Promise<boolean> {
  if (!PIN_SHAPE.test(pin)) return false;
  const offered = await derive(pin, record.salt, record.iterations);
  return offered === record.hash;
}

/**
 * Check a PIN, counting the tries in the shared store.
 *
 * Per person and per phone. Counting per phone rather than per person means a stolen phone
 * cannot lock the owner out of her own codes from somewhere else, and the phone doing the
 * guessing is the one that stops answering.
 *
 * **Every try is counted before it is checked**, the right PIN included, and the count is
 * cleared when the PIN is right. Until 06/12/2026 the count was read first and raised only
 * after a wrong answer, so tries sent together all read the same low count and were all
 * checked: a burst of twenty from one phone had seventeen wrong PINs checked against a limit
 * of five, and still let the right one in. Each try now takes its own number from the store,
 * and a number past the limit is refused without comparing anything. Tried one at a time the
 * answers are the same as before: the fifth wrong PIN locks the phone, and a locked phone is
 * refused whatever it sends until the window ends.
 */
export async function checkPin(person: string, device: string, pin: string): Promise<PinCheck> {
  if (!PERSON_KEY.test(person) || !DEVICE_ID.test(device)) return "wrong";

  const record = await readPin(person);
  // Not counted: no PIN set is Paul's to fix and nothing she can get right.
  if (!record) return "unset";
  // Not counted either: what is not four to eight digits is not a try at her PIN. It can never
  // be right, and counting it let a post with no usable PIN in it, an empty one from a broken
  // form or a number sent as JSON, lock her phone out of its codes without guessing anything.
  if (!PIN_SHAPE.test(pin)) return "wrong";

  const count = await incr(pinFailKey(person, device), PIN_LOCK_SECONDS);
  if (count > PIN_MAX_FAILURES) return "locked";
  if (await samePin(record, pin)) {
    await del(pinFailKey(person, device));
    return "ok";
  }
  return count >= PIN_MAX_FAILURES ? "locked" : "wrong";
}
