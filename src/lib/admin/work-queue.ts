import { shownName } from "@/lib/admin/names";
import { todayInBangkok } from "@/lib/cleaning/document";
import { DRAFTS_READY, listDrafts } from "@/lib/drafts";
import { lastRecordedDay } from "./enquiry-match";
import { dueOf, isoDay, isUnpitched, isWorked, lacksNextStep, stageOf } from "./readiness";
import { recordHref } from "./queue";
import { reachOf, type Reach } from "./reach";
import {
  contactOfLead,
  readContactsIfAny,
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

export { bucketsOf, KIND_LABEL, STALE_AFTER, workOrder } from "./work-order";
export type { Buckets, WorkItem, WorkKind } from "./work-order";
import type { WorkItem, WorkKind } from "./work-order";


function item(
  kind: WorkKind,
  row: { id: string; name: string; nickname?: string; stage: string; next_action: string; next_action_date: string; received_date?: string; history?: string; last_contact_date?: string; tier_target?: string },
  extra: { reach: Reach; owner?: string; channel?: string; lineUserId?: string; phone?: string; closed?: boolean; outbound?: boolean },
  today: string,
): WorkItem {
  const closed = extra.closed ?? !isWorked(row);
  // A partner's status is not a lead stage, so whether it is worked is decided here and the
  // due logic is given a stage it reads as closed or open accordingly.
  const asLead = { stage: closed ? "won" : "open", next_action: row.next_action, next_action_date: row.next_action_date, tier_target: row.tier_target };
  return {
    kind,
    id: row.id,
    name: shownName(row),
    href: recordHref(row.id) ?? "",
    stage: row.stage,
    nextAction: row.next_action,
    nextDate: isoDay(row.next_action_date) ?? "",
    nextDateRaw: row.next_action_date,
    due: dueOf(asLead, today),
    noStep: lacksNextStep(asLead, today),
    closed,
    owner: extra.owner ?? "",
    channel: extra.channel ?? "",
    lineUserId: extra.lineUserId ?? "",
    phone: extra.phone,
    reach: extra.reach,
    received: isoDay(row.received_date) ?? "",
    isNew: kind !== "partner" && !closed && !extra.outbound && stageOf(row.stage) === "new",
    unpitched: kind === "owner" && isUnpitched(row),
    lastRecorded: lastRecordedDay(row.history ?? "", row.last_contact_date),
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

  const [renters, owners, partners, contacts] = await Promise.all([
    soft("Guest leads", readLeads),
    soft("Owner leads", readOwnerLeads),
    soft("Partners", readPartners),
    soft("Contacts", readContactsIfAny),
  ]);

  const items: WorkItem[] = [
    ...renters.map((lead) =>
      item(
        "renter",
        { ...lead, id: lead.lead_id },
        { reach: reachOf(lead), phone: lead.phone, owner: lead.owner, channel: lead.main_channel, lineUserId: lead.line_user_id },
        today,
      ),
    ),
    ...owners.map((lead) =>
      item("owner", { ...lead, id: lead.lead_id }, {
        reach: reachOf(lead, { contact: contactOfLead(lead, contacts) }),
        owner: lead.assigned_to,
        channel: lead.main_channel,
        lineUserId: lead.line_user_id,
        outbound: stageOf(lead.origin) === "outbound",
      }, today),
    ),
    ...partners.map((partner) =>
      item(
        "partner",
        { ...partner, id: partner.partner_id, stage: partner.status },
        { reach: reachOf(partner, { contact: contactOfLead(partner, contacts) }), owner: partner.assigned_to, channel: partner.main_channel, lineUserId: partner.line_user_id, closed: stageOf(partner.status) === "inactive" },
        today,
      ),
    ),
  ];
  return { items, problems };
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
