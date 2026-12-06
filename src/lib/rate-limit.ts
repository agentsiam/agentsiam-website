/**
 * A crude per-instance throttle, shared by the POST routes that cost something to serve.
 *
 * Honest about what it is: module scope on a serverless platform means one bucket per warm
 * instance, so an attacker spread across cold starts gets more than the limit. It stops the
 * accidental double-submit and the naive script, which is most of what actually happens.
 * Real protection is a shared store or a WAF rule, and belongs at the platform edge.
 *
 * Each caller gets its own bucket via `name`, so a guest filling in the contact form is
 * never throttled by someone else's booking attempts.
 */

const buckets = new Map<string, Map<string, number[]>>();

export function rateLimit(
  name: string,
  key: string,
  { max, windowMs }: { max: number; windowMs: number },
): boolean {
  let bucket = buckets.get(name);
  if (!bucket) {
    bucket = new Map();
    buckets.set(name, bucket);
  }

  const now = Date.now();
  const recent = (bucket.get(key) ?? []).filter((at) => now - at < windowMs);
  recent.push(now);
  bucket.set(key, recent);

  // Keep the map from growing without bound on a long-lived instance.
  if (bucket.size > 500) {
    for (const [existing, times] of bucket) {
      if (times.every((at) => now - at >= windowMs)) bucket.delete(existing);
    }
  }

  return recent.length > max;
}

/**
 * The caller's address, as the platform reports it: the last X-Forwarded-For value, the same
 * rule as signInAddress in src/lib/admin/session-store.ts. On Vercel the platform writes that
 * header itself, so first and last are one value; behind a proxy that appends, the last is the
 * hop the platform added and the first is whatever the client sent, which a limit keyed on it
 * could be dodged with. In `next dev` the header is the client's own.
 */
export function callerIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}
