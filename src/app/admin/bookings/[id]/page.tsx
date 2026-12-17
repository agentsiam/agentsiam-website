import Link from "next/link";
import { notFound } from "next/navigation";
import { LogMessage, NewIssue } from "@/components/admin/issue-forms";
import { IssueList } from "@/components/admin/issue-list";
import { Problem } from "@/components/admin/problem";
import { PhotoTiles } from "@/components/cleaning/photo-tiles";
import { requireSession } from "@/lib/admin/guard";
import { bookingWithInvoice } from "@/lib/beds24";
import { acceptState } from "@/lib/cleaning/accept";
import { scheduleFor } from "@/lib/cleaning/assign";
import { photoStillKept } from "@/lib/cleaning/comment-shape";
import { listComments, type Comment } from "@/lib/cleaning/comments";
import { knownPeople } from "@/lib/cleaning/devices";
import { propertyFromSlug, todayInBangkok, visitSlug } from "@/lib/cleaning/document";
import { pastVisits } from "@/lib/cleaning/history";
import { ADMIN_CLEANING_TRANSFERS, adminCleaningPersonPath } from "@/lib/cleaning/routes";
import { storeProblem } from "@/lib/cleaning/store";
import { listIssues } from "@/lib/issues/issues";
import { ADMIN_BOOKINGS, adminBookingPath } from "@/lib/issues/routes";
import { extraLines, guestName, isLive } from "@/lib/issues/stay";
import { dayMonthYear } from "@/lib/issues/words";
import { readDetails, standing } from "@/lib/transfers/details";
import { readTransfers } from "@/lib/transfers/lines";

/**
 * One stay on one page: what the guest gets, every clean on it and how each person answered, the
 * transfers, what the team wrote, and the issues.
 *
 * Read from where each thing lives and stored nowhere else: the stay and its extras from the
 * booking, the cleans from the schedules in force, the issues from the log.
 *
 * **What AgentSiam sent the team is not here**, a payslip above all: only the team's own messages
 * are listed, because those are the ones that can be an issue.
 */

export const dynamic = "force-dynamic";

const TYPE_WORDS: Record<string, string> = { turnover: "Turnover", midstay: "During the stay" };

type Clean = { slug: string; date: string; time: string; type: string | null; people: { key: string; answer: string }[] };

export default async function AdminBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) notFound();
  await requireSession(adminBookingPath(Number(id)));

  let stay;
  try {
    stay = await bookingWithInvoice(Number(id));
  } catch {
    return <Problem>The booking could not be read. Reload the page.</Problem>;
  }
  if (!stay || !stay.arrival || !stay.departure) notFound();
  const { arrival, departure } = stay;
  const booking = Number(id);
  const today = todayInBangkok();

  const unread = new Set<string>();
  const missing = <T,>(what: string, fallback: T) => (): T => {
    unread.add(what);
    return fallback;
  };
  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  const cleans = new Map<string, Clean>();
  const add = (slug: string, clean: Omit<Clean, "slug" | "people">, key: string, answer: string) => {
    const one = cleans.get(slug) ?? { slug, ...clean, people: [] };
    if (!one.people.some((seat) => seat.key === key)) one.people.push({ key, answer });
    cleans.set(slug, one);
  };
  for (const key of await knownPeople().catch(missing("the team", [] as string[]))) {
    const schedule = await scheduleFor(key).catch(missing(`${key}'s schedule`, null));
    const mine = (schedule?.visits ?? []).filter((visit) => visit.booking === String(booking));
    if (mine.length > 0 && schedule) {
      const state = await acceptState(key, schedule.visits).catch(missing(`${key}'s answers`, null));
      for (const visit of mine) {
        const slug = visitSlug(visit);
        const answer = visit.date < today || !state ? ""
          : state.declinedAt.has(slug) ? "turned it down"
          : state.waiting.has(slug) ? "not answered" : "accepted";
        add(slug, visit, key, answer);
      }
    }
    // A clean already done has left the schedule and is in her ledger, which holds no booking id,
    // so it is found by its day and its house: the arrival's turnover up to the day before leaving.
    for (const past of await pastVisits(key).catch(missing(`${key}'s past cleans`, []))) {
      const house = propertyFromSlug(past.slug);
      if (past.date < arrival || past.date >= departure || past.date >= today) continue;
      if (house && stay.propertyId && house !== String(stay.propertyId)) continue;
      add(past.slug, { date: past.date, time: past.time, type: null }, key, "");
    }
  }
  const list = [...cleans.values()].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const messages: { clean: Clean; person: string; comment: Comment }[] = [];
  for (const clean of list) {
    const seen = new Set<string>();
    for (const seat of clean.people) {
      for (const comment of await listComments(clean.slug, seat.key).catch(missing("the team's messages", [] as Comment[]))) {
        if (comment.by !== "team" || seen.has(comment.id)) continue;
        seen.add(comment.id);
        messages.push({ clean, person: seat.key, comment });
      }
    }
  }

  const { transfers, unreadable } = readTransfers([stay], "0000-01-01");
  const rides = await Promise.all(
    transfers.map(async (one) => {
      const details = await readDetails(one.id).catch(missing("a transfer's details", null));
      return { one, details, now: details ? standing(one, details, today) : null };
    }),
  );
  const everyIssue = await listIssues().catch(missing("the issue log", null));
  const issues = (everyIssue ?? []).filter((one) => one.booking === booking);
  const logged = new Set((everyIssue ?? []).map((one) => one.source));
  const extras = extraLines(stay);

  return (
    <div>
      <Link href={ADMIN_BOOKINGS} className="text-sm font-semibold text-muted">Bookings</Link>
      <h1 className="mt-2">{guestName(stay)}</h1>
      <p className="mt-1 text-sm text-text">
        {dayMonthYear(arrival)} to {dayMonthYear(departure)}
        {stay.referer ? `, ${stay.referer}` : ""}, {stay.numAdult ?? 0} adults
        {stay.numChild ? `, ${stay.numChild} children` : ""}. Booking {booking}.
      </p>
      {isLive(stay) ? null : <div className="mt-4"><Problem>This booking is {stay.status || "not live"}.</Problem></div>}
      {unread.size > 0 ? (
        <div className="mt-4">
          <Problem>The store did not answer for {[...unread].join(", ")}, so this page is missing them. Reload it.</Problem>
        </div>
      ) : null}

      <section className="mt-6">
        <h2>Issues</h2>
        {everyIssue && issues.length === 0 ? <p className="mt-2 text-sm text-muted">None logged on this stay.</p> : null}
        <IssueList issues={issues} />
        <NewIssue booking={booking} />
      </section>

      <section className="mt-6">
        <h2>Extras on the invoice</h2>
        {extras.length === 0 ? <p className="mt-2 text-sm text-muted">None.</p> : null}
        <ul className="mt-2 space-y-1 text-sm text-text">
          {extras.map((line, index) => (
            <li key={line.id ?? index}>
              {line.description}
              <span className="text-muted">
                {line.amount ? `, ${(line.qty ?? 1) > 1 ? `${line.qty} x ` : ""}${line.amount.toLocaleString("en-GB")} THB` : ", free"}
              </span>
            </li>
          ))}
        </ul>
        {unreadable.length > 0 ? (
          <p className="mt-2 text-xs text-deep-red">
            {unreadable.map((one) => `“${one.text}”: ${one.why}`).join(" ")}
          </p>
        ) : null}
      </section>

      {rides.length > 0 ? (
        <section className="mt-6">
          <h2>Airport transfers</h2>
          <ul className="mt-2 space-y-1 text-sm text-text">
            {rides.map(({ one, details, now }) => (
              <li key={one.id}>
                {one.way === "pickup" ? "Pickup" : "Drop-off"}, {dayMonthYear(one.date)}
                {details ? [details.time, details.flight, details.driver].filter(Boolean).map((x) => `, ${x}`).join("") : ""}
                {now && now.missing.length > 0 && one.date >= today ? (
                  <span className="text-muted">. Missing: {now.missing.join(", ")}</span>
                ) : null}
              </li>
            ))}
          </ul>
          <Link href={ADMIN_CLEANING_TRANSFERS} className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">
            Open airport transfers
          </Link>
        </section>
      ) : null}

      <section className="mt-6">
        <h2>Cleans</h2>
        {list.length === 0 ? (
          <p className="mt-2 text-sm text-muted">None published for this stay.</p>
        ) : null}
        <ul className="mt-2 space-y-1 text-sm text-text">
          {list.map((clean) => (
            <li key={clean.slug}>
              {dayMonthYear(clean.date)}, {clean.time}
              {clean.type && TYPE_WORDS[clean.type] ? `, ${TYPE_WORDS[clean.type]}` : ""}
              {clean.people.map((seat) => (
                <span key={seat.key}>
                  {", "}
                  <Link href={adminCleaningPersonPath(seat.key)} className="font-semibold capitalize text-primary hover:underline">
                    {seat.key}
                  </Link>
                  {seat.answer ? <span className={seat.answer === "accepted" ? "text-muted" : "text-deep-red"}> {seat.answer}</span> : null}
                </span>
              ))}
              {clean.date < today ? <span className="text-muted">, date passed</span> : null}
            </li>
          ))}
        </ul>
      </section>

      {messages.length > 0 ? (
        <section className="mt-6">
          <h2>What the team wrote</h2>
          <ul className="mt-3 space-y-3">
            {messages.map(({ clean, person, comment }) => (
              <li key={`${clean.slug}-${comment.id}`} className="rounded-panel border border-hairline bg-bg p-4">
                <p className="text-xs text-muted">{comment.name}, about the clean on {dayMonthYear(clean.date)}</p>
                {comment.body ? <p className="mt-1 whitespace-pre-wrap text-sm text-text">{comment.body}</p> : null}
                {photoStillKept(comment.at) && comment.images.length > 0 ? (
                  <div className="max-w-[18rem]"><PhotoTiles paths={comment.images} /></div>
                ) : null}
                {!everyIssue ? null : logged.has(`${clean.slug}:${comment.id}`) ? (
                  <p className="mt-2 text-xs text-muted">Logged as an issue.</p>
                ) : (
                  <LogMessage slug={clean.slug} person={person} comment={comment.id} booking={booking} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
