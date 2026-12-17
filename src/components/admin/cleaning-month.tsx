import Link from "next/link";
import { addMonths, monthOf, monthWeeks, todayInBangkok } from "@/lib/cleaning/document";
import { monthBoard, type MonthBoard, type MonthJob, type MonthStatus } from "@/lib/cleaning/month";
import { ADMIN_CLEANING, adminCleaningJobPath } from "@/lib/cleaning/routes";

/**
 * Everybody's cleans a month at a time, by person and by house. A grid on a computer; on a phone,
 * where a seventh of the width holds no name, the same jobs as a list of the days that have any.
 *
 * It only shows. Giving a clean to somebody else is on the job, one tap away.
 */

export type MonthQuery = { month: string; person: string; house: string };

const pill = (on: boolean) =>
  `whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-150 ${
    on ? "border-ink bg-ink text-bg" : "border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text"
  }`;

/** The board or the month, on one address. */
export function CleaningViews({ month }: { month: boolean }) {
  return (
    <nav aria-label="Views" className="mt-4 flex gap-1.5">
      <Link href={ADMIN_CLEANING} aria-current={month ? undefined : "page"} className={pill(!month)}>
        Next 14 days
      </Link>
      <Link href={`${ADMIN_CLEANING}?view=month`} aria-current={month ? "page" : undefined} className={pill(month)}>
        Month
      </Link>
    </nav>
  );
}

const MONTH_NAME = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY_NAME = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const named = (format: Intl.DateTimeFormat, iso: string) => format.format(Date.parse(`${iso}T00:00:00Z`));
const shown = (person: string) => person.charAt(0).toUpperCase() + person.slice(1);

const WORD: Record<MonthStatus, string> = {
  accepted: "accepted", waiting: "not answered", declined: "declined", past: "past", cancelled: "cancelled",
};
const TONE: Record<MonthStatus, string> = {
  accepted: "bg-wash-green text-deep-green",
  waiting: "bg-wash-gold text-deep-gold",
  declined: "bg-wash-red text-deep-red",
  past: "bg-surface-2 text-muted",
  cancelled: "bg-surface-2 text-muted",
};

export async function CleaningMonth({ month, person, house }: MonthQuery) {
  const today = todayInBangkok();
  let board: MonthBoard;
  try {
    board = await monthBoard(month, { person, house }, today);
  } catch {
    return (
      <p role="alert" className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
        The store did not answer, so there is nothing to show. Reload the page.
      </p>
    );
  }
  const href = (change: Partial<MonthQuery>) => {
    const next = { month, person, house, ...change };
    const query = new URLSearchParams({ view: "month", month: next.month });
    if (next.person) query.set("person", next.person);
    if (next.house) query.set("house", next.house);
    return `${ADMIN_CLEANING}?${query}`;
  };
  const on = new Map<string, MonthJob[]>();
  for (const job of board.jobs) on.set(job.date, [...(on.get(job.date) ?? []), job]);
  const live = board.jobs.filter((job) => !job.cancelled);
  const having = (status: MonthStatus) =>
    live.filter((job) => job.seats.some((seat) => seat.status === status)).length;
  const until = board.publishedUntil;

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href({ month: addMonths(month, -1) })} aria-label="Previous month" className={pill(false)}>
          ←
        </Link>
        <h2 className="min-w-40 text-center">{named(MONTH_NAME, `${month}-01`)}</h2>
        <Link href={href({ month: addMonths(month, 1) })} aria-label="Next month" className={pill(false)}>
          →
        </Link>
        {month !== monthOf(today) ? (
          <Link href={href({ month: monthOf(today) })} className={pill(false)}>
            This month
          </Link>
        ) : null}
      </div>

      <Filter label="Person" current={person} href={(value) => href({ person: value })}
        options={board.people.map((one) => ({ id: one, name: shown(one) }))} />
      {board.houses.length > 1 || house ? (
        <Filter label="House" current={house} href={(value) => href({ house: value })} options={board.houses} />
      ) : null}

      {board.unread.length > 0 ? (
        <p role="alert" className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          The store did not answer for {board.unread.map(shown).join(", ")}, so this month is missing
          their cleans. Reload the page.
        </p>
      ) : null}

      <p className="mt-4 text-sm text-muted">
        {live.length} {live.length === 1 ? "job" : "jobs"}
        {" · "}
        <span className={having("waiting") ? "font-semibold text-deep-gold" : ""}>{having("waiting")} not answered</span>
        {" · "}
        <span className={having("declined") ? "font-semibold text-deep-red" : ""}>{having("declined")} declined</span>
        {" · "}
        {board.jobs.length - live.length} cancelled
      </p>
      {until && until < `${month}-31` && month >= monthOf(today) ? (
        <p className="mt-1 text-sm text-muted">
          The last job in the published schedules is on {until.split("-").reverse().join("/")}. Later
          days are empty until a newer schedule is published.
        </p>
      ) : null}
      {!until ? <p className="mt-1 text-sm text-muted">No schedule with a job in it is published.</p> : null}

      <table className="mt-4 hidden w-full table-fixed border-collapse md:table">
        <thead>
          <tr>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <th key={day} scope="col" className="px-2 pb-1 text-left text-xs font-semibold text-muted">{day}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks([], month, today).map((week, row) => (
            <tr key={row}>
              {week.map((cell, column) => (
                <td
                  key={column}
                  className={`h-24 border border-hairline p-1.5 align-top ${cell.date ? "bg-bg" : "bg-surface"}`}
                >
                  {cell.date ? (
                    <>
                      <span
                        className={`inline-block rounded-full px-1.5 text-xs font-semibold ${
                          cell.isToday ? "bg-ink text-bg" : "text-muted"
                        }`}
                      >
                        {cell.day}
                        {cell.isToday ? <span className="sr-only"> today</span> : null}
                      </span>
                      <div className="mt-1 space-y-1.5">
                        {(on.get(cell.date) ?? []).map((job) => <Job key={`${job.slug}${job.cancelled}`} job={job} />)}
                      </div>
                    </>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 space-y-4 md:hidden">
        {on.size === 0 ? <p className="text-sm text-muted">No jobs this month.</p> : null}
        {[...on].map(([date, jobs]) => (
          <section key={date}>
            <h3 className="text-sm font-semibold text-text">
              {date === today ? "Today · " : ""}
              {named(DAY_NAME, date)}
            </h3>
            <div className="mt-1.5 space-y-2">
              {jobs.map((job) => <Job key={`${job.slug}${job.cancelled}`} job={job} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Filter({
  label,
  options,
  current,
  href,
}: {
  label: string;
  options: { id: string; name: string }[];
  current: string;
  href: (value: string) => string;
}) {
  return (
    <nav aria-label={label} className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="w-14 text-xs font-semibold text-muted">{label}</span>
      {[{ id: "", name: "All" }, ...options].map((one) => (
        <Link key={one.id} href={href(one.id)} aria-current={one.id === current ? "true" : undefined} className={pill(one.id === current)}>
          {one.name}
        </Link>
      ))}
    </nav>
  );
}

function Job({ job }: { job: MonthJob }) {
  const body = (
    <>
      <span className={`block text-xs font-semibold text-text ${job.cancelled ? "line-through" : ""}`}>
        {[job.time, job.house].filter(Boolean).join(" · ")}
      </span>
      <span className="mt-1 flex flex-wrap gap-1">
        {job.seats.map((seat) => (
          <span key={seat.person} className={`rounded-full px-1.5 py-0.5 text-[0.7rem] font-semibold ${TONE[seat.status]}`}>
            {shown(seat.person)}
            {seat.status === "accepted" || seat.status === "past" ? (
              <span className="sr-only"> {WORD[seat.status]}</span>
            ) : (
              ` ${WORD[seat.status]}`
            )}
          </span>
        ))}
      </span>
    </>
  );
  const box = "block rounded-box border border-hairline p-1.5";
  // A cancelled clean has no job page to open.
  return job.cancelled ? (
    <div className={`${box} bg-surface`}>{body}</div>
  ) : (
    <Link href={adminCleaningJobPath(job.slug)} className={`${box} bg-bg hover:bg-surface-2`}>{body}</Link>
  );
}
