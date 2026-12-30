import Link from "next/link";
import { AnsweredButton } from "@/components/admin/enquiry-actions";
import { chatRef, readEnquiries } from "@/lib/admin/enquiries";
import { bangkokDay, bangkokTime, CHANNEL_LABEL } from "@/lib/admin/enquiry-match";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { QuickReschedule } from "@/components/admin/reschedule";
import { NextAction } from "@/components/admin/next-action";
import { MINE_PARAM, MineSwitch, OwnerTag, readMine } from "@/components/admin/mine-switch";
import { ReachThem } from "@/components/admin/reach-them";
import { todayInBangkok } from "@/lib/cleaning/document";
import { daysBetween, proseDate } from "@/lib/admin/dates";
import { dueWords } from "@/lib/admin/readiness";
import { QUEUE_LIMIT, startQueue } from "@/lib/admin/queue";
import { ADMIN_DRAFTS, ADMIN_ENQUIRIES, ADMIN_REGISTRATIONS, ADMIN_TODAY } from "@/lib/admin/routes";
import { DRAFTS_READY } from "@/lib/drafts";
import { storeProblem } from "@/lib/admin/store";
import {
  bucketsOf,
  KIND_LABEL,
  readWaiting,
  readWorkItems,
  STALE_AFTER,
  workOrder,
  type WorkItem,
} from "@/lib/admin/work-queue";

/**
 * Today: every next step across guest leads, owner leads and partners, in the order to work
 * them, and the drafts and registrations that wait for a colleague. Before a booking only: a guest who
 * has booked is on Guest Service's own Today, at /admin/guests.
 *
 * The lead lists each sort overdue first already, but separately, so a day's work meant three
 * lists. This page is the one starting point: the new leads nobody has answered, the S3 owners
 * whose pitch is due, then what was missed in the last week and what is due today. The stale, the open leads with no next step and
 * the week ahead are one line each until opened, and a group with nothing in it is not drawn. "Work through" opens each in turn.
 *
 * Read on every request and never written: a date moved from here is a save through the same
 * route as the record's own form, one commit per click.
 */

export const dynamic = "force-dynamic";

function arrived(item: WorkItem, today: string): string {
  if (!item.received) return "Arrival date not recorded.";
  const days = daysBetween(item.received, today) ?? 0;
  const when = days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  return `${item.unpitched && !item.isNew ? "Added" : "Arrived"} ${when}, ${proseDate(item.received)}.`;
}

function Row({
  item,
  today,
  showMove = true,
  isNew = false,
}: {
  item: WorkItem;
  today: string;
  showMove?: boolean;
  isNew?: boolean;
}) {
  const words = dueWords(item.due, item.nextDate, today);
  return (
    <li className="grid gap-2 border-b border-hairline px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
      <div className="min-w-0">
        <div>
          <Link href={item.href} className="font-semibold text-primary hover:underline">
            {item.id}
          </Link>{" "}
          <span className="text-text">{item.name || <span className="text-muted">no name</span>}</span>
        </div>
        <div className="text-xs text-muted">
          {KIND_LABEL[item.kind]}, {item.stage || "no stage"}
          {item.kind === "partner" ? null : (
            <>
              , <OwnerTag owner={item.owner} />
            </>
          )}
          , <ReachThem line reach={item.reach} />
        </div>
      </div>
      <div className="min-w-0 text-sm">
        {isNew ? <p className="mb-0.5 text-xs font-semibold text-deep-red">{arrived(item, today)}</p> : null}
        {item.nextAction ? <NextAction text={item.nextAction} /> : <p className="text-deep-gold">No next action written.</p>}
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

/** One group of leads. Drawn only when it holds something, so an empty heading never takes room. */
function Section({
  id,
  title,
  hint,
  items,
  today,
  isNew = false,
}: {
  id: string;
  title: string;
  hint?: string;
  items: WorkItem[];
  today: string;
  isNew?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section id={id} className="mt-8 scroll-mt-32">
      <h2>
        {title} <span className="text-muted">({items.length})</span>
      </h2>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      <Rows items={items} today={today} isNew={isNew} />
    </section>
  );
}

function Rows({ items, today, isNew = false }: { items: WorkItem[]; today: string; isNew?: boolean }) {
  return (
    <ul className="mt-3 rounded-panel border border-hairline bg-bg">
      {items.map((item) => (
        <Row key={item.id} item={item} today={today} isNew={isNew} />
      ))}
    </ul>
  );
}

/** A group that is not today's work: one line until it is opened. */
function Later({ id, title, hint, items, today }: { id: string; title: string; hint?: string; items: WorkItem[]; today: string }) {
  if (items.length === 0) return null;
  return (
    <details id={id} className="scroll-mt-32 rounded-panel border border-hairline bg-bg px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-text">
        {title} <span className="text-muted">({items.length})</span>
      </summary>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
      <Rows items={items} today={today} />
    </details>
  );
}

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession(ADMIN_TODAY);
  const params = await searchParams;
  const worked = Number(params.worked);
  const mine = readMine(params[MINE_PARAM]);

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  const today = todayInBangkok();
  const read = await readWorkItems(today);
  const problems = read.problems;
  // Mine keeps what the person signed in owns. Partners have no owner, so they stay in
  // Everyone only.
  const items = mine ? read.items.filter((item) => item.owner === session.who) : read.items;
  const buckets = bucketsOf(items, today);
  const order = workOrder(buckets);
  const start = startQueue(order.map((item) => item.id));
  let enquiriesProblem = "";
  const [waiting, enquiries] = await Promise.all([
    readWaiting(),
    // Every record, not only mine: read against mine alone, a colleague's lead is a stranger.
    // With a lead file missing, its people would be strangers too, so nothing is listed.
    problems.length > 0
      ? null
      : readEnquiries(read.items).catch((error) => {
          enquiriesProblem = error instanceof Error ? error.message : "the store did not answer";
          return null;
        }),
  ]);
  const wroteLast = (enquiries?.waiting ?? []).filter(({ item }) => !mine || item.owner === session.who);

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
        {weekday} {proseDate(today)} in Chiang Mai.{" "}
        {start ? <span className="hidden sm:inline">Work through opens each lead in turn.</span> : null}
      </p>

      <MineSwitch mine={mine} who={session.who} params={{}} />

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

      {order.length === 0 && enquiries?.unsorted.length === 0 && wroteLast.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">
          Nothing is due and every open lead has a next step.
          {nextLater ? ` The next one falls on ${proseDate(nextLater.nextDate)}: ${nextLater.id} ${nextLater.name}.` : ""}
        </p>
      ) : null}

      {!enquiries ? (
        <p id="to-sort" className="mt-6 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          The LINE and WhatsApp messages could not be checked: {enquiriesProblem || "a CRM file above could not be read"}. Look in both before trusting this page.
        </p>
      ) : enquiries.unsorted.length > 0 ? (
        <p id="to-sort" className="mt-6 rounded-panel border border-hairline bg-wash-gold p-4 text-sm">
          <Link href={ADMIN_ENQUIRIES} className="font-semibold text-primary hover:underline">
            {enquiries.unsorted.length === 1
              ? "1 person wrote and is not in the CRM"
              : `${enquiries.unsorted.length} people wrote and are not in the CRM`}
          </Link>
          <span className="text-muted">, the first on {proseDate(bangkokDay(enquiries.unsorted[0].chat.lastInboundTs))}.</span>
        </p>
      ) : null}

      <Waiting
        href={ADMIN_DRAFTS}
        count={waiting.drafts}
        what="drafts wait to be read and sent"
        one="draft waits to be read and sent"
        unread={DRAFTS_READY ? "The drafts could not be read. Reload in a minute." : ""}
      />
      <Waiting
        href={`${ADMIN_REGISTRATIONS}?status=pending`}
        count={waiting.registrations}
        what="partner registrations wait for a pre-check"
        one="partner registration waits for a pre-check"
        unread="The partner registrations could not be read."
      />

      {wroteLast.length > 0 ? (
        <section id="wrote-last" className="mt-8 scroll-mt-32">
          <h2>
            Waiting for a reply <span className="text-muted">({wroteLast.length})</span>
          </h2>
          <p className="mt-1 text-xs text-muted">
            Their message on the LINE Official Account or WhatsApp is the newest. A reply typed in either app is not
            seen here: press Answered. Email, Messenger and the personal LINE accounts are not read.
          </p>
          <ul className="mt-3 rounded-panel border border-hairline bg-bg">
            {wroteLast.map(({ item, chat, lost, drafted }) => (
              <li
                key={chat.key}
                className="grid gap-2 border-b border-hairline px-4 py-3 text-sm last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-4"
              >
                <div className="min-w-0">
                  <Link href={item.href} className="font-semibold text-primary hover:underline">
                    {item.id}
                  </Link>{" "}
                  <span className="text-text">{item.name}</span>
                  {lost ? <span className="ml-2 text-xs font-semibold text-deep-gold">closed as lost, wrote again</span> : null}
                  <p className="mt-0.5 text-xs text-muted">
                    {CHANNEL_LABEL[chat.channel]}, {bangkokTime(chat.lastInboundTs)}
                    {drafted ? (
                      <>
                        ,{" "}
                        <Link href={ADMIN_DRAFTS} className="text-primary hover:underline">
                          reply drafted, not sent
                        </Link>
                      </>
                    ) : null}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-text wrap-anywhere">{chat.lastBody}</p>
                </div>
                <AnsweredButton chat={chatRef(chat.key)} until={chat.lastInboundTs} recordId={item.id} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Section id="new" title="New, not yet answered" items={buckets.fresh} today={today} isNew />
      <Section
        id="not-pitched"
        title="S3 owners, not pitched yet"
        items={buckets.unpitched}
        today={today}
        hint="Pitch each one, then move it to contacted."
        isNew
      />
      <Section id="overdue" title="Overdue" items={buckets.overdue} today={today} />
      <Section id="due-today" title="Due today" items={buckets.today} today={today} />

      <div className="mt-8 space-y-3">
        <Later
          id="stale"
          title={`Overdue for more than ${STALE_AFTER} days`}
          items={buckets.stale}
          today={today}
          hint="Give each a real date, or close it as lost with its reason."
        />
        <Later
          id="no-next-step"
          title="No next step"
          items={buckets.noStep}
          today={today}
          hint="Open leads with no next action or no date for it. Give each one."
        />
        <Later
          id="pitch-planned"
          title="S3 owners, pitch planned"
          items={buckets.pitchPlanned}
          today={today}
          hint="Not pitched yet, each with the day it is planned for."
        />
        <Later id="this-week" title="In the next 7 days" items={buckets.upcoming} today={today} />
      </div>
    </>
  );
}

/** Work for a colleague that is on another page: one line, only while there is some. */
function Waiting({
  href,
  count,
  what,
  one,
  unread,
}: {
  href: string;
  count: number | null;
  /** What is waiting, in the plural; `one` is the same words for a count of one. */
  what: string;
  one: string;
  /** Said when the count could not be read. Empty where there is no store to read. */
  unread: string;
}) {
  if (count === 0 || (count === null && !unread)) return null;
  if (count === null) return <p className="mt-3 text-sm text-deep-red">{unread}</p>;
  return (
    <p className="mt-3 rounded-panel border border-hairline bg-wash-gold p-4 text-sm">
      <Link href={href} className="font-semibold text-primary hover:underline">
        {count} {count === 1 ? one : what}
      </Link>
    </p>
  );
}
