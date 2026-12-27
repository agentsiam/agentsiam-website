import Link from "next/link";
import { notFound } from "next/navigation";
import { JobComment } from "@/components/admin/job-comment";
import { CleaningConfirm, CleaningMove, CleaningWhen, type Candidate } from "@/components/admin/cleaning-move";
import { PhotoTiles } from "@/components/cleaning/photo-tiles";
import { requireSession } from "@/lib/admin/guard";
import { acceptState } from "@/lib/cleaning/accept";
import { scheduleFor } from "@/lib/cleaning/assign";
import { photoStillKept, VISIT_SLUG } from "@/lib/cleaning/comment-shape";
import { listComments, type Comment } from "@/lib/cleaning/comments";
import { knownPeople } from "@/lib/cleaning/devices";
import {
  accessFor,
  builtAtDigits,
  propertyOf,
  todayInBangkok,
  visitSlug,
  type TeamDocument,
  type Visit,
} from "@/lib/cleaning/document";
import { englishLine } from "@/lib/cleaning/english";
import { asVisit, pastVisits } from "@/lib/cleaning/history";
import { ADMIN_CLEANING, adminCleaningJobPath, adminCleaningPersonPath } from "@/lib/cleaning/routes";
import { storeProblem } from "@/lib/cleaning/store";
import { dayWordsOf } from "@/lib/cleaning/thai-date";

/**
 * One clean, everyone on it, and the two things Paul does before he pays for it.
 *
 * Paul, 15/12/2026: paying meant three screens. The board said a clean had happened and
 * linked to a person; her page listed every job she has ever had, newest first, with the
 * photographs and the payslip box somewhere down it; and the laundry on the same turnover
 * was a different person's page again. Looking at the work and sending the slip are one
 * action and were never in one place. This screen is that place.
 *
 * **Keyed on the slug.** The cleaner and the laundry on a turnover share it, so one screen
 * holds both seats, each with its own thread, because a payslip is private to the person it
 * pays. The board's cards group the same way and the move logic already relies on it.
 *
 * **A clean that has left her document still opens here.** A published schedule starts at
 * today, so by the time Paul pays, yesterday's clean is usually out of it; the ledger in
 * src/lib/cleaning/history.ts is what still has it, and without reading that there would be
 * no row to put the slip on. Her document wins where both carry it, because that is the
 * published row.
 *
 * **Never a door code.** Nothing here reads the access block. Whether a person holds her own
 * code for the house is read only to warn before a clean is given to somebody who would see
 * the job and not the number, the same as the board.
 */

export const dynamic = "force-dynamic";

type Seat = {
  person: string;
  role: string;
  visit: Visit;
  /** Null once the clean has left her document: she has no schedule row to move or re-time. */
  schedule: TeamDocument | null;
  status: "accepted" | "waiting" | "declined" | null;
  at: string | null;
  /** Who in the admin recorded the yes, where she did not tap it herself. */
  confirmedBy: string | null;
  /** The house as her ledger recorded it. A clean that has left her document has only its
   * property id, rebuilt from the slug, and `propertyOf` has nothing to resolve that against
   * once the house is off her schedule: the name would simply be missing on the one kind of
   * clean this screen exists for. The person screen keeps the same fallback. */
  ledgerHouse: string | null;
  comments: Comment[];
};

/** "da" reads as "Da". Keys are the only English form of a name the store carries. */
function shown(person: string): string {
  return person.charAt(0).toUpperCase() + person.slice(1);
}

function stamp(iso: string | null): string {
  return iso ? iso.slice(0, 16).replace("T", " ") : "";
}

const STATUS_STYLE = {
  accepted: "bg-wash-green text-deep-green",
  waiting: "bg-wash-gold text-deep-gold",
  declined: "bg-wash-red text-deep-red",
} as const;

const STATUS_WORD = {
  accepted: "accepted",
  waiting: "not answered",
  declined: "declined",
} as const;

export default async function AdminCleaningJobPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await requireSession(adminCleaningJobPath(slug));
  if (!VISIT_SLUG.test(slug)) notFound();

  const problem = storeProblem();
  if (problem) {
    return (
      <div>
        <Link href={ADMIN_CLEANING} className="text-sm font-semibold text-muted">
          Cleaning board
        </Link>
        <h1 className="mt-2">This clean</h1>
        <p className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {problem}
        </p>
      </div>
    );
  }

  // **A read that failed is named on the screen, not drawn as nothing**, the board's rule.
  // This page writes nothing itself, so it may show what it could read, never as if it were
  // all: a seat missing from a payment screen is a person who does not get paid.
  const unread: string[] = [];
  const nothing =
    <T,>(what: string, fallback: T) =>
    (): T => {
      unread.push(what);
      return fallback;
    };

  const today = todayInBangkok();
  const people = await knownPeople().catch(nothing("the team", [] as string[]));

  const schedules = new Map<string, TeamDocument>();
  for (const person of people) {
    const schedule = await scheduleFor(person).catch(nothing(`${person}'s schedule`, null));
    if (schedule) schedules.set(person, schedule);
  }

  const seats: Seat[] = [];
  for (const person of people) {
    const schedule = schedules.get(person) ?? null;
    const live = schedule?.visits.find((one) => visitSlug(one) === slug) ?? null;
    // Her ledger only when her document no longer carries it, which is the usual case by the
    // time a clean is paid for.
    const past = live
      ? null
      : ((await pastVisits(person).catch(nothing(`${person}'s past cleans`, []))).find(
          (one) => one.slug === slug,
        ) ?? null);
    const visit = live ?? (past ? asVisit(past) : null);
    if (!visit) continue;

    let status: Seat["status"] = null;
    let at: string | null = null;
    let confirmedBy: string | null = null;
    // Only for a clean still ahead of her. An unanswered prompt on a past date is a fact
    // about last week, and this screen is about paying for work that is already done.
    if (schedule && live && visit.date >= today) {
      const state = await acceptState(person, schedule.visits).catch(
        nothing(`${person}'s answers`, {
          waiting: new Set<string>(),
          takenAt: new Map<string, string>(),
          declinedAt: new Map<string, string>(),
          confirmedBy: new Map<string, string>(),
        }),
      );
      confirmedBy = state.confirmedBy.get(slug) ?? null;
      status = state.declinedAt.has(slug)
        ? "declined"
        : state.waiting.has(slug)
          ? "waiting"
          : "accepted";
      at =
        status === "declined"
          ? (state.declinedAt.get(slug) ?? null)
          : status === "accepted"
            ? (state.takenAt.get(slug) ?? null)
            : null;
    }

    seats.push({
      person,
      role: schedule?.role ?? "",
      visit,
      schedule: live ? schedule : null,
      status,
      at,
      confirmedBy,
      ledgerHouse: past?.house || null,
      comments: await listComments(slug, person).catch(
        nothing(`${person}'s messages`, [] as Comment[]),
      ),
    });
  }

  if (seats.length === 0) {
    return (
      <div>
        <Link href={ADMIN_CLEANING} className="text-sm font-semibold text-muted">
          Cleaning board
        </Link>
        <h1 className="mt-2">This clean</h1>
        <p className="mt-4 rounded-panel border border-hairline bg-surface p-4 text-sm text-muted">
          {unread.length > 0
            ? `The store did not answer for ${[...new Set(unread)].join(", ")}, so this clean cannot be shown. Reload the page.`
            : "Nobody holds this clean. It may have been moved, or the run that published it has changed."}
        </p>
      </div>
    );
  }

  // Cleaning before laundry, then by name, so the screen reads the same every time.
  seats.sort(
    (a, b) =>
      Number(a.role === "laundry") - Number(b.role === "laundry") ||
      a.person.localeCompare(b.person),
  );

  const lead = seats[0];
  const house =
    seats
      .map(
        (seat) =>
          (seat.schedule ? propertyOf(seat.schedule, seat.visit)?.name : null) ??
          seat.ledgerHouse,
      )
      .find(Boolean) ?? null;
  const note = seats.map((seat) => seat.visit.note).find(Boolean) ?? null;
  const done = lead.visit.date < today;

  /** Who this clean could go to instead. Codes never travel with a moved clean, so whether
   * each person holds her own for that house is worked out per clean. */
  const candidatesFor = (owner: string, visit: Visit): Candidate[] =>
    [...schedules.entries()]
      .map(([one, theirs]) => ({
        person: one,
        role: theirs.role,
        hasCodes: accessFor(theirs, visit.property)?.ownCode === true,
        self: one === owner,
      }))
      .sort((a, b) => Number(b.self) - Number(a.self));

  return (
    <div>
      <Link href={ADMIN_CLEANING} className="text-sm font-semibold text-muted">
        Cleaning board
      </Link>

      <h1 className="mt-2">{englishLine(lead.visit)}</h1>
      <p className="mt-2 text-sm text-muted">
        {lead.visit.date}
        {house ? ` · ${house}` : ""}
        {lead.visit.type ? ` · ${lead.visit.type}` : ""}
        {done ? " · done" : ""}
      </p>
      {note ? <p className="mt-2 max-w-[60ch] text-sm text-text">{note}</p> : null}
      <p className="mt-2 max-w-[60ch] text-sm text-muted">
        {done
          ? "Her photographs of the work are below. Send the payment slip on the person you are paying: it goes to her alone unless you tick it to everyone on the job."
          : "Everyone on this clean, and the conversation about it. Photographs of the work appear here as she sends them."}
      </p>

      {unread.length > 0 ? (
        <p
          role="alert"
          className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red"
        >
          The store did not answer for {[...new Set(unread)].join(", ")}, so this screen is
          missing them. Nothing was changed. Reload the page before paying or moving anything.
        </p>
      ) : null}

      <div className="mt-5 space-y-4">
        {seats.map((seat) => {
          // Everything on this job that carries a picture, newest first: the proof the work
          // was done and the proof the payment went, in the one place he is looking.
          const photos = seat.comments
            .filter((one) => photoStillKept(one.at))
            .flatMap((one) => one.images);
          return (
            <section
              key={seat.person}
              className="rounded-panel border border-hairline bg-bg p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2>
                  <Link
                    href={adminCleaningPersonPath(seat.person)}
                    className="underline decoration-hairline underline-offset-4"
                  >
                    {shown(seat.person)}
                  </Link>
                </h2>
                {seat.role ? <span className="text-sm text-muted">{seat.role}</span> : null}
                {seat.status ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[seat.status]}`}
                    title={seat.at ? stamp(seat.at) : undefined}
                  >
                    {STATUS_WORD[seat.status]}
                  </span>
                ) : null}
                {seat.confirmedBy ? (
                  <span className="text-xs text-muted">confirmed by {seat.confirmedBy}</span>
                ) : null}
                {seat.status === "waiting" ? (
                  <CleaningConfirm
                    slug={slug}
                    person={seat.person}
                    date={seat.visit.date}
                    time={seat.visit.time}
                  />
                ) : null}
                {seat.visit.givenBy ? (
                  <span className="text-xs text-muted">
                    given by you, was {shown(seat.visit.givenBy)}
                  </span>
                ) : null}
                {seat.visit.movedTo ? (
                  <span className="text-xs text-muted">time moved by you</span>
                ) : null}
              </div>

              {/* The work, above the conversation. On a phone this is what he came for, and
                  scrolling a thread to find four tiles is the thing this screen replaces. */}
              <div className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Photos on this job
                </p>
                {photos.length > 0 ? (
                  <PhotoTiles paths={photos} />
                ) : (
                  <p className="mt-2 text-sm text-muted">
                    None yet. Photographs are kept for a month and then deleted.
                  </p>
                )}
              </div>

              {seat.comments.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {seat.comments.map((comment) => (
                    <li
                      key={comment.id}
                      className={`rounded-inner p-3 text-sm ${
                        comment.by === "agentsiam" ? "bg-wash-gold" : "bg-surface"
                      }`}
                    >
                      <p className="text-xs font-semibold text-muted">
                        {comment.name}
                        {builtAtDigits(comment.at) ? ` · ${builtAtDigits(comment.at)}` : ""}
                        {comment.by === "agentsiam"
                          ? comment.to
                            ? ` · only ${comment.to}`
                            : " · everyone on this job"
                          : ""}
                      </p>
                      {comment.body ? (
                        <p className="mt-1 whitespace-pre-wrap text-text">{comment.body}</p>
                      ) : null}
                      {/* Only while the month it is kept for lasts, the same as her screen:
                          after that the sweep has taken them and a broken image is worse
                          than none. */}
                      {photoStillKept(comment.at) ? (
                        <PhotoTiles paths={comment.images} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              <JobComment
                person={seat.person}
                slug={slug}
                placeholder={
                  done
                    ? `Payment slip for ${shown(seat.person)}, or a message about this clean`
                    : `Message ${shown(seat.person)} about this clean`
                }
              />

              {/* The same two controls the board folds away, and only while the clean is
                  still ahead of her: a clean already done cannot be moved or re-timed. */}
              {seat.schedule && seat.visit.date >= today ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-muted">
                    Change who, or when
                  </summary>
                  <CleaningMove
                    slug={slug}
                    from={seat.person}
                    candidates={candidatesFor(seat.person, seat.visit)}
                  />
                  <CleaningWhen
                    slug={slug}
                    person={seat.person}
                    date={seat.visit.date}
                    time={seat.visit.time}
                    label={seat.visit.dayLabel ?? ""}
                    moved={Boolean(seat.visit.movedTo)}
                    composes={Boolean(dayWordsOf(seat.schedule))}
                  />
                </details>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
