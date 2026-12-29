import Link from "next/link";
import { AnsweredButton } from "@/components/admin/enquiry-actions";
import { chatRef, readEnquiries } from "@/lib/admin/enquiries";
import { bangkokDay, bangkokTime, CHANNEL_LABEL } from "@/lib/admin/enquiry-match";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { QuickReschedule } from "@/components/admin/reschedule";
import { NextAction } from "@/components/admin/next-action";
import { ChannelTag, MINE_PARAM, MineSwitch, OwnerTag, readMine } from "@/components/admin/mine-switch";
import { todayInBangkok } from "@/lib/cleaning/document";
import { daysBetween, proseDate } from "@/lib/admin/dates";
import { dueWords } from "@/lib/admin/readiness";
import { QUEUE_LIMIT, startQueue } from "@/lib/admin/queue";
import { ADMIN_DRAFTS, ADMIN_ENQUIRIES, ADMIN_TODAY } from "@/lib/admin/routes";
import { storeProblem } from "@/lib/admin/store";
import { readWaitingList, type WaitRow } from "@/lib/admin/waiting-list";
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
 * them, under one list of everything else that waits for a colleague.
 *
 * The lead lists each sort overdue first already, but separately, so a day's work meant three
 * lists. This page is the one starting point: the new leads nobody has answered, then what was
 * missed in the last week, the stale, what is due today, and the open leads with no next step
 * at all, which the CRM README calls dropped. "Work through" opens each in turn.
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

function arrived(item: WorkItem, today: string): string {
  if (!item.received) return "Arrival date not recorded.";
  const days = daysBetween(item.received, today) ?? 0;
  const when = days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  return `Arrived ${when}, ${proseDate(item.received)}.`;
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
        <span className={`inline-block rounded-full px-2 py-0.5 text-[0.76rem] font-semibold ${KIND_TONE[item.kind]}`}>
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
          {item.kind === "partner" ? null : (
            <>
              , <OwnerTag owner={item.owner} />, <ChannelTag channel={item.channel} />
            </>
          )}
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

function Section({
  id,
  title,
  hint,
  items,
  today,
  empty,
  isNew = false,
}: {
  id: string;
  title: string;
  hint?: string;
  items: WorkItem[];
  today: string;
  empty: string;
  isNew?: boolean;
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
            <Row key={item.id} item={item} today={today} isNew={isNew} />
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
    readWaiting().then((counted) => readWaitingList(counted, today)),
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

  const counts = [
    { href: "#waiting", label: "Waiting for a colleague", value: waiting.rows.length, tone: waiting.rows.some((row) => row.urgent) ? "text-deep-red" : "text-deep-gold" },
    { href: "#to-sort", label: "Enquiries to sort", value: enquiries?.unsorted.length ?? 0, tone: "text-deep-red" },
    { href: "#wrote-last", label: "Waiting for a reply", value: wroteLast.length, tone: "text-deep-red" },
    { href: "#new", label: "New, not answered", value: buckets.fresh.length, tone: "text-deep-red" },
    { href: "#overdue", label: "Overdue", value: buckets.overdue.length + buckets.stale.length, tone: "text-deep-red" },
    { href: "#due-today", label: "Due today", value: buckets.today.length, tone: "text-deep-gold" },
    { href: "#no-next-step", label: "No next step", value: buckets.noStep.length, tone: "text-deep-gold" },
    { href: "#this-week", label: "In the next 7 days", value: buckets.upcoming.length, tone: "text-text" },
  ];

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
        <span className="hidden sm:inline">
          Guest leads, owner leads and partners with a next step, in the order to work them.{" "}
          {start ? "Work through opens each in turn: save it, or skip it, and the next one opens." : ""}
        </span>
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

      {/* On a phone the counts are one line of chips, so the first lead is on the first screen;
          the five tiles filled most of it. */}
      <nav aria-label="Sections" className="-mx-4 mt-3 flex gap-2 overflow-x-auto overscroll-x-contain px-4 sm:hidden">
        {counts.map((count) => (
          <a
            key={count.href}
            href={count.href}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-bg px-3 text-sm text-text"
          >
            <span className={`font-semibold ${count.value > 0 ? count.tone : "text-muted"}`}>{count.value}</span>
            {count.label}
          </a>
        ))}
      </nav>
      <div className="mt-6 hidden grid-cols-4 gap-3 sm:grid xl:grid-cols-8">
        {counts.map((count) => (
          <Count key={count.href} {...count} />
        ))}
      </div>

      {order.length === 0 && waiting.rows.length === 0 && waiting.unread.length === 0 && enquiries?.unsorted.length === 0 && wroteLast.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-wash-green p-4 text-sm text-deep-green">
          Nothing is due and every open lead has a next step.
          {nextLater ? ` The next one falls on ${proseDate(nextLater.nextDate)}: ${nextLater.id} ${nextLater.name}.` : ""}
        </p>
      ) : null}

      <section id="waiting" className="mt-8 scroll-mt-32">
        <h2>
          Waiting for a colleague <span className="text-muted">({waiting.rows.length})</span>
        </h2>
        <p className="mt-1 text-xs text-muted">
          Guests, cleaning, the houses and the office. Whoever sees it first deals with it, and it leaves the list by itself.
        </p>
        {waiting.unread.map((text) => (
          <p key={text} className="mt-3 rounded-panel border border-hairline bg-wash-gold p-4 text-sm text-deep-gold">
            {text}
          </p>
        ))}
        {waiting.rows.length > 0 ? (
          <ul className="mt-3 rounded-panel border border-hairline bg-bg">
            {waiting.rows.map((row) => (
              <WaitingRow key={row.key} row={row} />
            ))}
          </ul>
        ) : waiting.unread.length === 0 ? (
          <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">Nothing here waits for anybody.</p>
        ) : null}
      </section>

      <section id="to-sort" className="mt-8 scroll-mt-32">
        <h2>
          Enquiries to sort {enquiries ? <span className="text-muted">({enquiries.unsorted.length})</span> : null}
        </h2>
        {!enquiries ? (
          <p className="mt-3 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
            The LINE and WhatsApp messages could not be checked: {enquiriesProblem || "a CRM file above could not be read"}. Look in both before trusting this page.
          </p>
        ) : enquiries.unsorted.length === 0 ? (
          <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">
            Everyone who wrote to the LINE Official Account or the WhatsApp number is in the CRM or set aside.
          </p>
        ) : (
          <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm">
            <Link href={ADMIN_ENQUIRIES} className="font-semibold text-primary hover:underline">
              {enquiries.unsorted.length === 1
                ? "1 person wrote and is not in the CRM"
                : `${enquiries.unsorted.length} people wrote and are not in the CRM`}
            </Link>
            <span className="text-muted">, the first on {proseDate(bangkokDay(enquiries.unsorted[0].chat.lastInboundTs))}.</span>
          </p>
        )}
      </section>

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

      <Section
        id="new"
        title="New, not yet answered"
        items={buckets.fresh}
        today={today}
        empty="No new lead is waiting for a first answer."
        hint="Every open lead still at new who came to us, whatever its date, oldest arrival first. It leaves this list when its stage moves on."
        isNew
      />
      <Section
        id="overdue"
        title="Overdue"
        items={buckets.overdue}
        today={today}
        empty={`Nothing missed in the last ${STALE_AFTER} days.`}
        hint={`Missed in the last ${STALE_AFTER} days, most recent first. Do it, or move the date to when it will be done.`}
      />
      {buckets.stale.length > 0 ? (
        <Section
          id="stale"
          title={`Stale, over ${STALE_AFTER} days: re-date or close`}
          items={buckets.stale}
          today={today}
          empty=""
          hint="Overdue for more than a week. Give each a real date, or close it as lost with its reason."
        />
      ) : null}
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
    </>
  );
}

/** One row of the list, linked to where it is dealt with. */
function WaitingRow({ row }: { row: WaitRow }) {
  return (
    <li className="grid gap-1 border-b border-hairline px-4 py-3 text-sm last:border-0 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-4">
      <span className={`text-xs font-semibold sm:pt-0.5 ${row.urgent ? "text-deep-red" : "text-muted"}`}>
        {row.group}
        {row.urgent ? ", urgent" : ""}
      </span>
      <div className="min-w-0">
        {row.href ? (
          <Link href={row.href} className="font-semibold text-primary hover:underline">
            {row.title}
          </Link>
        ) : (
          <span className="font-semibold text-text">{row.title}</span>
        )}
        {row.detail ? <p className="mt-0.5 text-text wrap-anywhere">{row.detail}</p> : null}
      </div>
    </li>
  );
}
