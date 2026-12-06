import { todayInBangkok } from "@/lib/cleaning/document";
import { DRAFTS_READY, listDrafts } from "@/lib/drafts";
import { getConversation, STORE_READY } from "@/lib/line-store";
import { daysBetween } from "./dates";
import { dueOf, isoDay, isWorked, lacksNextStep, stageOf, type Due } from "./readiness";
import { recordHref } from "./queue";
import {
  readGuestReviews,
  readLeads,
  readOwnerLeads,
  readPartners,
  readRegistrations,
} from "./store";

/**
 * Every record with a next step, read across the files that carry one, and sorted into the
 * buckets the Today page and the nav count show.
 *
 * Three files carry a next action and its date: renter-leads.csv, leads.csv and partners.csv.
 * Each is read on its own and fails on its own, so a partner file that cannot be read costs the
 * partners and says so, rather than taking the day's leads down with it. Nothing is written.
 */

export type WorkKind = "renter" | "owner" | "partner";

export const KIND_LABEL: Record<WorkKind, string> = {
  renter: "Renter lead",
  owner: "Owner lead",
  partner: "Partner",
};

export type WorkItem = {
  kind: WorkKind;
  id: string;
  name: string;
  href: string;
  /** The lead's stage, or for a partner its status. */
  stage: string;
  nextAction: string;
  nextDate: string;
  /** The next action date as the file holds it, for a save to be checked against: `nextDate`
   * is read into ISO, and a cell written 05/12/2026 is not the text 2026-12-05. */
  nextDateRaw: string;
  due: Due;
  noStep: boolean;
  /** Nothing to work: a closed lead, unless it carries the reply to a repeat enquiry, or an
   * inactive partner. */
  closed: boolean;
  /** Who owns a renter lead. Owner leads and partners have no such column. */
  owner: string;
  lineUserId: string;
};

function item(
  kind: WorkKind,
  row: { id: string; name: string; stage: string; next_action: string; next_action_date: string },
  extra: { owner?: string; lineUserId?: string; closed?: boolean },
  today: string,
): WorkItem {
  const closed = extra.closed ?? !isWorked(row);
  // A partner's status is not a lead stage, so whether it is worked is decided here and the
  // due logic is given a stage it reads as closed or open accordingly.
  const asLead = { stage: closed ? "won" : "open", next_action: row.next_action, next_action_date: row.next_action_date };
  return {
    kind,
    id: row.id,
    name: row.name,
    href: recordHref(row.id) ?? "",
    stage: row.stage,
    nextAction: row.next_action,
    nextDate: isoDay(row.next_action_date) ?? "",
    nextDateRaw: row.next_action_date,
    due: dueOf(asLead, today),
    noStep: lacksNextStep(asLead, today),
    closed,
    owner: extra.owner ?? "",
    lineUserId: extra.lineUserId ?? "",
  };
}

export async function readWorkItems(today = todayInBangkok()): Promise<{ items: WorkItem[]; problems: string[] }> {
  const problems: string[] = [];
  const soft = async <T,>(what: string, read: () => Promise<T[]>): Promise<T[]> => {
    try {
      return await read();
    } catch (error) {
      problems.push(`${what} could not be read: ${error instanceof Error ? error.message : "unknown error"}`);
      return [];
    }
  };

  const [renters, owners, partners] = await Promise.all([
    soft("Renter leads", readLeads),
    soft("Owner leads", readOwnerLeads),
    soft("Partners", readPartners),
  ]);

  const items: WorkItem[] = [
    ...renters.map((lead) =>
      item(
        "renter",
        { ...lead, id: lead.lead_id },
        { owner: lead.owner, lineUserId: lead.line_user_id },
        today,
      ),
    ),
    ...owners.map((lead) =>
      item("owner", { ...lead, id: lead.lead_id }, { lineUserId: lead.line_user_id }, today),
    ),
    ...partners.map((partner) =>
      item(
        "partner",
        { ...partner, id: partner.partner_id, stage: partner.status },
        { lineUserId: partner.line_user_id, closed: stageOf(partner.status) === "inactive" },
        today,
      ),
    ),
  ];
  return { items, problems };
}

export type Buckets = {
  overdue: WorkItem[];
  today: WorkItem[];
  noStep: WorkItem[];
  /** Due in the next seven days. */
  upcoming: WorkItem[];
};

const byDate = (a: WorkItem, b: WorkItem) =>
  (a.nextDate || "9999").localeCompare(b.nextDate || "9999") || a.id.localeCompare(b.id);

export function bucketsOf(items: WorkItem[], today = todayInBangkok()): Buckets {
  const open = items.filter((entry) => !entry.closed);
  return {
    overdue: open.filter((entry) => entry.due === "overdue").sort(byDate),
    today: open.filter((entry) => entry.due === "today").sort(byDate),
    noStep: open.filter((entry) => entry.noStep).sort((a, b) => a.id.localeCompare(b.id)),
    upcoming: open
      .filter((entry) => {
        if (entry.due !== "upcoming" || entry.noStep) return false;
        const days = daysBetween(today, entry.nextDate);
        return days !== null && days <= 7;
      })
      .sort(byDate),
  };
}

/** The order a person works the day in: overdue, then due today, then the dropped leads. */
export function workOrder(buckets: Buckets): WorkItem[] {
  return [...buckets.overdue, ...buckets.today, ...buckets.noStep];
}

export type Waiting = {
  /** Guest reviews nobody has published or declined. */
  reviews: number | null;
  /** Partner registrations still waiting for their pre-check. */
  registrations: number | null;
  /** Follow-ups the sales agent drafted, waiting to be sent or discarded. Null when this
   * deployment has no draft store. */
  drafts: number | null;
};

/** What is waiting on a person beyond the leads: each count is null when it could not be read. */
export async function readWaiting(): Promise<Waiting> {
  const [reviews, registrations, drafts] = await Promise.all([
    readGuestReviews()
      .then((file) => file.reviews.filter((review) => stageOf(review.status) === "pending").length)
      .catch(() => null),
    readRegistrations()
      .then((rows) => rows.filter((row) => stageOf(row.status) === "pending").length)
      .catch(() => null),
    DRAFTS_READY
      ? listDrafts()
          .then((all) => all.filter((draft) => draft.status === "pending").length)
          .catch(() => null)
      : Promise.resolve(null),
  ]);
  return { reviews, registrations, drafts };
}

/**
 * Open leads whose newest LINE message is theirs: someone wrote and nobody has answered, as far
 * as this admin can see. A reply typed in the LINE Official Account app is not recorded here,
 * so this can name a lead that was in fact answered there; the Today page says so.
 */
export async function awaitingLineReply(items: WorkItem[]): Promise<{ item: WorkItem; since: number }[]> {
  if (!STORE_READY) return [];
  const withLine = items.filter((entry) => !entry.closed && /^U[0-9a-f]{32}$/.test(entry.lineUserId));
  const found = await Promise.all(
    withLine.map(async (entry) => {
      const conversation = await getConversation(entry.lineUserId).catch(() => undefined);
      if (!conversation?.lastInboundTs || conversation.lastInboundTs < conversation.lastTs) return null;
      return { item: entry, since: conversation.lastInboundTs };
    }),
  );
  return found.filter((entry): entry is { item: WorkItem; since: number } => entry !== null).sort((a, b) => a.since - b.since);
}
