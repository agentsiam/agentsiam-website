import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Keys for agents, which reach the CRM through /api/agent and never through /admin.
 *
 * `AGENT_TOKENS` is one JSON object of agent name to key, like `ADMIN_PEOPLE` is of person to
 * passphrase, for example `{"Sales Support Agent": "<64 hex characters>"}`. A key is sent as
 * `Authorization: Bearer <key>`. It opens renter leads, owner leads and the property pool's
 * rows and nothing else: not the admin pages, not clients, pool photos, reviews or the
 * cleaning app, because no other route reads it. Taking an agent out is deleting its key and redeploying.
 *
 * A key under 32 characters is ignored rather than accepted as weak, and a key two agents
 * share opens neither, because the commit would not say which agent wrote it. Unset or
 * malformed, every request is refused and nothing says why beyond "not configured".
 *
 * Node side only.
 */

const NAME_PATTERN = /^[\p{L}][\p{L} .'-]{0,39}$/u;
const MIN_KEY_LENGTH = 32;

type AgentKey = { name: string; digest: Buffer };

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function readKeys(): AgentKey[] {
  const raw = process.env.AGENT_TOKENS ?? "";
  if (!raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
  const keys: AgentKey[] = [];
  for (const [name, key] of Object.entries(parsed as Record<string, unknown>)) {
    if (!NAME_PATTERN.test(name)) continue;
    if (typeof key !== "string" || key.trim().length < MIN_KEY_LENGTH) continue;
    keys.push({ name, digest: digest(key.trim()) });
  }
  return keys;
}

const KEYS = readKeys();

export const AGENT_ACCESS_CONFIGURED = KEYS.length > 0;

/** The agent the request's bearer key belongs to, or null. Every key is compared, so a
 * wrong key takes the same time whichever agent it was aimed at. */
export function agentOf(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!match) return null;
  const sent = digest(match[1]);
  let found: string | null = null;
  let matches = 0;
  for (const key of KEYS) {
    if (timingSafeEqual(key.digest, sent)) {
      found = key.name;
      matches += 1;
    }
  }
  return matches === 1 ? found : null;
}
