/**
 * Where the cleaning app reads a schedule and keeps the little state it has.
 *
 * Upstash Redis over its REST API, plain `fetch` and no client library, which is the same
 * store and the same pattern as src/lib/whatsapp-store.ts. The Vercel Upstash integration
 * names its variables `KV_REST_API_*`; a store created directly at Upstash names them
 * `UPSTASH_REDIS_REST_*`. Either pair works, the same way the rest of the site accepts
 * either, and the `cleaning-schedule` skill's publish step reads the same two names.
 *
 * Two backends, picked from the environment and never mixed:
 *
 *   KV_REST_API_URL + TOKEN  -> the real store, which is how production works and the only
 *                               place a live door code ever sits.
 *   CLEANING_LOCAL_PATH      -> a documents JSON file on this disk, which is how this app is
 *                               developed. It is what `build_note.py --publish` wrote, built
 *                               from a payload with invented codes and invented phone
 *                               numbers. The state this app writes goes in a sibling file
 *                               beside it. Nothing local is ever committed.
 *
 * Credentials win when both are set, so a stray local path on a deployed instance can never
 * shadow the real store. That is the same precedence as the admin's document store.
 *
 * Neither set is not an empty schedule. The store says it is not configured and the screen
 * says so too: a lookup that reaches across a boundary and finds its source absent stops
 * rather than passing with partial data.
 *
 * Node only. The filesystem import would break the edge bundle, so nothing on the edge,
 * src/proxy.ts included, may import this file. The proxy checks a cookie signature and
 * never reaches the store, which is the whole reason the device check is made again inside
 * every page and route.
 */

import { readFile, writeFile, rename } from "node:fs/promises";
import { dirname, join, basename } from "node:path";

const REDIS_URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const LOCAL = process.env.CLEANING_LOCAL_PATH ?? "";

export type StoreMode = "redis" | "local" | "none";

export function storeMode(): StoreMode {
  if (REDIS_URL && REDIS_TOKEN) return "redis";
  if (LOCAL) return "local";
  return "none";
}

/** What is missing, in words, for Paul's screen to print. Null when the store is usable.
 * Never shown to the team: their screens say to ask Paul in LINE and nothing else. */
export function storeProblem(): string | null {
  if (storeMode() !== "none") return null;
  return (
    "No store is configured, so there is no schedule to read. Set KV_REST_API_URL and " +
    "KV_REST_API_TOKEN to the Upstash store the schedule is published into, or " +
    "CLEANING_LOCAL_PATH to a documents JSON file on this machine for development."
  );
}

export function storeDescription(): string {
  const mode = storeMode();
  if (mode === "redis") return "the Upstash store";
  if (mode === "local") return `the local fixture at ${LOCAL}`;
  return "no store";
}

/* -------------------------------------------------------------------------- *
 * The keys. Written once, here.
 * -------------------------------------------------------------------------- */

/** One person's published document. Written by the skill, read by this app, never written
 * here: the app holds a projection and never the master. */
export const noteKey = (person: string) => `cleaning:note:${person}`;

/** When she last opened her schedule, and the visit lines she was shown. Reserved for this
 * app; the skill never writes it. */
export const seenKey = (person: string) => `cleaning:seen:${person}`;

/**
 * Which cleans she has said yes to, and the line each one read when she did.
 *
 * Reserved for this app like `seenKey`, and the skill never writes it. The two are not the
 * same answer: seen is what she was shown, this is what she took on. A clean she scrolled
 * past is seen and not accepted.
 */
export const acceptKey = (person: string) => `cleaning:accept:${person}`;

/**
 * Every clean Paul has moved from the person it was published to, in one key.
 *
 * One key rather than one per person, because a move is a fact about a clean and not about
 * either of them: both sides of it have to be read on every render, and two keys that
 * disagree would mean a clean on nobody's screen or on two. Reserved for this app, and the
 * skill never writes it; until the skill reads it, the LINE Note still names the person it
 * was published to.
 */
export const ASSIGN_KEY = "cleaning:assign";

/**
 * The cleans she has already done, which her published document no longer carries.
 *
 * Reserved for this app, and the skill never writes it. A published document starts at
 * today: the run builds from the bookings ahead, so the clean she did yesterday is not in
 * the document the app reads this morning. Paul, 19/11/2026: she has to be able to look back
 * at last month's cleans, because the payslip for them arrives as a photograph in the thread
 * on that clean, and the thread is reached through the clean.
 *
 * It is a ledger of what was published to her and never a schedule: nothing in it is ahead
 * of today, nothing in it decides anything, and losing it costs her the way back to a thread
 * rather than a day's work.
 */
export const historyKey = (person: string) => `cleaning:history:${person}`;

/**
 * Every clean Paul has moved to another date or hour, as one record.
 *
 * The same shape and the same reasoning as `ASSIGN_KEY` beside it: an override laid over the
 * published document on every render, never a schedule of this app's own. The two are
 * separate keys because they are separate facts. Who does a clean is about one person, and a
 * move of it reaches only her; when a clean happens is about the job, so it reaches the
 * cleaner and the laundry run together.
 */
export const WHEN_KEY = "cleaning:when";

/**
 * The cleans she had accepted that then left her schedule, and when she acknowledged each.
 *
 * Reserved for this app, and the skill never writes it. src/lib/cleaning/cancelled.ts.
 */
export const cancelledKey = (person: string) => `cleaning:cancelled:${person}`;

/** Her LINE account, picked by Paul, so a cancellation reaches her. src/lib/cleaning/line.ts. */
export const lineKey = (person: string) => `cleaning:line:${person}`;
export const LINE_PREFIX = "cleaning:line:";
/** The new cleans LINE has told her about and she has not answered. src/lib/cleaning/line.ts. */
export const askedKey = (person: string) => `cleaning:asked:${person}`;

/** One enrolled phone. Deleting this is what revokes that phone, which is how Paul kills a
 * device without touching the lock. */
export const deviceKey = (device: string) => `cleaning:device:${device}`;

/** The device ids enrolled to one person, as a JSON array. A plain string rather than a
 * Redis set, so the local fixture backend can hold exactly the same value. */
export const deviceIndexKey = (person: string) => `cleaning:devices:${person}`;

/** An enrolment link. It survives being spent, because one link enrols every browser she
 * opens it in, and it dies of its own TTL or of five wrong PINs. */
export const enrolKey = (token: string) => `cleaning:enrol:${token}`;

/** Wrong PINs offered against one enrolment link. Keyed on the link rather than on a
 * person or a phone, because at that moment there is no phone yet and the thing being
 * guessed at is the link. Same shared store and the same reason as `pinFailKey`. */
export const enrolFailKey = (token: string) => `cleaning:enrolfail:${token}`;

/** Her PIN, salted and hashed. Never the PIN itself. */
export const pinKey = (person: string) => `cleaning:pin:${person}`;

/** Failed PIN tries for one person on one device. In the shared store on purpose: the
 * per-instance limiter in src/lib/rate-limit.ts is one bucket per warm instance by its own
 * admission, which is fine in front of a contact form and not fine in front of a door
 * code, where an attacker spread across cold starts gets as many tries as they like. */
export const pinFailKey = (person: string, device: string) =>
  `cleaning:pinfail:${person}:${device}`;

export const NOTE_PREFIX = "cleaning:note:";
export const DEVICE_INDEX_PREFIX = "cleaning:devices:";

export class CleaningStoreError extends Error {}

/* -------------------------------------------------------------------------- *
 * Redis over the REST API.
 * -------------------------------------------------------------------------- */

type Command = (string | number)[];

/**
 * Send one request to the REST API and read its answer, or throw a `CleaningStoreError`.
 *
 * **Every way the store can fail to answer is the same error**, a refused connection and an
 * answer that is not JSON as much as a command the store rejected. Until 06/12/2026 the
 * first two escaped as whatever `fetch` threw, and a caller that caught only "the store
 * failed" could not tell them from a bug. Callers decide on this one type, so it has to be
 * the only type a store failure arrives as.
 */
async function request(path: string, payload: unknown, name: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${REDIS_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    // The command name only. An argument here can be a door code or a PIN hash.
    throw new CleaningStoreError(`redis ${name}: the store did not answer.`);
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new CleaningStoreError(`redis ${name}: ${response.status}, and the answer was not JSON.`);
  }
  if (!response.ok) {
    const error = (json as { error?: unknown } | null)?.error;
    throw new CleaningStoreError(`redis ${name}: ${typeof error === "string" ? error : response.status}`);
  }
  return json;
}

async function redis<T = unknown>(command: Command): Promise<T> {
  const json = (await request("", command, String(command[0]))) as { result?: T; error?: string };
  if (json?.error) throw new CleaningStoreError(`redis ${command[0]}: ${json.error}`);
  return json?.result as T;
}

/**
 * Several commands in one round trip, each answered on its own.
 *
 * Not a transaction: the store runs them in order, and another request may run between two
 * of them. What it saves is a round trip on the one path that uses it, a counter that is
 * given its window and checked for one every time it is raised.
 */
async function pipeline(commands: Command[]): Promise<unknown[]> {
  const names = commands.map((command) => command[0]).join(",");
  const answers = await request("/pipeline", commands, names);
  if (!Array.isArray(answers) || answers.length !== commands.length) {
    throw new CleaningStoreError(`redis ${names}: the store answered the wrong number of commands.`);
  }
  return answers.map((answer, at) => {
    const one = answer as { result?: unknown; error?: string } | null;
    if (!one || one.error) {
      throw new CleaningStoreError(`redis ${commands[at][0]}: ${one?.error ?? "no answer"}`);
    }
    return one.result;
  });
}

/* -------------------------------------------------------------------------- *
 * The local fixture.
 * -------------------------------------------------------------------------- */

type LocalEntry = { value: string; expires?: number };
type LocalState = Record<string, LocalEntry>;

/** The state file sits beside the documents file it belongs to, so one variable names
 * both and a fixture directory can be thrown away in one move. */
function localStatePath(): string {
  return join(/* turbopackIgnore: true */ dirname(LOCAL), `${basename(LOCAL, ".json")}.state.json`);
}

/**
 * The state file, with anything expired left out.
 *
 * **Only a file that is not there yet is empty.** Every write here reads the whole file and
 * writes the whole file back, so a read that failed and answered "empty" would be followed by
 * a write that wipes everything else in it. That is the shape of the bug the real store had
 * on 06/12/2026, and the fixture is held to the same rule: a file that cannot be read or
 * parsed is an error, and nothing is written over it.
 */
async function readLocalState(): Promise<LocalState> {
  let raw: string;
  try {
    raw = await readFile(localStatePath(), "utf8");
  } catch (error) {
    if ((error as { code?: unknown }).code === "ENOENT") return {};
    throw new CleaningStoreError(`${localStatePath()} cannot be read.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CleaningStoreError(
      `${localStatePath()} is not readable JSON. Fix or delete it; nothing is written over it.`,
    );
  }
  if (typeof parsed !== "object" || parsed === null) return {};
  const now = Date.now();
  const live: LocalState = {};
  for (const [key, entry] of Object.entries(parsed as LocalState)) {
    if (!entry || typeof entry.value !== "string") continue;
    if (entry.expires && entry.expires <= now) continue;
    live[key] = entry;
  }
  return live;
}

/**
 * The fixture's operations, one at a time.
 *
 * Each one reads the whole file and writes the whole file, so two at once in one process
 * would each write back a file missing the other's change, and a lock taken here would not
 * be one. Queued, every operation sees the last one's write, which is what makes
 * `setIfAbsent` below as atomic on this disk as `SET NX` is in the real store.
 */
let localQueue: Promise<unknown> = Promise.resolve();

function local<T>(work: () => Promise<T>): Promise<T> {
  const next = localQueue.then(work, work);
  localQueue = next.catch(() => undefined);
  return next;
}

async function writeLocalState(state: LocalState): Promise<void> {
  const path = localStatePath();
  const temporary = `${path}.tmp`;
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(temporary, path);
}

/**
 * One person's document out of the fixture.
 *
 * The fixture is the whole file `build_note.py --publish` wrote, `{built_at, people}`, while
 * the store holds one person's document per key. Each person's document carries its own
 * `built_at` from 17/11/2026, so the lift below is only for a fixture built before that and
 * never overwrites a timestamp the document already has.
 */
async function localDocument(person: string): Promise<unknown | null> {
  let raw: string;
  try {
    raw = await readFile(/* turbopackIgnore: true */ LOCAL, "utf8");
  } catch {
    throw new CleaningStoreError(
      `CLEANING_LOCAL_PATH points at ${LOCAL}, which cannot be read. It should be the file ` +
        `build_note.py --publish wrote.`,
    );
  }
  let parsed: { built_at?: unknown; people?: Record<string, unknown> };
  try {
    parsed = JSON.parse(raw) as typeof parsed;
  } catch {
    throw new CleaningStoreError(`CLEANING_LOCAL_PATH points at ${LOCAL}, which is not readable JSON.`);
  }
  const document = parsed?.people?.[person];
  if (!document || typeof document !== "object") return null;
  const record = document as Record<string, unknown>;
  if (typeof parsed.built_at === "string" && typeof record.built_at !== "string") {
    return { ...record, built_at: parsed.built_at };
  }
  return document;
}

async function localPeople(): Promise<string[]> {
  try {
    const raw = await readFile(/* turbopackIgnore: true */ LOCAL, "utf8");
    const parsed = JSON.parse(raw) as { people?: Record<string, unknown> };
    return Object.keys(parsed.people ?? {});
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------------- *
 * The operations every caller in this app is written against.
 * -------------------------------------------------------------------------- */

function requireStore(): StoreMode {
  const mode = storeMode();
  if (mode === "none") throw new CleaningStoreError(storeProblem() as string);
  return mode;
}

export async function get(key: string): Promise<string | null> {
  if (requireStore() === "redis") return redis<string | null>(["GET", key]);
  return local(async () => (await readLocalState())[key]?.value ?? null);
}

export async function set(key: string, value: string, ttlSeconds?: number): Promise<void> {
  if (requireStore() === "redis") {
    await redis(ttlSeconds ? ["SET", key, value, "EX", ttlSeconds] : ["SET", key, value]);
    return;
  }
  await local(async () => {
    const state = await readLocalState();
    state[key] = ttlSeconds ? { value, expires: Date.now() + ttlSeconds * 1000 } : { value };
    await writeLocalState(state);
  });
}

/**
 * A record this app wrote, parsed, or null when there is none.
 *
 * **A record that is there and cannot be parsed is an error, not an empty record.** Every
 * record read through here is one this app writes back whole, so answering "nothing" would
 * be followed by writing nothing over it. A store that did not answer throws from `get`
 * already, for the same reason.
 */
export async function getJson(key: string): Promise<unknown> {
  const raw = await get(key);
  if (raw === null || raw === "") return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new CleaningStoreError(`${key} is not readable JSON, so nothing was written over it.`);
  }
}

/**
 * Write a key only if it does not exist yet, and say whether it was written. `SET NX`.
 *
 * What a lock is built from: two requests asking at the same moment get one yes between them,
 * because the store decides, not either of them.
 */
export async function setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
  if (requireStore() === "redis") {
    return (await redis<string | null>(["SET", key, value, "NX", "EX", ttlSeconds])) === "OK";
  }
  return local(async () => {
    const state = await readLocalState();
    if (state[key]) return false;
    state[key] = { value, expires: Date.now() + ttlSeconds * 1000 };
    await writeLocalState(state);
    return true;
  });
}

/**
 * Write a key only if it still exists, and say whether it was written. `SET XX`.
 *
 * For a record that something else may delete while this request is holding a copy of it: a
 * phone Paul revokes between the read and the write of its last-seen time stays revoked,
 * because the write finds no record and writes nothing.
 */
export async function setIfPresent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
  if (requireStore() === "redis") {
    return (await redis<string | null>(["SET", key, value, "XX", "EX", ttlSeconds])) === "OK";
  }
  return local(async () => {
    const state = await readLocalState();
    if (!state[key]) return false;
    state[key] = { value, expires: Date.now() + ttlSeconds * 1000 };
    await writeLocalState(state);
    return true;
  });
}

export async function del(key: string): Promise<void> {
  if (requireStore() === "redis") {
    await redis(["DEL", key]);
    return;
  }
  await local(async () => {
    const state = await readLocalState();
    delete state[key];
    await writeLocalState(state);
  });
}

/**
 * Add one and return the count, inside a window that always ends.
 *
 * **The count comes first and the check after**, in every caller. The store's INCR hands each
 * request its own number, so two requests at once cannot both be told they are the fourth;
 * a count read first and compared later is the same number for every request that read it.
 *
 * **The counter is created with its window.** It used to be created bare and given its window
 * by a second command when the count came back as one, so an EXPIRE that failed on that call
 * left a counter with no end: a comment limit, or a phone's PIN lockout, that never lifted.
 * The window is now set in the same round trip as the count, by a write that only creates,
 * and the time left is read back with it. A counter found with none, whatever left it that
 * way, including that old bug, is given its window there and then.
 */
export async function incr(key: string, ttlSeconds: number): Promise<number> {
  if (requireStore() === "redis") {
    const [, count, ttl] = await pipeline([
      ["SET", key, "0", "NX", "EX", ttlSeconds],
      ["INCR", key],
      ["TTL", key],
    ]);
    if (typeof ttl !== "number" || ttl < 0) await redis(["EXPIRE", key, ttlSeconds]);
    return Number(count);
  }
  return local(async () => {
    const state = await readLocalState();
    const entry = state[key];
    const count = entry ? Number(entry.value) + 1 : 1;
    state[key] = {
      value: String(count),
      expires: entry?.expires ?? Date.now() + ttlSeconds * 1000,
    };
    await writeLocalState(state);
    return count;
  });
}

/** How long a lock is held at most. Every section that takes one is a few reads and a write,
 * well under a second; this is for a function frozen in the middle of one, so that the next
 * request is not shut out for longer than this. */
const LOCK_SECONDS = 10;

/** How long a request waits for somebody else's section before it gives up and says so. */
const LOCK_WAIT_MS = 5000;

const LOCK_PREFIX = "cleaning:lock:";

/**
 * Run a read, change and write of one record with nobody else changing it at the same time.
 *
 * **Every record this app reads and writes back whole goes through this.** Two requests that
 * each read a record, change their own part and write it back leave only the second change:
 * on 06/12/2026 six answers tapped at once left a record holding one or two of them, and a
 * thread five short of its cap ended up five past it. Each such record has a lock named for
 * it, and the section runs only while this request holds it.
 *
 * The lock is a key written with `SET NX` and an expiry, released only by the request that
 * holds it. Waiting is a short sleep and another try, up to a few seconds; after that the
 * request fails with a store error, which every caller already answers as "try again", rather
 * than writing without the lock.
 *
 * What it does not cover: a section that outlives LOCK_SECONDS can overlap the next one.
 * Nothing here comes near that, and the release checks the holder so a late finisher never
 * releases somebody else's lock.
 */
export async function withLock<T>(name: string, work: () => Promise<T>): Promise<T> {
  const key = `${LOCK_PREFIX}${name}`;
  const token = crypto.randomUUID();
  const deadline = Date.now() + LOCK_WAIT_MS;
  while (!(await setIfAbsent(key, token, LOCK_SECONDS))) {
    if (Date.now() >= deadline) {
      throw new CleaningStoreError(`${name} is being changed by another request. Try again.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 80));
  }
  try {
    return await work();
  } finally {
    try {
      if ((await get(key)) === token) await del(key);
    } catch {
      // Left to its expiry, which is seconds away.
    }
  }
}

/** Every key under a prefix. Only Paul's screen calls this, to list who exists without
 * this app holding a roster of its own. */
export async function keysUnder(prefix: string): Promise<string[]> {
  if (requireStore() === "redis") {
    const found: string[] = [];
    let cursor = "0";
    do {
      const page = await redis<[string, string[]]>([
        "SCAN",
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        200,
      ]);
      cursor = page[0];
      found.push(...page[1]);
    } while (cursor !== "0");
    return [...new Set(found)];
  }
  const state = await local(readLocalState);
  const fromState = Object.keys(state).filter((key) => key.startsWith(prefix));
  // The documents live in the fixture file rather than in the state file, so the note keys
  // are synthesised from it. Same answer as a SCAN against the real store.
  if (prefix === NOTE_PREFIX) {
    const people = await localPeople();
    return [...new Set([...fromState, ...people.map(noteKey)])];
  }
  return fromState;
}

/** One person's published document, as JSON, or null when nothing is published for her. */
export async function readNote(person: string): Promise<unknown | null> {
  if (requireStore() === "redis") {
    const raw = await redis<string | null>(["GET", noteKey(person)]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      throw new CleaningStoreError(`${noteKey(person)} is not readable JSON.`);
    }
  }
  return localDocument(person);
}
