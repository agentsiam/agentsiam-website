import Link from "next/link";
import {
  CleaningConfirm,
  CleaningMove,
  CleaningUndoMove,
  CleaningWhen,
  type Candidate,
} from "@/components/admin/cleaning-move";
import { CleaningMonth, CleaningViews, type MonthQuery } from "@/components/admin/cleaning-month";
import { CleaningHeading } from "@/components/admin/cleaning-tabs";
import { requireSession } from "@/lib/admin/guard";
import { acceptState } from "@/lib/cleaning/accept";
import {
  moveKey,
  movedAway,
  readAssignments,
  scheduleFor,
  type Assignment,
} from "@/lib/cleaning/assign";
import { syncCancelled, unseen, type Cancelled } from "@/lib/cleaning/cancelled";
import { lineOf } from "@/lib/cleaning/line";
import { knownPeople } from "@/lib/cleaning/devices";
import {
  accessFor,
  addDays,
  monthOf,
  parseDocument,
  propertyOf,
  sortVisits,
  todayInBangkok,
  visitSlug,
  type TeamDocument,
  type Visit,
} from "@/lib/cleaning/document";
import { englishLine } from "@/lib/cleaning/english";
import {
  ADMIN_CLEANING,
  adminCleaningJobPath,
  adminCleaningPersonPath,
} from "@/lib/cleaning/routes";
import { PERSON_KEY } from "@/lib/cleaning/session";
import { readNote, storeProblem } from "@/lib/cleaning/store";
import { dayWordsOf } from "@/lib/cleaning/thai-date";
import { applyWhen, readWhenMoves, type WhenMove } from "@/lib/cleaning/when";

/**
 * Paul's board: the next two weeks of cleans, one card per job, everyone on it and how each of
 * them has answered. What is waiting on him sits above it.
 *
 * Until December 2026 this address was the phones screen, with the declined cleans stacked on
 * top, and the only way to see the week was to open each person's messages page in turn. The
 * phones moved to /admin/cleaning/team, unchanged.
 *
 * **One card per job, not per person.** A slug is the date, the hour and the house, so the
 * cleaner and the laundry run on one turnover share it, and that is how a card collects both.
 * It is the same grouping the move logic already relies on: reassigning the clean never
 * reassigns the laundry.
 *
 * **Everything is read the way the phones read it.** Each person's schedule comes through
 * `scheduleFor`, so a clean Paul has moved or given away is shown where it now is, and her
 * answer comes from `acceptState` over that same list. The board and her phone cannot
 * disagree about who holds a clean or whether she said yes.
 *
 * **The "turned down" and "moved" lists still read the published documents**, exactly as they
 * did before, because they are the one place that has to show what the skill said before
 * anybody moved anything. The skill does not read the app's moves: that is open in the product
 * system, and these two lists say so in their own words until it is fixed. **Each clean is read
 * at the hour it stands at now**, though, because that is the clean she answered about. Read at
 * its published hour, as it was until 06/12/2026, a refusal of a clean Paul had moved in time
 * matched nothing and was missing from the list: on its day card only, inside the fortnight,
 * and nowhere at all beyond it.
 *
 * Never a door code. Whether a person has her own code for a house is read, as before, only
 * to warn before a clean is given to somebody who would see the job and not the number.
 */

export const dynamic = "force-dynamic";

/** How far ahead the board looks. Two weeks covers a weekly mid-stay slot twice and is what
 * fits on one screen; anything later still shows in the waiting list above. */
const BOARD_DAYS = 14;

type Status = "accepted" | "waiting" | "declined";

type Seat = {
  person: string;
  role: string;
  status: Status;
  at: string | null;
  /** Who in the admin recorded the yes, where she did not tap it herself. */
  confirmedBy: string | null;
  /** Who the skill published this clean to, when Paul has given it to this person instead. */
  givenBy: string | null;
  movedWhen: boolean;
  visit: Visit;
};

type Card = {
  slug: string;
  date: string;
  time: string;
  house: string | null;
  type: string | null;
  note: string | null;
  seats: Seat[];
};

/** "da" reads as "Da". Keys are the only English form of a name the store carries. */
function shown(person: string): string {
  return person.charAt(0).toUpperCase() + person.slice(1);
}

/** "Thu 3 Dec", short enough to sit on one line beside the day's cards. UTC because these
 * are calendar dates, the same rule as src/lib/cleaning/english.ts. */
const SHORT_DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const SHORT_DAY_NO_MONTH = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});

function shortDay(iso: string): string {
  return SHORT_DAY.format(Date.parse(`${iso}T00:00:00Z`));
}

/** "Fri 4 to Sun 6 Dec", with the month once when both ends share it. */
function dayRange(from: string, until: string): string {
  const start =
    from.slice(0, 7) === until.slice(0, 7)
      ? SHORT_DAY_NO_MONTH.format(Date.parse(`${from}T00:00:00Z`))
      : shortDay(from);
  return `${start} to ${shortDay(until)}`;
}

/** Where the LINE message about a cancelled clean stands. */
function lineWords(one: Cancelled, linked: boolean, today: string): string {
  if (one.toldAt) return `LINE sent ${stamp(one.toldAt)}`;
  if (one.date < today) return "Its date has passed, so no LINE message goes out";
  if (!linked) return "Not told: no LINE linked. Link it under Cleaning team";
  if (one.tellError) return `LINE not sent: ${one.tellError}`;
  return "LINE goes out at the next 09.00 run";
}

function stamp(iso: string | null): string {
  return iso ? iso.slice(0, 16).replace("T", " ") : "";
}

export default async function AdminCleaningBoardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession(ADMIN_CLEANING);
  const query = await searchParams;
  const asked = (name: string) => (typeof query[name] === "string" ? (query[name] as string) : "");

  const problem = storeProblem();
  if (problem) {
    return (
      <div>
        <CleaningHeading />
        <p className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {problem}
        </p>
      </div>
    );
  }

  // Everybody's cleans a month at a time. Paul, 17/12/2026. src/lib/cleaning/month.ts.
  const view = asked("view");
  if (view === "calendar" || view === "list") {
    const month: MonthQuery = {
      view,
      month: /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked("month")) ? asked("month") : monthOf(todayInBangkok()),
      person: PERSON_KEY.test(asked("person")) ? asked("person") : "",
      house: asked("house"),
      answer: (["accepted", "waiting", "declined"] as const).find((one) => one === asked("answer")) ?? "",
    };
    return (
      <div>
        <CleaningHeading />
        <CleaningViews current={view} query={month} />
        <CleaningMonth {...month} />
      </div>
    );
  }

  let people: string[] = [];
  let failure: string | null = null;
  try {
    people = await knownPeople();
  } catch (error) {
    failure = error instanceof Error ? error.message : "The store could not be read.";
  }

  const today = todayInBangkok();
  const last = addDays(today, BOARD_DAYS - 1);

  // **A read that failed is named on the screen, not drawn as nothing.** This page writes
  // nothing, so showing what it could read is safe; what is not safe is a board that looks
  // complete. A failed read of the moves drew every clean Paul had given away back under the
  // person who turned it down, which invites giving it away a second time.
  const unread: string[] = [];
  const nothing =
    <T,>(what: string, fallback: T) =>
    (): T => {
      unread.push(what);
      return fallback;
    };

  // Both views of every person: what the skill published, and what is in force now.
  const published = new Map<string, TeamDocument>();
  const schedules = new Map<string, TeamDocument>();
  for (const person of people) {
    const document = parseDocument(
      await readNote(person).catch(nothing(`${person}'s published schedule`, null)),
    );
    if (document) published.set(person, document);
    const schedule = await scheduleFor(person).catch(nothing(`${person}'s schedule`, null));
    if (schedule) schedules.set(person, schedule);
  }

  const moves = await readAssignments().catch(
    nothing("the cleans given to somebody else", new Map<string, Assignment>()),
  );
  const whens = await readWhenMoves().catch(
    nothing("the cleans moved to another hour", new Map<string, WhenMove>()),
  );

  /** Who could take this clean: everyone with a schedule to merge it into, her own name first,
   * which asks her again rather than moving anything. Codes never travel with a clean, so
   * whether each one holds her own code for that house is worked out per clean. */
  const candidatesFor = (owner: string, visit: Visit): Candidate[] =>
    [...schedules.entries()]
      .map(([one, theirs]) => ({
        person: one,
        role: theirs.role,
        hasCodes: accessFor(theirs, visit.property)?.ownCode === true,
        self: one === owner,
      }))
      .sort((a, b) => Number(b.self) - Number(a.self));

  // Cleans somebody had accepted that are gone, and who has not said she knows.
  const unacknowledged: { person: string; one: Cancelled; line: string }[] = [];
  for (const person of schedules.keys()) {
    const rows = await syncCancelled(person).catch(nothing(`${person}'s cancelled cleans`, [] as Cancelled[]));
    const left = unseen(rows);
    if (left.length === 0) continue;
    const linked = await lineOf(person).catch(() => null);
    for (const one of left) unacknowledged.push({ person, one, line: lineWords(one, Boolean(linked), today) });
  }
  unacknowledged.sort((a, b) => a.one.date.localeCompare(b.one.date) || a.person.localeCompare(b.person));

  // The board, and the waiting list, out of the schedules in force.
  const cards = new Map<string, Card>();
  const waitingLater: Array<{
    person: string;
    slug: string;
    date: string;
    time: string;
    line: string;
    house: string | null;
  }> = [];
  let waitingCount = 0;
  for (const [person, schedule] of schedules) {
    const state = await acceptState(person, schedule.visits).catch(
      nothing(`${person}'s answers`, {
        waiting: new Set<string>(),
        takenAt: new Map<string, string>(),
        declinedAt: new Map<string, string>(),
        confirmedBy: new Map<string, string>(),
      }),
    );
    for (const visit of schedule.visits) {
      if (visit.date < today) continue;
      const slug = visitSlug(visit);
      const house = propertyOf(schedule, visit)?.name ?? null;
      const status: Status = state.declinedAt.has(slug)
        ? "declined"
        : state.waiting.has(slug)
          ? "waiting"
          : "accepted";
      if (status === "waiting") {
        waitingCount += 1;
        if (visit.date > last) {
          waitingLater.push({ person, slug, date: visit.date, time: visit.time, line: englishLine(visit), house });
        }
      }
      if (visit.date > last) continue;
      const seat: Seat = {
        person,
        role: schedule.role,
        status,
        at:
          status === "declined"
            ? (state.declinedAt.get(slug) ?? null)
            : status === "accepted"
              ? (state.takenAt.get(slug) ?? null)
              : null,
        confirmedBy: state.confirmedBy.get(slug) ?? null,
        givenBy: visit.givenBy ?? null,
        movedWhen: Boolean(visit.movedTo),
        visit,
      };
      const card = cards.get(slug) ?? {
        slug,
        date: visit.date,
        time: visit.time,
        house,
        type: visit.type,
        note: visit.note,
        seats: [],
      };
      card.house ??= house;
      card.note ??= visit.note;
      card.seats.push(seat);
      cards.set(slug, card);
    }
  }

  waitingLater.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.person.localeCompare(b.person),
  );

  // Cleaning before laundry on a card, then by name, so a card reads the same every time.
  for (const card of cards.values()) {
    card.seats.sort(
      (a, b) =>
        Number(a.role === "laundry") - Number(b.role === "laundry") ||
        a.person.localeCompare(b.person),
    );
  }

  // Order the cards the way the phones order visits: by date, then by the published hour.
  const ordered = sortVisits(
    [...cards.values()].map((card) => ({ ...card.seats[0].visit, slug: card.slug })),
  ).map((visit) => cards.get(visit.slug as string) as Card);
  // A run of days with nothing on them is one row, "Fri 4 to Mon 14 Dec", so a quiet
  // fortnight does not bury its one clean under thirteen rows saying so. Today always stands
  // on its own, empty or not, because it is the row he looks for first.
  const days: Array<{ date: string; until: string | null; cards: Card[] }> = [];
  for (let i = 0; i < BOARD_DAYS; i += 1) {
    const date = addDays(today, i);
    const cards = ordered.filter((card) => card.date === date);
    const previous = days[days.length - 1];
    if (cards.length === 0 && previous && previous.cards.length === 0 && previous.date !== today) {
      previous.until = date;
      continue;
    }
    days.push({ date, until: null, cards });
  }

  // Declined and moved, out of the published documents, exactly as this screen always read them.
  const turnedDown: Array<{
    person: string;
    slug: string;
    line: string;
    date: string;
    house: string | null;
    at: string;
    candidates: Candidate[];
  }> = [];
  const moved: Array<{
    from: string;
    to: string;
    slug: string;
    line: string;
    date: string;
    house: string | null;
    at: string;
  }> = [];
  for (const [person, document] of published) {
    const visits = applyWhen(document.visits, whens, dayWordsOf(document) ?? undefined);
    const { declinedAt } = await acceptState(person, visits).catch(
      nothing(`${person}'s answers`, { declinedAt: new Map<string, string>() }),
    );
    for (const visit of visits) {
      if (visit.date < today) continue;
      const slug = visitSlug(visit);
      const house = propertyOf(document, visit)?.name ?? null;
      const move = moves.get(moveKey(slug, person));
      if (move && movedAway(move, person, visit)) {
        moved.push({ from: person, to: move.to, slug, line: englishLine(visit), date: visit.date, house, at: move.at });
        continue;
      }
      const at = declinedAt.get(slug);
      if (!at) continue;
      turnedDown.push({
        person,
        slug,
        line: englishLine(visit),
        date: visit.date,
        house,
        at,
        candidates: candidatesFor(person, visit),
      });
    }
  }
  turnedDown.sort((a, b) => a.date.localeCompare(b.date));
  moved.sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <CleaningHeading />
      <CleaningViews current="board" />

      {failure ? (
        <p className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {failure}
        </p>
      ) : null}
      {unread.length > 0 ? (
        <p
          role="alert"
          className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red"
        >
          The store did not answer for {[...new Set(unread)].join(", ")}, so this board is
          missing them. Nothing was changed. Reload the page before moving anything.
        </p>
      ) : null}
      {!failure && schedules.size === 0 ? (
        <p className="mt-4 rounded-panel border border-hairline bg-surface p-4 text-sm text-muted">
          Nothing is published yet. The cleaning-schedule skill publishes a schedule per person
          on every run; until it has, there is no board.
        </p>
      ) : null}

      {schedules.size > 0 ? (
        <p className="mt-4 text-sm text-text">
          <span className={turnedDown.length ? "font-semibold text-deep-red" : "text-muted"}>
            {turnedDown.length} turned down
          </span>
          <span className="text-muted"> · </span>
          <span className={waitingCount ? "font-semibold text-deep-gold" : "text-muted"}>
            {waitingCount} waiting for an answer
          </span>
          <span className="text-muted"> · </span>
          <span className={unacknowledged.length ? "font-semibold text-deep-red" : "text-muted"}>
            {unacknowledged.length} cancelled, not acknowledged
          </span>
          <span className="text-muted"> · {moved.length} moved by you</span>
        </p>
      ) : null}

      {turnedDown.length > 0 ? (
        <section className="mt-4 rounded-panel border border-deep-red/30 bg-wash-red p-4">
          <h2 className="text-sm font-semibold text-deep-red">
            Turned down, waiting for you to reassign
          </h2>
          <p className="mt-1 max-w-[60ch] text-xs text-deep-red">
            These are off her screens. Give one to another cleaner and it is on that person&apos;s
            schedule at once, waiting for her to accept. The cleaning-schedule skill does not see
            this and still publishes it under the old name.
          </p>
          <ul className="mt-3 space-y-2">
            {turnedDown.map((one) => (
              <li key={`${one.person}-${one.slug}`} className="rounded-inner bg-bg p-3 text-sm">
                <p className="font-semibold text-text">{one.line}</p>
                <p className="mt-1 text-xs text-muted">
                  {one.house ? `${one.house} · ` : ""}declined by{" "}
                  <Link href={adminCleaningPersonPath(one.person)} className="underline">
                    {shown(one.person)}
                  </Link>{" "}
                  on {stamp(one.at)}
                </p>
                <CleaningMove slug={one.slug} from={one.person} candidates={one.candidates} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {unacknowledged.length > 0 ? (
        <section className="mt-4 rounded-box border border-deep-red/30 bg-wash-red p-4">
          <h2 className="text-sm font-semibold text-deep-red">Cancelled, and they have not said they know</h2>
          <p className="mt-1 max-w-[60ch] text-xs text-deep-red">
            Each had accepted the clean. LINE messages go out once a day, at 09.00 in Chiang Mai.
            Call anyone whose clean is today or tomorrow morning, or who could not be reached.
          </p>
          <ul className="mt-3 space-y-2">
            {unacknowledged.map(({ person, one, line }) => (
              <li key={`${person}-${one.slug}`} className="rounded-box bg-bg p-3 text-sm">
                <p className="font-semibold text-text">{shown(person)}: {shortDay(one.date)}, {one.time}</p>
                <p className="mt-1 text-xs text-muted">
                  {one.house ? `${one.house} · ` : ""}accepted {stamp(one.acceptedAt)}, found cancelled {stamp(one.at)}
                </p>
                <p className={`mt-1 text-xs ${one.toldAt ? "text-muted" : "font-semibold text-deep-red"}`}>{line}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-6 space-y-3">
        {days.map((day) => (
          <section
            key={day.date}
            className={`grid gap-x-4 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)] ${
              day.cards.length === 0 ? "opacity-60" : ""
            }`}
          >
            <h2 className={day.cards.length === 0 ? "" : "sm:pt-2"}>
              {day.date === today ? "Today · " : ""}
              {day.until ? dayRange(day.date, day.until) : shortDay(day.date)}
            </h2>
            {day.cards.length === 0 ? (
              <p className="text-xs text-muted sm:pt-1">No cleans</p>
            ) : (
              <div className="space-y-2">
                {day.cards.map((card) => (
                  <JobCard key={card.slug} card={card} schedules={schedules} candidatesFor={candidatesFor} />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {waitingLater.length > 0 ? (
        <section className="mt-6 rounded-panel border border-hairline bg-surface p-4">
          <h2 className="text-sm font-semibold text-text">Later, still waiting for an answer</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {waitingLater.map((one) => (
              <li key={`${one.person}-${one.slug}`} className="text-text">
                {one.line}
                {one.house ? ` · ${one.house}` : ""} ·{" "}
                <Link href={adminCleaningPersonPath(one.person)} className="underline">
                  {shown(one.person)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {moved.length > 0 ? (
        <section className="mt-6 rounded-panel border border-hairline bg-surface p-4">
          <h2 className="text-sm font-semibold text-text">Moved to somebody else</h2>
          <p className="mt-1 max-w-[60ch] text-xs text-muted">
            The second name has these now. The skill still publishes them under the first, so
            this holds until the run changes; giving one back puts it where the skill says.
          </p>
          <ul className="mt-3 space-y-2">
            {moved.map((one) => (
              <li key={`${one.from}-${one.slug}`} className="rounded-inner bg-bg p-3 text-sm">
                <p className="font-semibold text-text">{one.line}</p>
                <p className="mt-1 text-xs text-muted">
                  {one.house ? `${one.house} · ` : ""}
                  {shown(one.from)} to{" "}
                  <Link href={adminCleaningPersonPath(one.to)} className="underline">
                    {shown(one.to)}
                  </Link>{" "}
                  on {stamp(one.at)}
                </p>
                <CleaningUndoMove slug={one.slug} from={one.from} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const STATUS_STYLE: Record<Status, string> = {
  accepted: "bg-wash-green text-deep-green",
  waiting: "bg-wash-gold text-deep-gold",
  declined: "bg-wash-red text-deep-red",
};

const STATUS_WORD: Record<Status, string> = {
  accepted: "accepted",
  waiting: "not answered",
  declined: "declined",
};

function JobCard({
  card,
  schedules,
  candidatesFor,
}: {
  card: Card;
  schedules: Map<string, TeamDocument>;
  candidatesFor: (owner: string, visit: Visit) => Candidate[];
}) {
  const needsYou = card.seats.some((seat) => seat.status !== "accepted");
  return (
    <article
      className={`rounded-panel border bg-bg p-4 ${
        card.seats.some((seat) => seat.status === "declined")
          ? "border-deep-red/40"
          : needsYou
            ? "border-deep-gold/40"
            : "border-hairline"
      }`}
    >
      {/* The headline opens the clean: the photographs of the work and the box the payment
          slip goes in are one tap from the board, which is what Paul asked for on 15/12/2026.
          The card cannot be one big link, because it already holds a disclosure and two
          forms, and an anchor around those swallows them. */}
      <Link
        href={adminCleaningJobPath(card.slug)}
        className="block text-sm font-semibold text-text underline decoration-hairline underline-offset-4 hover:decoration-text"
      >
        {card.time || "No hour"}
        {card.house ? ` · ${card.house}` : ""}
        {card.type ? <span className="font-normal text-muted"> · {card.type}</span> : null}
      </Link>
      {card.note ? <p className="mt-1 text-xs text-text">{card.note}</p> : null}
      <ul className="mt-2 space-y-1.5">
        {card.seats.map((seat) => {
          const schedule = schedules.get(seat.person);
          return (
            <li key={seat.person} className="text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href={adminCleaningPersonPath(seat.person)}
                  className="font-semibold text-text underline decoration-hairline underline-offset-2"
                >
                  {shown(seat.person)}
                </Link>
                <span className="text-xs text-muted">{seat.role}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[seat.status]}`}
                  title={seat.at ? stamp(seat.at) : undefined}
                >
                  {STATUS_WORD[seat.status]}
                </span>
                {seat.confirmedBy ? (
                  <span className="text-xs text-muted">confirmed by {seat.confirmedBy}</span>
                ) : null}
                {seat.status === "waiting" ? (
                  <CleaningConfirm
                    slug={card.slug}
                    person={seat.person}
                    date={seat.visit.date}
                    time={seat.visit.time}
                  />
                ) : null}
                {seat.givenBy ? (
                  <span className="text-xs text-muted">given by you, was {shown(seat.givenBy)}</span>
                ) : null}
                {seat.movedWhen ? <span className="text-xs text-muted">time moved by you</span> : null}
              </div>
              {/* The same two controls her messages page carries, folded so the board stays a
                  board. Her own name is first in the list and asks her again. */}
              {schedule ? (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-semibold text-muted">Change</summary>
                  <CleaningMove
                    slug={card.slug}
                    from={seat.person}
                    candidates={candidatesFor(seat.person, seat.visit)}
                  />
                  <CleaningWhen
                    slug={card.slug}
                    person={seat.person}
                    date={seat.visit.date}
                    time={seat.visit.time}
                    label={seat.visit.dayLabel ?? ""}
                    moved={seat.movedWhen}
                    composes={Boolean(dayWordsOf(schedule))}
                  />
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
