import Link from "next/link";
import { nextInQueue, queuePosition, type Queue } from "@/lib/admin/queue";
import { ADMIN_TODAY } from "@/lib/admin/routes";

/**
 * The strip above a record opened from Today's "Work through": where you are in the queue,
 * and the two ways out of this record that are not a save. Saving goes on to the next record
 * by itself, because the form below is told where the queue goes next.
 */
export function QueueBar({ queue }: { queue: Queue }) {
  const position = queuePosition(queue);
  const last = queue.rest.length === 0;
  return (
    <div
      role="region"
      aria-label="Working through today"
      className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-panel border border-sand bg-wash-gold px-4 py-3 text-sm text-deep-gold"
    >
      <span className="font-semibold">
        Working through today: {position} of {queue.of}
      </span>
      <span className="text-xs">
        {last ? "The last one. Save it to finish." : "Save it and the next one opens, or skip it for now."}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <Link
          href={nextInQueue(queue)}
          className="rounded-full border border-sand bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors duration-150 hover:bg-surface-2"
        >
          {last ? "Skip and finish" : "Skip"}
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
