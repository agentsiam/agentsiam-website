import Link from "next/link";
import { Problem } from "@/components/admin/problem";
import { requireSession } from "@/lib/admin/guard";
import { bookingsWithInvoices } from "@/lib/beds24";
import { addDays, todayInBangkok } from "@/lib/cleaning/document";
import { listIssues } from "@/lib/issues/issues";
import { ADMIN_BOOKINGS, adminBookingPath } from "@/lib/issues/routes";
import { extraLines, guestName, isLive } from "@/lib/issues/stay";
import { dayMonthYear } from "@/lib/issues/words";

export const dynamic = "force-dynamic";

/** How far back a stay stays on this list. An older one still opens from its issue. */
const DAYS_BACK = 60;

/** Every stay ahead, then the ones just gone, each with its extras and its open issues. */
export default async function AdminBookingsPage() {
  await requireSession(ADMIN_BOOKINGS);
  const today = todayInBangkok();
  const [bookings, issues] = await Promise.all([
    bookingsWithInvoices(addDays(today, -DAYS_BACK)).catch(() => null),
    listIssues().catch(() => null),
  ]);
  if (!bookings) {
    return (
      <div>
        <h1>Bookings</h1>
        <div className="mt-4"><Problem>The bookings could not be read. Reload the page.</Problem></div>
      </div>
    );
  }
  const stays = bookings.filter(isLive).sort((a, b) => (a.arrival ?? "").localeCompare(b.arrival ?? ""));
  const groups = [
    { title: "In the house now, and ahead", stays: stays.filter((one) => (one.departure ?? "") >= today) },
    { title: `Left in the last ${DAYS_BACK} days`, stays: stays.filter((one) => (one.departure ?? "") < today).reverse() },
  ];
  return (
    <div>
      <h1>Bookings</h1>
      {issues ? null : (
        <div className="mt-4"><Problem>The issue log could not be read, so open issues are not shown here.</Problem></div>
      )}
      {groups.map((group) => (
        <section key={group.title} className="mt-6">
          <h2>{group.title}</h2>
          {group.stays.length === 0 ? <p className="mt-2 text-sm text-muted">None.</p> : null}
          <ul className="mt-3 overflow-hidden rounded-panel border border-hairline bg-bg">
            {group.stays.map((stay) => {
              const extras = extraLines(stay);
              const open = (issues ?? []).filter((one) => one.booking === stay.id && !one.closedAt).length;
              return (
                <li key={stay.id} className="border-b border-hairline px-4 py-3 last:border-0">
                  <Link href={adminBookingPath(stay.id as number)} className="font-semibold text-primary hover:underline">
                    {guestName(stay)}
                  </Link>
                  <p className="mt-0.5 text-sm text-text">
                    {dayMonthYear(stay.arrival as string)} to {dayMonthYear(stay.departure as string)}
                    {stay.referer ? `, ${stay.referer}` : ""}
                  </p>
                  {extras.length > 0 ? (
                    <p className="mt-0.5 text-xs text-muted">{extras.map((one) => one.description).join("; ")}</p>
                  ) : null}
                  {open > 0 ? (
                    <p className="mt-0.5 text-xs font-semibold text-deep-red">{open} open {open === 1 ? "issue" : "issues"}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
