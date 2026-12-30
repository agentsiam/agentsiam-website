import { shownName } from "@/lib/admin/names";
import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { adminLeadPath, NEW_RECORD } from "@/lib/admin/routes";
import { LEADS_FILE, readLeads, readShortlists, storeProblem } from "@/lib/admin/store";
import { isReadyToSend, RENTER_LOST_REASONS, RENTER_STAGES, type Lead, type Shortlist } from "@/lib/admin/types";
import { NextAction } from "@/components/admin/next-action";
import { StagePill } from "@/components/admin/stage-pill";
import { ViewTabs } from "@/components/admin/view-tabs";
import { todayInBangkok } from "@/lib/cleaning/document";
import { agoWords, proseDates } from "@/lib/admin/dates";
import { daysToArrival, GUEST_ORDERS, ORDER_PARAM, orderLeads, readOrder } from "@/lib/admin/lead-order";
import { OrderSwitch } from "@/components/admin/order-switch";
import { inView, readView, VIEW_PARAM, viewCounts } from "@/lib/admin/views";
import { DueFlag, GapsCell } from "@/components/admin/readiness";
import { MINE_PARAM, MineSwitch, OwnerTag, readMine } from "@/components/admin/mine-switch";
import { ReachThem } from "@/components/admin/reach-them";
import { reachOf } from "@/lib/admin/reach";
import { StageBoard } from "@/components/admin/stage-board";
import { StageMove } from "@/components/admin/stage-move";
import { isClosed, isoDay, isWorked, renterGaps } from "@/lib/admin/readiness";

/**
 * Every guest lead, with how far its shortlist has got.
 *
 * The leads are read from renter-leads.csv in the document store, which stays the source of
 * truth for the lead. A row is added at /admin/leads/new and edited on the lead's own edit
 * page; the shortlist beside each one is this admin's own file.
 *
 * `?as=board` draws the same leads, under the same switches, as a column per stage with a card
 * moved from one to the next, like the owner board. A closed stage has a column only while the
 * view holds a lead in it.
 *
 * Dynamic on every request. A cached lead list would show a stage somebody has already
 * moved on from, and this page exists to be looked at before picking up the phone.
 */

export const dynamic = "force-dynamic";

/** Closed leads outnumber the open ones, so they wait behind their own tab. */
const OPENS_ON = "open";

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">
      {children}
    </div>
  );
}

/** How soon an open lead's guest arrives, said loudly inside two weeks: the houses have to be
 * found before then, whatever date the next step carries. */
const SOON = 14;

function Arrival({ lead, today }: { lead: Lead; today: string }) {
  const days = daysToArrival(lead, today);
  if (days === null) return null;
  if (days < 0) return <p className="text-xs font-semibold text-deep-red">Arrival day has passed</p>;
  const words = days === 0 ? "Arrives today" : days === 1 ? "Arrives tomorrow" : `Arrives in ${days} days`;
  return <p className={`text-xs ${days <= SOON ? "font-semibold text-deep-red" : "text-muted"}`}>{words}</p>;
}

function housesWords(candidates: Shortlist["candidates"]): string {
  if (candidates.length === 0) return "No houses yet";
  const ready = candidates.filter(isReadyToSend).length;
  const sent = candidates.filter(({ status }) => status === "sent to guest" || status === "booked").length;
  return [
    `${candidates.length} ${candidates.length === 1 ? "house" : "houses"}`,
    ready > 0 ? `${ready} ready to send` : "",
    sent > 0 ? `${sent} sent or booked` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** One lead: who, what they asked for, what to do next, and when. Stacked on a phone. */
function LeadRow({ lead, candidates, today }: { lead: Lead; candidates: Shortlist["candidates"]; today: string }) {
  const received = isoDay(lead.received_date);
  const gaps = renterGaps(lead);
  return (
    <div className="grid gap-2 text-sm sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-[minmax(0,13rem)_minmax(0,15rem)_minmax(0,1fr)_minmax(0,10rem)]">
      <div className="min-w-0">
        <Link href={adminLeadPath(lead.lead_id)} className="font-semibold text-primary hover:underline">
          {shownName(lead) || "No name"}
        </Link>
        <p className="text-xs text-muted" title={proseDates(lead.received_date)}>
          {lead.lead_id}
          {received ? `, received ${agoWords(received, today)}` : ""}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <StagePill stage={lead.stage} />
          <OwnerTag owner={lead.owner} />
          <ReachThem line reach={reachOf(lead)} />
        </div>
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-text" title={proseDates(lead.dates_requested)}>
          {proseDates(lead.dates_requested) || <span className="text-muted">No dates given</span>}
        </p>
        <Arrival lead={lead} today={today} />
        <p className="line-clamp-2 text-xs text-muted">
          {[lead.nights ? `${lead.nights} nights` : "", lead.guests ? `guests: ${lead.guests}` : ""].filter(Boolean).join(", ")}
        </p>
        <p className="line-clamp-1 text-xs text-muted" title={lead.area_wanted}>
          {lead.area_wanted ? `Area: ${lead.area_wanted}` : "No area given"}
        </p>
        <p className="line-clamp-1 text-xs text-muted" title={lead.budget_thb}>
          {lead.budget_thb ? `Budget: ${lead.budget_thb}` : "No budget given"}
        </p>
      </div>
      <div className="min-w-0">
        {isWorked(lead) && !lead.next_action ? <p className="text-deep-gold">No next action written.</p> : null}
        {lead.next_action ? <NextAction text={lead.next_action} /> : null}
        <p className="mt-0.5 text-xs text-muted">{housesWords(candidates)}</p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 sm:flex-col">
        <DueFlag row={lead} today={today} />
        {gaps.step ? <GapsCell gaps={gaps} /> : null}
      </div>
    </div>
  );
}

/** One lead on the board: who, when they come, how far the houses are, and what to do next. */
function LeadCard({ lead, candidates, today }: { lead: Lead; candidates: Shortlist["candidates"]; today: string }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <Link href={adminLeadPath(lead.lead_id)} className="font-semibold text-primary hover:underline">
          {lead.lead_id}
        </Link>
        <span className="text-xs">
          <OwnerTag owner={lead.owner} />
        </span>
      </div>
      <p className="mt-0.5 line-clamp-2 font-medium text-text">{shownName(lead) || <span className="text-muted">no name</span>}</p>
      <p className="mt-1 line-clamp-2 text-xs text-muted" title={proseDates(lead.dates_requested)}>
        {proseDates(lead.dates_requested) || "No dates given"}
      </p>
      <Arrival lead={lead} today={today} />
      <p className="text-xs text-muted">{housesWords(candidates)}</p>
      <div className="mt-2">
        <DueFlag row={lead} today={today} />
      </div>
      {lead.next_action ? <p className="mt-1 line-clamp-3 text-xs text-text">{lead.next_action}</p> : null}
      <StageMove
        kind="renter"
        id={lead.lead_id}
        stage={lead.stage.trim()}
        stages={RENTER_STAGES}
        lostReasons={RENTER_LOST_REASONS}
        nextDate={isoDay(lead.next_action_date) ?? ""}
        cells={{ stage: lead.stage, next_action_date: lead.next_action_date, lost_reason: lead.lost_reason }}
      />
    </>
  );
}

const AS_PARAM = "as";

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const view = readView(params[VIEW_PARAM], OPENS_ON);
  const mine = readMine(params[MINE_PARAM]);
  const order = readOrder(params[ORDER_PARAM], GUEST_ORDERS);
  const board = params[AS_PARAM] === "board";
  const today = todayInBangkok();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let all: Lead[];
  let leads: Lead[];
  let shortlists: Shortlist[];
  try {
    all = orderLeads(await readLeads(), order, today).filter((lead) => !mine || lead.owner === session.who);
    leads = all.filter((lead) => inView(lead, view, today));
    shortlists = await readShortlists(leads.map((lead) => lead.lead_id));
  } catch (error) {
    return (
      <Problem>
        {error instanceof Error ? error.message : `Could not read ${LEADS_FILE}.`}
      </Problem>
    );
  }

  // What every link on the page carries, so switching one thing keeps the others.
  const kept: Record<string, string> = {
    ...(view === OPENS_ON ? {} : { [VIEW_PARAM]: view }),
    ...(mine ? { [MINE_PARAM]: "1" } : {}),
    ...(order === "work" ? {} : { [ORDER_PARAM]: order }),
    ...(board ? { [AS_PARAM]: "board" } : {}),
  };
  const asOther = new URLSearchParams(kept);
  if (board) asOther.delete(AS_PARAM);
  else asOther.set(AS_PARAM, "board");

  const byLead = new Map(shortlists.map((shortlist) => [shortlist.lead_id, shortlist]));

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1
          className="text-xl font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          Guest leads
        </h1>
        <div className="flex items-center gap-3">
          <Link href={`?${asOther}`} className="text-sm text-primary hover:underline">
            {board ? "See as a list" : "See as a board"}
          </Link>
          <Link
            href={adminLeadPath(NEW_RECORD)}
            className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-3 py-1.5 text-sm font-semibold text-bg"
          >
            Add a guest lead
          </Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">
        {leads.length === all.length ? leads.length : `${leads.length} of ${all.length}`}. Add one here when the enquiry came by email, phone or a forward.
      </p>
      <div className="flex flex-wrap items-center gap-x-6">
        <MineSwitch mine={mine} who={session.who} params={kept} />
        <ViewTabs current={view} counts={viewCounts(all, today)} params={kept} opensOn={OPENS_ON} />
        <OrderSwitch current={order} orders={GUEST_ORDERS} params={kept} />
      </div>

      {leads.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          {all.length === 0 ? "Nothing in that file yet." : "Nothing in this view."}
        </p>
      ) : null}

      {board && leads.length > 0 ? (
        <StageBoard
          stages={RENTER_STAGES.filter((stage) => !isClosed(stage) || leads.some((lead) => lead.stage.trim() === stage))}
          leads={leads}
          today={today}
          card={(lead) => <LeadCard lead={lead} candidates={byLead.get(lead.lead_id)?.candidates ?? []} today={today} />}
        />
      ) : null}

      {!board && leads.length > 0 ? (
        <ul className="mt-6 rounded-panel border border-hairline bg-bg">
          {leads.map((lead) => (
            <li key={lead.lead_id} className="border-b border-hairline px-4 py-3 last:border-0">
              <LeadRow lead={lead} candidates={byLead.get(lead.lead_id)?.candidates ?? []} today={today} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
