import Link from "next/link";
import { addMonths, monthOf, monthWeeks, todayInBangkok } from "@/lib/cleaning/document";
import { askedWords } from "@/lib/cleaning/line";
import { monthBoard, type MonthBoard, type MonthJob, type MonthStatus } from "@/lib/cleaning/month";
import { ADMIN_CLEANING, adminCleaningJobPath } from "@/lib/cleaning/routes";

/**
 * Everybody's cleans a month at a time, as a calendar or a list, and above all **which are accepted
 * and which are not**: Paul, 17/12/2026, that is what he opens it for. So a job wears the colour of
 * its least settled answer, red over gold over green, with a mark beside every name for an eye that
 * does not tell the colours apart, and the counts at the top are the filters.
 *
 * On a phone a seventh of the width holds no name, so the calendar there is coloured marks, each day
 * a link down to its jobs in the list beneath.
 *
 * It only shows. Giving a clean to somebody else is on the job, one tap away.
 */

export type MonthView = "calendar" | "list";
export type MonthAnswer = "" | "accepted" | "waiting" | "declined";
export type MonthQuery = { view: MonthView; month: string; person: string; house: string; answer: MonthAnswer };

const pill = (on: boolean) =>
  `whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-150 ${
    on ? "border-ink bg-ink text-bg" : "border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text"
  }`;

/** The address of a month with its filters. */
function monthHref(query: MonthQuery): string {
  const sent = new URLSearchParams({ view: query.view, month: query.month });
  if (query.person) sent.set("person", query.person);
  if (query.house) sent.set("house", query.house);
  if (query.answer) sent.set("answer", query.answer);
  return `${ADMIN_CLEANING}?${sent}`;
}

/** The board, the calendar or the list, on one address. The calendar and the list keep each other's
 * month and filters. */
export function CleaningViews({ current, query }: { current: "board" | MonthView; query?: MonthQuery }) {
  const to = (view: MonthView) => (query ? monthHref({ ...query, view }) : `${ADMIN_CLEANING}?view=${view}`);
  const views = [
    ["board", "Next 14 days", ADMIN_CLEANING],
    ["calendar", "Calendar", to("calendar")],
    ["list", "List", to("list")],
  ] as const;
  return (
    <nav aria-label="Views" className="mt-4 flex gap-1.5">
      {views.map(([key, label, address]) => (
        <Link key={key} href={address} aria-current={key === current ? "page" : undefined} className={pill(key === current)}>
          {label}
        </Link>
      ))}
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
const MARK: Record<MonthStatus, string> = { accepted: "✓", waiting: "?", declined: "✕", past: "", cancelled: "" };
const TEXT: Record<MonthStatus, string> = {
  accepted: "text-deep-green", waiting: "text-deep-gold", declined: "text-deep-red", past: "text-muted", cancelled: "text-muted",
};
const BOX: Record<MonthStatus, string> = {
  accepted: "border-deep-green/40 bg-wash-green",
  waiting: "border-deep-gold/50 bg-wash-gold",
  declined: "border-deep-red/50 bg-wash-red",
  past: "border-hairline bg-surface",
  cancelled: "border-hairline bg-surface",
};

/** A job stands at its least settled answer: accepted only when everybody on it has said yes. */
function standing(job: MonthJob): MonthStatus {
  const order: MonthStatus[] = ["declined", "waiting", "accepted", "past", "cancelled"];
  return order.find((status) => job.seats.some((seat) => seat.status === status)) ?? "past";
}

export async function CleaningMonth({ view, month, person, house, answer }: MonthQuery) {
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
  const href = (change: Partial<MonthQuery>) => monthHref({ view, month, person, house, answer, ...change });
  const jobs = answer ? board.jobs.filter((job) => standing(job) === answer) : board.jobs;
  // Whether LINE has told each person about what she has not answered. Without it the list still stands.
  const line = new Map<string, (slug: string) => string>();
  for (const one of board.people) line.set(one, await askedWords(one).catch(() => () => ""));
  const on = new Map<string, MonthJob[]>();
  for (const job of jobs) on.set(job.date, [...(on.get(job.date) ?? []), job]);
  const having = (status: MonthStatus) => board.jobs.filter((job) => standing(job) === status).length;
  const answers = [
    ["", "All", board.jobs.length, "text-text border-border bg-bg"],
    ["accepted", "✓ Accepted", having("accepted"), `${TEXT.accepted} ${BOX.accepted}`],
    ["waiting", "? Not answered", having("waiting"), `${TEXT.waiting} ${BOX.waiting}`],
    ["declined", "✕ Declined", having("declined"), `${TEXT.declined} ${BOX.declined}`],
  ] as const;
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

      <nav aria-label="Answer" className="mt-4 grid grid-cols-2 gap-2 sm:flex">
        {answers.map(([key, label, count, tone]) => (
          <Link
            key={key}
            href={href({ answer: key })}
            aria-current={key === answer ? "true" : undefined}
            className={`rounded-inner border px-4 py-2 sm:min-w-36 ${tone} ${key === answer ? "ring-2 ring-ink" : ""}`}
          >
            <span className="block text-xl font-semibold">{count}</span>
            <span className="block text-xs font-semibold">{label}</span>
          </Link>
        ))}
      </nav>
      <p className="mt-2 max-w-[60ch] text-xs text-muted">
        Jobs, not people. A job is accepted when everybody on it has said yes. Past and cancelled jobs
        are grey, and only under All.
      </p>
      {until && until < `${month}-31` && month >= monthOf(today) ? (
        <p className="mt-1 text-sm text-muted">
          The last job in the published schedules is on {until.split("-").reverse().join("/")}. Later
          days are empty until a newer schedule is published.
        </p>
      ) : null}
      {!until ? <p className="mt-1 text-sm text-muted">No schedule with a job in it is published.</p> : null}

      {view === "calendar" ? (
        <table className="mt-4 w-full table-fixed border-collapse">
          <thead>
            <tr>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <th key={day} scope="col" className="px-1 pb-1 text-left text-xs font-semibold text-muted">{day}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthWeeks([], month, today).map((week, row) => (
              <tr key={row}>
                {week.map((cell, column) => (
                  <td
                    key={column}
                    className={`h-14 border border-hairline p-1 align-top md:h-24 md:p-1.5 ${cell.date ? "bg-bg" : "bg-surface"}`}
                  >
                    {cell.date ? <Day date={cell.date} day={cell.day} isToday={cell.isToday} jobs={on.get(cell.date) ?? []} /> : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <div className={`mt-5 space-y-4 ${view === "calendar" ? "md:hidden" : "max-w-3xl"}`}>
        {on.size === 0 ? <p className="text-sm text-muted">No jobs here this month.</p> : null}
        {[...on].map(([date, those]) => (
          <section key={date} id={`day-${date}`} className="scroll-mt-32 gap-4 sm:grid sm:grid-cols-[8rem_minmax(0,1fr)]">
            <h3 className="text-sm font-semibold text-text sm:pt-2">
              {date === today ? "Today · " : ""}
              {named(DAY_NAME, date)}
            </h3>
            <div className="mt-1.5 space-y-2 sm:mt-0">
              {those.map((job) => <Job key={`${job.slug}${job.cancelled}`} job={job} wide line={line} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** One day of the calendar: the jobs on a computer, a coloured mark for each on a phone. */
function Day({ date, day, isToday, jobs }: { date: string; day: number | null; isToday: boolean; jobs: MonthJob[] }) {
  const number = (
    <span className={`inline-block rounded-full px-1.5 text-xs font-semibold ${isToday ? "bg-ink text-bg" : "text-muted"}`}>
      {day}
      {isToday ? <span className="sr-only"> today</span> : null}
    </span>
  );
  if (jobs.length === 0) return number;
  return (
    <>
      <a href={`#day-${date}`} className="block h-full md:hidden">
        {number}
        <span className="mt-0.5 flex flex-wrap gap-0.5">
          {jobs.map((job) => {
            const status = standing(job);
            return (
              <span
                key={`${job.slug}${job.cancelled}`}
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs font-bold ${BOX[status]} ${TEXT[status]}`}
              >
                <span aria-hidden>{MARK[status] || "·"}</span>
                <span className="sr-only">{WORD[status]}</span>
              </span>
            );
          })}
        </span>
      </a>
      <div className="hidden md:block">
        {number}
        <div className="mt-1 space-y-1.5">
          {jobs.map((job) => <Job key={`${job.slug}${job.cancelled}`} job={job} />)}
        </div>
      </div>
    </>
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

function Job({
  job,
  wide = false,
  line,
}: {
  job: MonthJob;
  wide?: boolean;
  line?: Map<string, (slug: string) => string>;
}) {
  const status = standing(job);
  const body = (
    <>
      <span className={`block font-semibold text-text ${wide ? "text-sm" : "text-xs"} ${job.cancelled ? "line-through" : ""}`}>
        {[job.time, job.house].filter(Boolean).join(" · ")}
      </span>
      <span className={wide ? "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm" : "mt-0.5 block text-xs"}>
        {job.seats.map((seat) => (
          <span key={seat.person} className={`font-semibold ${wide ? "" : "block"} ${TEXT[seat.status]}`}>
            {MARK[seat.status] ? <span aria-hidden>{MARK[seat.status]} </span> : null}
            {shown(seat.person)}
            {wide ? (
              <span className="font-normal">
                {" "}
                {[seat.role, WORD[seat.status], seat.status === "waiting" ? line?.get(seat.person)?.(job.slug) : ""]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            ) : (
              <span className="sr-only"> {WORD[seat.status]}</span>
            )}
          </span>
        ))}
      </span>
    </>
  );
  const box = `block rounded-box border ${wide ? "p-3" : "p-1.5"} ${BOX[status]}`;
  // A cancelled clean has no job page to open.
  return job.cancelled ? (
    <div className={box}>{body}</div>
  ) : (
    <Link href={adminCleaningJobPath(job.slug)} className={`${box} transition-opacity duration-150 hover:opacity-80`}>{body}</Link>
  );
}
