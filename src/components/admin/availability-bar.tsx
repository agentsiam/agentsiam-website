import {
  kindWords,
  longestOpening,
  spanWords,
  type AvailabilityPeriod,
  type NightKind,
} from "@/lib/admin/availability";
import { addDaysIso, addMonthsIso, daysBetween } from "@/lib/admin/dates";

/**
 * A pool house's next BAR_DAYS days as one coloured bar, for the property pool list (Paul,
 * 26/12/2026): every booked and free block shows at once, where words would only fit the first.
 * Under it, the longest opening, which is what decides a monthly renter.
 */

export const BAR_DAYS = 90;

const FILL: Record<NightKind, string> = {
  booked: "bg-deep-red/70",
  free: "bg-deep-green",
  listing: "bg-deep-green/40",
  after: "bg-deep-green/20",
  recheck: "bg-gold-on-ink",
  unknown: "bg-surface-2",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Where a day falls on the bar, in per cent, held to its ends. */
function at(day: string, today: string): number {
  const days = daysBetween(today, day) ?? 0;
  return (Math.min(Math.max(days, 0), BAR_DAYS) / BAR_DAYS) * 100;
}

/** The first of each month inside the bar. */
function monthStarts(today: string): string[] {
  const starts: string[] = [];
  const end = addDaysIso(today, BAR_DAYS);
  for (let day = addMonthsIso(`${today.slice(0, 7)}-01`, 1); day < end; day = addMonthsIso(day, 1)) starts.push(day);
  return starts;
}

/** The column's heading: what the bar spans, and the months along it. */
export function AvailabilityBarHead({ today }: { today: string }) {
  return (
    <span className="block min-w-56">
      Availability, next {BAR_DAYS} days
      <span className="relative mt-1 block h-4 font-normal" aria-hidden>
        {monthStarts(today).map((day) => (
          <span key={day} className="absolute" style={{ left: `${at(day, today)}%` }}>
            {MONTHS[Number(day.slice(5, 7)) - 1]}
          </span>
        ))}
      </span>
    </span>
  );
}

export function AvailabilityBar({ periods, today }: { periods: AvailabilityPeriod[]; today: string }) {
  const end = addDaysIso(today, BAR_DAYS);
  const shown = periods.filter((period) => period.from < end);
  const words = shown.map((period) => `${kindWords(period.kind)}: ${spanWords(period.from, period.to)}`).join("\n");
  const opening = longestOpening(periods);
  const nights = opening?.to ? daysBetween(opening.from, opening.to) : null;
  return (
    <div className="min-w-56">
      <div
        role="img"
        aria-label={words || "No current answer"}
        title={words || undefined}
        className="relative h-3 overflow-hidden rounded bg-surface-2"
      >
        {shown.map((period) => {
          const left = at(period.from, today);
          return (
            <span
              key={period.from}
              className={`absolute inset-y-0 ${FILL[period.kind]}`}
              style={{ left: `${left}%`, width: `${at(period.to || end, today) - left}%` }}
            />
          );
        })}
        {monthStarts(today).map((day) => (
          <span key={day} className="absolute inset-y-0 w-px bg-bg" style={{ left: `${at(day, today)}%` }} />
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">
        {opening
          ? `${opening.only ? "Opening" : "Longest opening"}: ${spanWords(opening.from, opening.to)}${nights === null ? "" : `, ${nights} ${nights === 1 ? "night" : "nights"}`}`
          : periods.length > 0
            ? "No free dates on record"
            : "No current answer"}
      </p>
    </div>
  );
}

/** What the colours mean, once for the whole list. */
export function AvailabilityBarKey() {
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {(["booked", "free", "listing", "after", "recheck", "unknown"] as const).map((kind) => (
        <span key={kind} className="inline-flex items-center gap-1.5">
          <span className={`size-2.5 rounded-sm border border-hairline ${FILL[kind]}`} aria-hidden />
          {kind === "free" ? "Free, the owner said so" : kindWords(kind)}
        </span>
      ))}
    </p>
  );
}
