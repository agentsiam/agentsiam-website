import { bookingsWithInvoices } from "@/lib/beds24";
import { addDays, addMonths, monthOf, todayInBangkok } from "@/lib/cleaning/document";
import { monthBoard, type MonthBoard } from "@/lib/cleaning/month";
import { ADMIN_CLEANING, ADMIN_CLEANING_TRANSFERS } from "@/lib/cleaning/routes";
import { LATE_AFTER_MS, readWaits, type GuestWaits } from "@/lib/guest-waiting";
import { listIssues, type Issue } from "@/lib/issues/issues";
import { ADMIN_ISSUES, adminBookingPath } from "@/lib/issues/routes";
import { guestName } from "@/lib/issues/stay";
import { NO_DETAILS, readDetails, standing } from "@/lib/transfers/details";
import { readTransfers, type InvoicedBooking, type Transfer } from "@/lib/transfers/lines";
import { proseDate } from "./dates";
import { bangkokTime } from "./enquiry-match";
import { ADMIN_REVIEWS } from "./routes";
import { readWaiting } from "./work-queue";

/**
 * Everything that waits for a colleague about guests who have booked: Guest Service's Today, at
 * /admin/guests. The confirmed booking is the line. Before it, work is on the Lead CRM's Today and never
 * here; who works which side is agentsiam-consulting's decision-rights.md.
 *
 * Nothing is kept here: each row is read from the place that holds it and leaves the list when it
 * is dealt with there. A source that cannot be read is a sentence in `unread`, never an empty list,
 * because a missing row reads as "nothing to do".
 */

/** Where the guest is in the stay. `other` is what belongs to no single stay. */
export type StayStage = "before" | "house" | "after" | "other";

export type WaitRow = {
  key: string;
  stage: StayStage;
  title: string;
  detail: string;
  href: string;
  urgent: boolean;
};
export type WaitingList = { rows: WaitRow[]; unread: string[] };

/** A clean nobody has answered is chased this many days ahead; one turned down is shown at once. */
const UNANSWERED_DAYS = 2;
/** How far back a booking is read, for the name of a guest who has left. */
const DAYS_BACK = 30;

export type WaitingInput = {
  now: Date;
  today: string;
  /** Each is null when it could not be read; `waits` is undefined then, and null when none was sent. */
  waits: GuestWaits | null | undefined;
  bookings: InvoicedBooking[] | null;
  /** Invoice lines about a transfer that nobody could read. */
  unreadableLines: number;
  transfers: { transfer: Transfer; missing: string[]; bookNow: boolean }[] | null;
  boards: MonthBoard[] | null;
  issues: Issue[] | null;
  /** Guest reviews to decide, null when they could not be counted. */
  reviews: number | null;
};

const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

/** The day of check-out still counts as in the house. */
export function stayStage(stay: { arrival?: string; departure?: string } | undefined, today: string): StayStage {
  if (!stay?.arrival || !stay.departure) return "other";
  return stay.arrival > today ? "before" : stay.departure >= today ? "house" : "after";
}

export function waitingList(input: WaitingInput): WaitingList {
  const { now, today, waits, bookings, unreadableLines, transfers, boards, issues, reviews } = input;
  const rows: WaitRow[] = [];
  const unread: string[] = [];

  if (waits === undefined) unread.push("Guest Service Agent's list could not be read. Look in #guest-service.");
  else if (waits === null) unread.push("Guest Service Agent has not sent its list. Look in #guest-service.");
  else {
    const sent = bangkokTime(Date.parse(waits.at) / 1000);
    if (now.getTime() - Date.parse(waits.at) > LATE_AFTER_MS) {
      unread.push(`Guest Service Agent last sent its list on ${sent}, so its last check is missing. Look in #guest-service.`);
    }
    for (const [index, one] of waits.items.entries()) {
      const booking = bookings?.find((stay) => stay.id === one.booking);
      const who = booking ? guestName(booking) : one.booking ? `Booking ${one.booking}` : "No booking";
      rows.push({
        key: `guest-${index}`,
        stage: stayStage(booking, today),
        title: `${who}: ${one.job}`,
        detail: `${one.what} Waiting since ${bangkokTime(Date.parse(one.since) / 1000)}. Answer in #guest-service.`,
        href: one.booking ? adminBookingPath(one.booking) : "",
        urgent: one.urgent,
      });
    }
  }

  if (!transfers) unread.push("The bookings could not be read, so a car still to book may be missing here.");
  for (const { transfer, missing, bookNow } of transfers ?? []) {
    const listed = waits?.items.some((one) => one.booking === transfer.booking && /transfer/i.test(one.job));
    if (!bookNow || listed || transfer.date < today) continue;
    rows.push({
      key: `transfer-${transfer.id}`,
      stage: stayStage(transfer, today),
      title: `${transfer.guest}: airport ${transfer.way} on ${proseDate(transfer.date)}`,
      detail: `Book the car. Still missing: ${missing.join(", ")}.`,
      href: ADMIN_CLEANING_TRANSFERS,
      urgent: transfer.date <= today,
    });
  }
  if (unreadableLines > 0) {
    rows.push({
      key: "transfer-lines",
      stage: "other",
      title: many(unreadableLines, "invoice line about a transfer cannot be read", "invoice lines about a transfer cannot be read"),
      detail: "Write it as the Airport transfers page says, or no car is booked for it.",
      href: ADMIN_CLEANING_TRANSFERS,
      urgent: false,
    });
  }

  if (!boards) unread.push("The cleaning board could not be read.");
  const nobody = [...new Set((boards ?? []).flatMap((board) => board.unread))];
  if (nobody.length > 0) unread.push(`The cleaning schedule of ${nobody.join(", ")} could not be read.`);
  const soon = addDays(today, UNANSWERED_DAYS);
  for (const job of (boards ?? []).flatMap((board) => board.jobs)) {
    if (job.cancelled || job.date < today) continue;
    for (const seat of job.seats) {
      const declined = seat.status === "declined";
      if (!declined && !(seat.status === "waiting" && job.date <= soon)) continue;
      const who = seat.person.charAt(0).toUpperCase() + seat.person.slice(1);
      rows.push({
        key: `clean-${job.slug}-${seat.person}`,
        stage: "other",
        title: `${job.house || "A clean"} on ${proseDate(job.date)}, ${job.time}`,
        detail: declined ? `${who} turned it down. Give it to somebody else.` : `${who} has not answered yet.`,
        href: ADMIN_CLEANING,
        urgent: declined && job.date <= soon,
      });
    }
  }

  const open = issues?.filter((one) => !one.closedAt) ?? [];
  if (!issues) unread.push("The issue log could not be read.");
  if (open.length > 0) {
    const [oldest] = [...open].sort((a, b) => a.at.localeCompare(b.at));
    rows.push({
      key: "issues",
      stage: "other",
      title: many(open.length, "open issue", "open issues"),
      detail: `The oldest since ${proseDate(oldest.at.slice(0, 10))}: ${oldest.what.split("\n")[0].slice(0, 100)}`,
      href: ADMIN_ISSUES,
      urgent: false,
    });
  }

  if (reviews === null) unread.push("The guest reviews could not be counted.");
  else if (reviews > 0) {
    rows.push({
      key: "reviews",
      stage: "after",
      title: many(reviews, "guest review to publish or decline", "guest reviews to publish or decline"),
      detail: "",
      href: ADMIN_REVIEWS,
      urgent: false,
    });
  }

  // Urgent first, and each source's own order inside that.
  return { rows: [...rows.filter((row) => row.urgent), ...rows.filter((row) => !row.urgent)], unread };
}

export async function readWaitingList(today: string = todayInBangkok()): Promise<WaitingList> {
  const months = [monthOf(today), addMonths(monthOf(today), 1)];
  const [waits, bookings, boards, issues, counts] = await Promise.all([
    readWaits().catch(() => undefined),
    bookingsWithInvoices(addDays(today, -DAYS_BACK)).catch(() => null),
    Promise.all(months.map((month) => monthBoard(month, {}, today))).catch(() => null),
    listIssues().catch(() => null),
    readWaiting(),
  ]);
  const read = bookings ? readTransfers(bookings, today) : null;
  const transfers = read
    ? await Promise.all(
        read.transfers.map(async (transfer) => {
          const details = await readDetails(transfer.id).catch(() => NO_DETAILS);
          return { transfer, ...standing(transfer, details, today) };
        }),
      )
    : null;
  return waitingList({ now: new Date(), today, waits, bookings, unreadableLines: read?.unreadable.length ?? 0, transfers, boards, issues, reviews: counts.reviews });
}
