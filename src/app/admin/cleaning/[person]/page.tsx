import Link from "next/link";
import { notFound } from "next/navigation";
import { JobComment } from "@/components/admin/job-comment";
import { CleaningConfirm, CleaningMove, CleaningWhen, type Candidate } from "@/components/admin/cleaning-move";
import { englishLine } from "@/lib/cleaning/english";
import { syncCancelled, type Cancelled } from "@/lib/cleaning/cancelled";
import { acceptState } from "@/lib/cleaning/accept";
import { scheduleFor } from "@/lib/cleaning/assign";
import { dayWordsOf } from "@/lib/cleaning/thai-date";
import { knownPeople } from "@/lib/cleaning/devices";
import { asVisit, before, pastVisits } from "@/lib/cleaning/history";
import { PhotoTiles } from "@/components/cleaning/photo-tiles";
import { requireSession } from "@/lib/admin/guard";
import { photoStillKept } from "@/lib/cleaning/comment-shape";
import { listComments } from "@/lib/cleaning/comments";
import {
  accessFor,
  builtAtDigits,
  propertyOf,
  sortVisits,
  todayInBangkok,
  visitSlug,
  type TeamDocument,
  type Visit,
} from "@/lib/cleaning/document";
import {
  ADMIN_CLEANING,
  adminCleaningJobPath,
  adminCleaningPersonPath,
} from "@/lib/cleaning/routes";
import { PERSON_KEY } from "@/lib/cleaning/session";
import { storeProblem } from "@/lib/cleaning/store";

/**
 * One person's cleans, and the conversation about each.
 *
 * Paul's instruction, 17/11/2026: a comment section where an AgentSiam colleague and the
 * cleaning lady can talk. Her phone is one end of it and this is the other.
 *
 * **It is its own screen on purpose.** The phones screen says in its own words that it
 * carries no door code and no schedule, and that is worth keeping: it is device bookkeeping
 * and nothing else. Answering a message about a clean cannot work that way, because a
 * thread with no job attached is a thread nobody can act on, so the job lines are here and
 * this page says so rather than quietly widening the other one.
 *
 * **Still no door code.** The access block is not read here and not rendered here. The only
 * thing this page adds to what Paul already knows is which of her jobs a message is about,
 * and he wrote the schedule those jobs came from.
 */

export const dynamic = "force-dynamic";

export default async function AdminCleaningPersonPage({
  params,
}: {
  params: Promise<{ person: string }>;
}) {
  const { person } = await params;
  await requireSession(adminCleaningPersonPath(person));
  if (!PERSON_KEY.test(person)) notFound();

  const problem = storeProblem();
  // **A read that failed is named on the screen**, the same rule as the board's: this page
  // writes nothing itself, so it may show what it could read, but never as if it were all.
  const unread: string[] = [];
  const nothing =
    <T,>(what: string, fallback: T) =>
    (): T => {
      unread.push(what);
      return fallback;
    };
  // Her schedule as she sees it, moves included, so a clean somebody gave her is a clean he
  // can write to her about. The screen above this one reads the published documents instead,
  // because that is the one place that has to show what the skill said.
  const document = problem
    ? null
    : await scheduleFor(person).catch(nothing("her schedule", null));
  // Whether her document carries the skill's own weekday and month words, which is what
  // decides if a day Paul moves a clean to can be said in Thai without him writing it.
  const composes = Boolean(document && dayWordsOf(document));

  const today = todayInBangkok();
  // **The cleans she has already done, out of her ledger.** A published document starts at
  // today, so the clean he is paying her for has usually left it by the time he pays: without
  // this there is no row to put the payslip on, which is the half of that flow that lives on
  // this screen. src/lib/cleaning/history.ts says why the app keeps them. A clean the
  // document still carries wins, because it is the published row.
  const cancelled = document
    ? await syncCancelled(person).catch(nothing("her cancelled cleans", [] as Cancelled[]))
    : [];
  const live = new Set([
    ...(document?.visits ?? []).map((visit) => visitSlug(visit)),
    ...cancelled.map((one) => one.slug),
  ]);
  const remembered = document
    ? before(await pastVisits(person).catch(nothing("her past cleans", [])), today).filter(
        (one) => !live.has(one.slug),
      )
    : [];
  const visits = document
    ? [...sortVisits([...remembered.map(asVisit), ...document.visits])].reverse()
    : [];
  const houses = new Map(remembered.filter((one) => one.house).map((one) => [one.slug, one.house]));

  // **Who this clean could go to instead.** Paul, 19/11/2026: ป้า is the backup cleaner, she
  // has no prioritisation, and she is assigned the work by hand. Until now a clean could only
  // be moved after somebody turned it down, which is the other way round: a backup exists to
  // be given work nobody has refused. So every clean still ahead of her carries the control
  // here, and the one on the first screen stays for the ones that came back.
  //
  // Everyone with a schedule of her own, because a moved clean is merged into a published
  // document and there is nothing to merge it into otherwise. Her own name is first and asks
  // her again rather than moving anything.
  const schedules = new Map<string, TeamDocument>();
  for (const one of document ? await knownPeople().catch(() => [person]) : []) {
    const theirs =
      one === person ? document : await scheduleFor(one).catch(nothing(`${one}'s schedule`, null));
    if (theirs) schedules.set(one, theirs);
  }
  /** Worked out per clean, because whether she has the codes depends on which house it is at,
   * and codes never travel with a moved clean. */
  const candidatesFor = (visit: Visit): Candidate[] =>
    [...schedules.entries()]
      .map(([one, theirs]) => ({
        person: one,
        role: theirs.role,
        // Her own code for that house, not merely a block: the gate alone is the property's.
        hasCodes: accessFor(theirs, visit.property)?.ownCode === true,
        self: one === person,
      }))
      .sort((a, b) => Number(b.self) - Number(a.self));
  // Her side of the agreement, which is the half of this screen that was missing: it has
  // always said what was scheduled and never whether she had answered.
  const { waiting, takenAt, declinedAt, confirmedBy } = document
    ? await acceptState(person, document.visits).catch(
        nothing("her answers", {
          waiting: new Set<string>(),
          takenAt: new Map<string, string>(),
          declinedAt: new Map<string, string>(),
          confirmedBy: new Map<string, string>(),
        }),
      )
    : {
        waiting: new Set<string>(),
        takenAt: new Map<string, string>(),
        declinedAt: new Map<string, string>(),
        confirmedBy: new Map<string, string>(),
      };
  const threads = await Promise.all(
    visits.map(async (visit) => ({
      visit,
      slug: visitSlug(visit),
      comments: await listComments(visitSlug(visit), person).catch(
        nothing("some of the messages", [] as Awaited<ReturnType<typeof listComments>>),
      ),
    })),
  );

  return (
    <div>
      <Link href={ADMIN_CLEANING} className="text-sm font-semibold text-muted">
        Cleaning board
      </Link>
      {/* No size or family: src/app/admin/admin.css sets every h1 in the admin. */}
      <h1 className="mt-2">Messages with {person}</h1>
      <p className="mt-2 max-w-[60ch] text-sm text-muted">
        Her jobs, newest first, each with the conversation about it. She sees the same thread
        on the job screen in her app, and anything sent here is signed AgentSiam. No door code
        is on this page.
      </p>

      {problem ? (
        <p className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {problem}
        </p>
      ) : null}

      {unread.length > 0 ? (
        <p
          role="alert"
          className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red"
        >
          The store did not answer for {[...new Set(unread)].join(", ")}, so this page is
          missing them. Nothing was changed. Reload the page before moving anything.
        </p>
      ) : null}

      {!problem && !document && unread.length === 0 ? (
        <p className="mt-4 rounded-panel border border-hairline bg-surface p-4 text-sm text-muted">
          Nothing is published for {person}, so there are no jobs to talk about. The
          cleaning-schedule skill publishes a document per person on every run.
        </p>
      ) : null}

      {cancelled.length > 0 ? (
        <section className="mt-4 rounded-box border border-hairline p-4">
          <h2>Cancelled after she accepted</h2>
          <ul className="mt-2 space-y-1 text-sm text-text">
            {cancelled.map((one) => (
              <li key={one.slug}>
                {one.date.split("-").reverse().join("/")}, {one.time}
                {one.house ? `, ${one.house}` : ""}:{" "}
                <span className={one.seenAt ? "text-muted" : "font-semibold text-deep-red"}>
                  {one.seenAt ? `acknowledged ${builtAtDigits(one.seenAt)}` : "not acknowledged"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 space-y-4">
        {threads.map(({ visit, slug, comments }) => {
          const house =
            (document ? propertyOf(document, visit) : null) ??
            (houses.get(slug) ? { id: "", name: houses.get(slug) as string } : null);
          return (
            <section
              key={slug}
              className={`rounded-panel border border-hairline bg-bg p-4 ${
                visit.date < today ? "opacity-60" : ""
              }`}
            >
              {/* The English line: his screen is English throughout, and a clean moved to
                  another day has no published line left that names its date. */}
              <Link
                href={adminCleaningJobPath(slug)}
                className="block text-sm font-semibold text-text underline decoration-hairline underline-offset-4 hover:decoration-text"
              >
                {englishLine(visit)}
              </Link>
              <p className="mt-1 text-xs text-muted">
                {visit.date}
                {house ? ` · ${house.name}` : ""}
                {visit.type ? ` · ${visit.type}` : ""}
                {comments.length > 0 ? ` · ${comments.length} message${comments.length === 1 ? "" : "s"}` : ""}
              </p>
              {/* How she answered, and when, and nothing at all for a clean that has already
                  happened: an unanswered prompt on a past date is a fact about last week and
                  not something to chase.

                  **A decline is the one line on this screen that is waiting on you.** She has
                  answered, so nothing is pending on her phone, and the app cannot move a
                  clean to somebody else: the rule that decides who cleans what is the
                  cleaning-schedule skill's, so a declined clean stays hers until you change
                  the run. It is in red for that reason and not because she did anything
                  wrong. */}
              {visit.date >= today ? (
                <p
                  className={`mt-1 text-xs font-semibold ${
                    declinedAt.has(slug)
                      ? "text-deep-red"
                      : waiting.has(slug)
                        ? "text-deep-gold"
                        : "text-muted"
                  }`}
                >
                  {declinedAt.has(slug)
                    ? `Declined ${(declinedAt.get(slug) ?? "").slice(0, 16).replace("T", " ")}`
                    : waiting.has(slug)
                      ? "Not answered yet"
                      : `Accepted ${(takenAt.get(slug) ?? "").slice(0, 16).replace("T", " ")}${confirmedBy.has(slug) ? `, confirmed by ${confirmedBy.get(slug)}` : ""}`}
                </p>
              ) : null}
              {visit.date >= today && waiting.has(slug) ? (
                <p className="mt-2 flex flex-wrap items-center gap-2">
                  <CleaningConfirm slug={slug} person={person} date={visit.date} time={visit.time} />
                </p>
              ) : null}

              {visit.date >= today ? (
                <CleaningMove slug={slug} from={person} candidates={candidatesFor(visit)} />
              ) : null}

              {visit.date >= today ? (
                <CleaningWhen
                  slug={slug}
                  person={person}
                  date={visit.date}
                  time={visit.time}
                  label={visit.dayLabel ?? ""}
                  moved={Boolean(visit.movedTo)}
                  composes={composes}
                />
              ) : null}

              {comments.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {comments.map((comment) => (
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
                          than none. The same tiles her phone shows, so a thread reads the
                          same from both ends. */}
                      {photoStillKept(comment.at) ? (
                        <PhotoTiles paths={comment.images} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              <JobComment person={person} slug={slug} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
