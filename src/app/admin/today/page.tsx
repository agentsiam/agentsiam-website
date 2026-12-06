import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { QuickReschedule } from "@/components/admin/reschedule";
import { todayInBangkok } from "@/lib/cleaning/document";
import { proseDate } from "@/lib/admin/dates";
import { dueWords } from "@/lib/admin/readiness";
import { QUEUE_LIMIT, startQueue } from "@/lib/admin/queue";
import { ADMIN_DRAFTS, ADMIN_REGISTRATIONS, ADMIN_REVIEWS, ADMIN_TODAY } from "@/lib/admin/routes";
import { DRAFTS_READY } from "@/lib/drafts";
import { storeProblem } from "@/lib/admin/store";
import {
  awaitingLineReply,
  bucketsOf,
  KIND_LABEL,
  readWaiting,
  readWorkItems,
  workOrder,
  type WorkItem,
} from "@/lib/admin/work-queue";

/**
 * Today: every next step across renter leads, owner leads and partners, in the order to work
 * them, and what else is waiting on a person.
 *
 * The lead lists each sort overdue first already, but separately, so a day's work meant three
 * lists. This page is the one starting point: overdue, due today, then the open leads with no
 * next step at all, which the CRM README calls dropped. "Work through" opens each in turn.
 *
 * Read on every request and never written: a date moved from here is a save through the same
 * route as the record's own form, one commit per click.
 */

export const dynamic = "force-dynamic";

const KIND_TONE: Record<WorkItem["kind"], string> = {
  renter: "bg-surface-2 text-text",
  owner: "bg-wash-gold text-deep-gold",
  partner: "bg-surface-2 text-muted",
};

function Row({ item, today, showMove = true }: { item: WorkItem; today: string; showMove?: boolean }) {
  const words = dueWords(item.due, item.nextDate, today);
  return (
    <li className="grid gap-2 border-b border-hairline px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
      <div className="min-w-0">
        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${KIND_TONE[item.kind]}`}>
          {KIND_LABEL[item.kind]}
        </span>
        <div className="mt-1">
          <Link href={item.href} className="font-semibold text-primary hover:underline">
            {item.id}
          </Link>{" "}
          <span className="text-text">{item.name || <span className="text-muted">no name</span>}</span>
        </div>
        <div className="text-xs text-muted">
          {item.stage || "no stage"}
          {item.owner ? `, ${item.owner}` : ""}
        </div>
      </div>
      <div className="min-w-0 text-sm">
        {item.nextAction ? (
          <p className="text-text">{item.nextAction}</p>
        ) : (
          <p className="text-deep-gold">No next action written.</p>
        )}
        <p className="mt-0.5 text-xs text-muted">
          {item.nextDate ? `${proseDate(item.nextDate)}${words ? `, ${words}` : ""}` : "No date set."}
        </p>
      </div>
      {showMove ? (
        <div className="sm:justify-self-end">
          <QuickReschedule kind={item.kind} id={item.id} saved={item.nextDateRaw} />
        </div>
      ) : null}
    </li>
  );
}

function Section({
  id,
  title,
  hint,
  items,
  today,
  empty,
}: {
  id: string;
  title: string;
  hint?: string;
  items: WorkItem[];
  today: string;
  empty: string;
}) {
  return (
    <section id={id} className="mt-8 scroll-mt-32">
      <h2>
        {title} <span className="text-muted">({items.length})</span>
      </h2>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {items.length === 0 ? (
        <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 rounded-panel border border-hairline bg-bg">
          {items.map((item) => (
            <Row key={item.id} item={item} today={today} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Count({ href, label, value, tone }: { href: string; label: string; value: number; tone: string }) {
  return (
    <a
      href={href}
      className="block rounded-panel border border-hairline bg-bg p-4 transition-colors duration-150 hover:bg-surface"
    >
      <span className={`text-2xl font-semibold ${value > 0 ? tone : "text-muted"}`}>{value}</span>
      <span className="mt-1 block text-xs font-semibold text-muted">{label}</span>
    </a>
  );
}

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession(ADMIN_TODAY);
  const params = await searchParams;
  const worked = Number(params.worked);

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  const today = todayInBangkok();
  const { items, problems } = await readWorkItems(today);
  const buckets = bucketsOf(items, today);
  const order = workOrder(buckets);
  const start = startQueue(order.map((item) => item.id));
  const [waiting, lineWaiting] = await Promise.all([readWaiting(), awaitingLineReply(items)]);

  const nextLater = items
    .filter((item) => !item.closed && item.due === "upcoming" && !item.noStep)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))[0];

  const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", weekday: "long" }).format(new Date());

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1>Today</h1>
        {start ? (
          <Link
            href={start}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90"
          >
            {order.length === 1
              ? "Work through it"
              : order.length > QUEUE_LIMIT
                ? `Work through the first ${QUEUE_LIMIT}`
                : `Work through all ${order.length}`}
          </Link>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-muted">
        {weekday} {proseDate(today)} in Chiang Mai. Renter leads, owner leads and partners with a next step, in the
        order to work them.{" "}
        {start ? "Work through opens each in turn: save it, or skip it, and the next one opens." : ""}
      </p>

      {Number.isInteger(worked) && worked > 0 ? (
        <p role="status" className="mt-4 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">
          {worked === 1 ? "That was the one you worked through." : `That was the last of the ${worked} you worked through.`}{" "}
          What is still listed below is what is still due.
        </p>
      ) : null}

      {problems.map((text) => (
        <p key={text} className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {text}
        </p>
      ))}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Count href="#overdue" label="Overdue" value={buckets.overdue.length} tone="text-deep-red" />
        <Count href="#due-today" label="Due today" value={buckets.today.length} tone="text-deep-gold" />
        <Count href="#no-next-step" label="No next step" value={buckets.noStep.length} tone="text-deep-gold" />
        <Count href="#this-week" label="In the next 7 days" value={buckets.upcoming.length} tone="text-text" />
      </div>

      {order.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">
          Nothing is due and every open lead has a next step.
          {nextLater ? ` The next one falls on ${proseDate(nextLater.nextDate)}: ${nextLater.id} ${nextLater.name}.` : ""}
        </p>
      ) : null}

      <Section
        id="overdue"
        title="Overdue"
        items={buckets.overdue}
        today={today}
        empty="Nothing is overdue."
        hint="Oldest first. Do it, or move the date to when it will be done."
      />
      <Section id="due-today" title="Due today" items={buckets.today} today={today} empty="Nothing else falls due today." />
      <Section
        id="no-next-step"
        title="No next step"
        items={buckets.noStep}
        today={today}
        empty="Every open lead has a next action and a date."
        hint="Open, with no next action or no date for it: the CRM README calls these dropped. Open each and give it one."
      />
      <Section
        id="this-week"
        title="In the next 7 days"
        items={buckets.upcoming}
        today={today}
        empty="Nothing else falls due this week."
      />

      <section className="mt-8">
        <h2>Waiting on you</h2>
        <ul className="mt-3 divide-y divide-hairline rounded-panel border border-hairline bg-bg text-sm">
          <Waiting
            href={ADMIN_REVIEWS}
            count={waiting.reviews}
            what="guest reviews to publish or decline"
            one="guest review to publish or decline"
          />
          <Waiting
            href={ADMIN_DRAFTS}
            count={waiting.drafts}
            what="follow-ups the sales agent drafted"
            one="follow-up the sales agent drafted"
            unread={
              DRAFTS_READY
                ? "The draft store did not answer. Reload in a minute, or open the follow-ups page to see the error."
                : "No draft store on this deployment."
            }
          />
          <Waiting
            href={`${ADMIN_REGISTRATIONS}?status=pending`}
            count={waiting.registrations}
            what="partner registrations to pre-check"
            one="partner registration to pre-check"
          />
        </ul>
        {lineWaiting.length > 0 ? (
          <>
            <h3 className="mt-5 text-sm font-semibold text-text">Wrote last on LINE ({lineWaiting.length})</h3>
            <p className="mt-1 text-xs text-muted">
              Open leads whose newest LINE message is theirs. A reply typed in the LINE Official Account app is not
              recorded here, so check the chat before answering twice.
            </p>
            <ul className="mt-2 rounded-panel border border-hairline bg-bg">
              {lineWaiting.map(({ item, since }) => (
                <li key={item.id} className="flex flex-wrap items-baseline gap-x-3 border-b border-hairline px-4 py-2.5 text-sm last:border-0">
                  <Link href={item.href} className="font-semibold text-primary hover:underline">
                    {item.id}
                  </Link>
                  <span className="text-text">{item.name}</span>
                  <span className="text-xs text-muted">
                    since{" "}
                    {new Date(since * 1000).toLocaleString("en-GB", {
                      timeZone: "Asia/Bangkok",
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </>
  );
}

function Waiting({
  href,
  count,
  what,
  one,
  unread = "Could not be read.",
}: {
  href: string;
  count: number | null;
  /** What is waiting, in the plural; `one` is the same words for a count of one. */
  what: string;
  one: string;
  unread?: string;
}) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
      {count === null ? (
        <span className="text-muted">
          {what.charAt(0).toUpperCase() + what.slice(1)}: {unread}
        </span>
      ) : (
        <Link href={href} className="text-text hover:underline">
          <span className={`font-semibold ${count > 0 ? "text-deep-gold" : "text-muted"}`}>{count}</span>{" "}
          {count === 1 ? one : what}
        </Link>
      )}
    </li>
  );
}
