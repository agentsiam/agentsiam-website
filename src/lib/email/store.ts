/** The Upstash store the emails keep their short-lived records in, the same one as the
 * conversations. Throws when it is not configured or does not answer. Server side only. */

const STORE_URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const STORE_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

export async function redis<T>(command: (string | number)[]): Promise<T> {
  if (!STORE_URL || !STORE_TOKEN) throw new Error("The store is not configured on this deployment.");
  const response = await fetch(STORE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${STORE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  const json = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || json.error) throw new Error(`redis ${command[0]}: ${json.error ?? response.status}`);
  return json.result as T;
}
