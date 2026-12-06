"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { nextInQueue, queuePosition, readQueue } from "@/lib/admin/queue";
import { ADMIN_TODAY } from "@/lib/admin/routes";

/**
 * On the not-found page, the way on for a record that was in Today's "Work through" queue and
 * has gone since the queue was started. Without it that stop was a dead end: the record's own
 * page and its queue bar never draw, so the rest of the queue could only be started again.
 *
 * A client component because a not-found page is given no search parameters; the queue is
 * read from the address here instead.
 */
export function QueueSkip() {
  const params = useSearchParams();
  const queue = readQueue(Object.fromEntries(params.entries()));
  if (!queue) return null;
  const last = queue.rest.length === 0;
  return (
    <div
      role="region"
      aria-label="Working through today"
      className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-panel border border-sand bg-wash-gold px-4 py-3 text-sm text-deep-gold"
    >
      <span className="font-semibold">
        Working through today: {queuePosition(queue)} of {queue.of}
      </span>
      <span className="text-xs">
        {last ? "This one is no longer there, and it was the last." : "This one is no longer there. The rest are still to come."}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <Link
          href={nextInQueue(queue)}
          className="rounded-full border border-sand bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          {last ? "Finish" : "Go on to the next one"}
        </Link>
        <Link
          href={ADMIN_TODAY}
          className="rounded-full px-3 py-1 text-xs font-semibold text-deep-gold transition-colors duration-150 hover:bg-bg"
        >
          Stop
        </Link>
      </span>
    </div>
  );
}
