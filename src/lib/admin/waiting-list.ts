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
import { ADMIN_DRAFTS, ADMIN_REGISTRATIONS, ADMIN_REVIEWS } from "./routes";
import type { Waiting } from "./work-queue";

/**
 * Everything that waits for a colleague beyond the leads, in one list at the top of Today.
 *
 * Nothing is kept here: each row is read from the place that holds it and leaves the list when it
 * is dealt with there. A source that cannot be read is a sentence in `unread`, never an empty list,
 * because a missing row reads as "nothing to do".
 */

export type WaitRow = {
  key: string;
  /** Guests, Cleaning, House or Office: whose work it is about. */
  group: string;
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
  counts: Waiting;
};

const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

export function waitingList(input: WaitingInput): WaitingList {
  const { now, today, waits, bookings, unreadableLines, transfers, boards, issues, counts } = input;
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
        group: "Guests",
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
      group: "Guests",
      title: `${transfer.guest}: airport ${transfer.way} on ${proseDate(transfer.date)}`,
      detail: `Book the car. Still missing: ${missing.join(", ")}.`,
      href: ADMIN_CLEANING_TRANSFERS,
      urgent: transfer.date <= today,
    });
  }
  if (unreadableLines > 0) {
    rows.push({
      key: "transfer-lines",
      group: "Guests",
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
        group: "Cleaning",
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
      group: "House",
      title: many(open.length, "open issue", "open issues"),
      detail: `The oldest since ${proseDate(oldest.at.slice(0, 10))}: ${oldest.what.split("\n")[0].slice(0, 100)}`,
      href: ADMIN_ISSUES,
      urgent: false,
    });
  }

  for (const [key, count, one, more, href] of [
    ["drafts", counts.drafts, "follow-up drafted by the sales agent, to send or discard", "follow-ups drafted by the sales agent, to send or discard", ADMIN_DRAFTS],
    ["reviews", counts.reviews, "guest review to publish or decline", "guest reviews to publish or decline", ADMIN_REVIEWS],
    ["registrations", counts.registrations, "partner registration to pre-check", "partner registrations to pre-check", `${ADMIN_REGISTRATIONS}?status=pending`],
  ] as const) {
    if (count === null) unread.push(`The ${more.split(",")[0]} could not be counted.`);
    else if (count > 0) rows.push({ key, group: "Office", title: many(count, one, more), detail: "", href, urgent: false });
  }

  // Urgent first, and each source's own order inside that.
  return { rows: [...rows.filter((row) => row.urgent), ...rows.filter((row) => !row.urgent)], unread };
}

export async function readWaitingList(counts: Waiting, today: string = todayInBangkok()): Promise<WaitingList> {
  const months = [monthOf(today), addMonths(monthOf(today), 1)];
  const [waits, bookings, boards, issues] = await Promise.all([
    readWaits().catch(() => undefined),
    bookingsWithInvoices(addDays(today, -DAYS_BACK)).catch(() => null),
    Promise.all(months.map((month) => monthBoard(month, {}, today))).catch(() => null),
    listIssues().catch(() => null),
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
  return waitingList({ now: new Date(), today, waits, bookings, unreadableLines: read?.unreadable.length ?? 0, transfers, boards, issues, counts });
}
