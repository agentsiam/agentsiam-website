/**
 * A request's JSON body, read with a size limit, as one object.
 *
 * `request.json()` reads whatever arrives, however large, into memory before anything can
 * look at it. And a body of `null` parses cleanly, so the first property read on it failed
 * with a server error that said nothing. The rows and agent routes take one record's changes,
 * which come nowhere near the limit, so a body over it is refused before it is read to the
 * end, and a body that is not one object is refused by name.
 *
 * Node side only.
 */

export type JsonBody = { value: Record<string, unknown> } | { error: string; status: number };

/** The limit for a save from the admin or an agent: one record's changes, a client's prose
 * or a structured enquiry. The CRM's largest file is a few tens of kilobytes. */
export const SAVE_BODY_LIMIT = 256 * 1024;

export async function readJsonObject(request: Request, limit: number): Promise<JsonBody> {
  const tooLarge = {
    error: `The request is larger than ${Math.round(limit / 1024)} KB, which no save needs, so nothing was read. Send only what changed.`,
    status: 413,
  };
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > limit) return tooLarge;

  const text = await readText(request, limit);
  if (text === null) return tooLarge;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "The request body is not valid JSON.", status: 400 };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "The request must be one JSON object.", status: 400 };
  }
  return { value: parsed as Record<string, unknown> };
}

async function readText(request: Request, limit: number): Promise<string | null> {
  const bytes = await readBytes(request, limit);
  return bytes === null ? null : new TextDecoder().decode(bytes);
}

/** The body as bytes, or null once it passes the limit. Read a chunk at a time, so a body
 * sent without a length, or with a false one, still stops at the limit. */
export async function readBytes(request: Request, limit: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
