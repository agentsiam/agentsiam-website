import { adminLeadEditPath, adminLeadPath, adminOwnerPath, adminPartnerPath, ADMIN_TODAY } from "./routes";

/**
 * Working through what is due, one record after another, without going back to a list.
 *
 * The queue travels in the URL rather than in a session: the records still to come after this
 * one, as their IDs, and how many there were at the start. Nothing is stored, a queue survives
 * a reload, and a save that moves a lead's date cannot reorder the queue under the person
 * working it, because the order was fixed when they started. Three kinds of record take part,
 * each told apart by its prefix: renter leads, owner leads and partners.
 */

export const QUEUE_PARAM = "queue";
export const QUEUE_SIZE_PARAM = "of";

/** The most records one queue holds. The whole queue rides in the address, and a longer one
 * is refused when it is read back, so a queue is started with at most this many: above it,
 * the first record used to open with no queue at all and the work stopped there unsaid. */
export const QUEUE_LIMIT = 500;

export type Queue = {
  /** The IDs still to come, in order. */
  rest: string[];
  /** How many the queue held when it was started. */
  of: number;
};

// Four digits or more: after 9999 an ID grows a digit rather than wrapping.
const QUEUE_ID = /^(G|L|PT)-\d{4,}$/;

/** A record's own page, for the three kinds a queue can hold. */
export function recordHref(id: string): string | null {
  if (/^G-\d{4,}$/.test(id)) return adminLeadPath(id);
  if (/^L-\d{4,}$/.test(id)) return adminOwnerPath(id);
  if (/^PT-\d{4,}$/.test(id)) return adminPartnerPath(id);
  return null;
}

/**
 * Where a queue opens a record: the page its next step is edited on. For an owner lead or a
 * partner that is the record's own page. A renter lead's row is edited on a page of its own,
 * so the lead page stays about the shortlist, and the queue opens that page rather than the
 * shortlist, because a next step is what the queue is for.
 */
function queueHref(id: string): string | null {
  if (/^G-\d{4,}$/.test(id)) return adminLeadEditPath(id);
  return recordHref(id);
}

function withQueue(href: string, rest: string[], of: number): string {
  const query = new URLSearchParams({ [QUEUE_PARAM]: rest.join(","), [QUEUE_SIZE_PARAM]: String(of) });
  return `${href}?${query.toString()}`;
}

/** The first record of a new queue, carrying the rest. Null when there is nothing to work. Only
 * the first `QUEUE_LIMIT` are queued, and the page that offers the queue has to say so. */
export function startQueue(ids: string[]): string | null {
  const valid = ids.filter((id) => QUEUE_ID.test(id)).slice(0, QUEUE_LIMIT);
  const first = valid[0];
  const href = first ? queueHref(first) : null;
  if (!href) return null;
  return withQueue(href, valid.slice(1), valid.length);
}

/** Where "Skip" and "Save and next" go: the next record, or Today once the queue is done. */
export function nextInQueue(queue: Queue): string {
  const [next, ...rest] = queue.rest;
  const href = next ? queueHref(next) : null;
  return href ? withQueue(href, rest, queue.of) : `${ADMIN_TODAY}?worked=${queue.of}`;
}

/** The queue a page was opened with, or null when it was opened on its own. */
export function readQueue(params: Record<string, string | string[] | undefined>): Queue | null {
  const raw = params[QUEUE_PARAM];
  const size = Number(params[QUEUE_SIZE_PARAM]);
  if (typeof raw !== "string" || !Number.isInteger(size) || size < 1 || size > QUEUE_LIMIT) return null;
  const rest = raw.split(",").filter((id) => QUEUE_ID.test(id));
  if (rest.length >= size) return null;
  return { rest, of: size };
}

/** This record's place in the queue, counting from one. */
export function queuePosition(queue: Queue): number {
  return queue.of - queue.rest.length;
}
