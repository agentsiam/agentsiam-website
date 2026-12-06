/**
 * The admin's sign-in state that has to be shared between server instances: the count of wrong
 * passphrases per address.
 *
 * Kept in the site's Upstash store, the one the conversations and the drafts use, over its REST
 * API with plain fetch. A serverless platform runs many instances, so anything held in module
 * scope is one instance's view: a limit kept there is ten tries per instance, not ten tries.
 *
 * Node side only. The proxy never reads this.
 *
 * When the store is not configured, or does not answer within two seconds, the limit falls back
 * to this instance's own count. Failing open is a choice: the store being down should not lock
 * the team out of the CRM. A store that is down is logged.
 */

const KV_URL = (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "").replace(/\/+$/, "");
const KV_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";

/** Whether the limit can be shared. */
export const SESSION_STORE_READY = Boolean(KV_URL && KV_TOKEN);

const KV_TIMEOUT_MS = 2000;

/** Ten wrong passphrases from one address, then a wait. */
export const WRONG_PASSPHRASE_LIMIT = 10;
const WRONG_PASSPHRASE_WINDOW_SECONDS = 10 * 60;

type Command = (string | number)[];

async function kv<T>(path: string, body: Command | Command[]): Promise<T> {
  const response = await fetch(`${KV_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KV_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(KV_TIMEOUT_MS),
  });
  const json = (await response.json()) as unknown;
  if (!response.ok) throw new Error(`the store answered ${response.status}`);
  return json as T;
}

/** One command. The command name only goes into an error, never a key. */
async function command<T>(cmd: Command): Promise<T> {
  const json = await kv<{ result?: T; error?: string }>("", cmd);
  if (json.error) throw new Error(`store ${cmd[0]}: ${json.error}`);
  return json.result as T;
}

/** Several commands run as one transaction. */
async function transaction(cmds: Command[]): Promise<unknown[]> {
  const json = await kv<{ result?: unknown; error?: string }[]>("/multi-exec", cmds);
  if (!Array.isArray(json)) throw new Error("store transaction: no list of results");
  return json.map((item, index) => {
    if (item?.error) throw new Error(`store ${cmds[index]?.[0]}: ${item.error}`);
    return item?.result;
  });
}

let warned = false;
function storeDown(what: string, error: unknown): void {
  if (warned) return;
  warned = true;
  console.error(`[admin] ${what}: the store did not answer (${error instanceof Error ? error.message : "no answer"}).`);
}

/* -------------------------------------------------------------------------- *
 * Wrong passphrases.
 * -------------------------------------------------------------------------- */

/**
 * The address a sign-in comes from, as the platform reports it. On Vercel the platform writes
 * X-Forwarded-For itself, replacing whatever the client sent, so the value is the client's
 * public address and nothing a script can choose. Taken from the end of the list, which is the
 * hop the platform added if a proxy upstream ever appends rather than replaces. Off Vercel, in
 * `next dev`, the header is the client's own when it sends one and the socket's when it does
 * not, so a local test can choose its address: it shows the counting, not the address.
 */
export function signInAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const last = forwarded?.split(",").pop()?.trim();
  return last || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** The store key for an address. Hashed, so the store holds no address in the clear. */
async function addressKey(address: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(address));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `admin:signin:wrong:${hex.slice(0, 32)}`;
}

/** This instance's own count, used only when the store cannot be. */
const local = new Map<string, { count: number; until: number }>();

function localCount(key: string): number {
  const entry = local.get(key);
  if (!entry) return 0;
  if (entry.until <= Date.now()) {
    local.delete(key);
    return 0;
  }
  return entry.count;
}

function localAdd(key: string): number {
  const count = localCount(key) + 1;
  const until = local.get(key)?.until ?? Date.now() + WRONG_PASSPHRASE_WINDOW_SECONDS * 1000;
  local.set(key, { count, until });
  if (local.size > 500) {
    for (const [existing, entry] of local) if (entry.until <= Date.now()) local.delete(existing);
  }
  return count;
}

/** Whether this address has used up its wrong passphrases for now. */
export async function signInBlocked(address: string): Promise<boolean> {
  const key = await addressKey(address);
  if (SESSION_STORE_READY) {
    try {
      const count = Number((await command<string | null>(["GET", key])) ?? 0);
      return count >= WRONG_PASSPHRASE_LIMIT;
    } catch (error) {
      storeDown("sign-in limit", error);
    }
  }
  return localCount(key) >= WRONG_PASSPHRASE_LIMIT;
}

/**
 * Count one wrong passphrase. The window opens with the first wrong one of a run and is not
 * pushed back by later ones, so ten in ten minutes is a wait of what is left of the ten.
 * The key is created with its expiry in the same transaction that counts, so no crash between
 * the two can leave a count that never expires.
 */
export async function countWrongPassphrase(address: string): Promise<void> {
  const key = await addressKey(address);
  if (SESSION_STORE_READY) {
    try {
      await transaction([
        ["SET", key, "0", "NX", "EX", WRONG_PASSPHRASE_WINDOW_SECONDS],
        ["INCR", key],
      ]);
      return;
    } catch (error) {
      storeDown("sign-in limit", error);
    }
  }
  localAdd(key);
}

/** A right passphrase clears the count, so a colleague who mistyped is not left one away from
 * a wait. Whoever holds a right passphrase gains nothing from clearing it. */
export async function clearWrongPassphrases(address: string): Promise<void> {
  const key = await addressKey(address);
  local.delete(key);
  if (!SESSION_STORE_READY) return;
  try {
    await command(["DEL", key]);
  } catch (error) {
    storeDown("sign-in limit", error);
  }
}
