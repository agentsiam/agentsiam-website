import Link from "next/link";
import { Problem } from "@/components/admin/problem";
import { proseDate } from "@/lib/admin/dates";
import { requireSession } from "@/lib/admin/guard";
import { readWaitingList, type StayStage, type WaitRow } from "@/lib/admin/waiting-list";
import { todayInBangkok } from "@/lib/cleaning/document";
import { ADMIN_GUESTS_TODAY } from "@/lib/issues/routes";

export const dynamic = "force-dynamic";

const GROUPS: { stage: StayStage; title: string; empty: string }[] = [
  { stage: "before", title: "Before arrival", empty: "Nobody who is still to arrive waits for anything." },
  { stage: "house", title: "In the house", empty: "Nobody in a house waits for anything." },
  { stage: "after", title: "After check-out", empty: "Nothing is left to do for a guest who has gone." },
  { stage: "other", title: "Cleaning, houses and the rest", empty: "Nothing here waits for anybody." },
];

/** What waits for a colleague about guests who have booked, by where each guest is in the stay. */
export default async function GuestsTodayPage() {
  await requireSession(ADMIN_GUESTS_TODAY);
  const today = todayInBangkok();
  const { rows, unread } = await readWaitingList(today);
  const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", weekday: "long" }).format(new Date());
  return (
    <div>
      <h1>Today</h1>
      <p className="mt-2 text-sm text-muted">
        {weekday} {proseDate(today)} in Chiang Mai. What waits for a colleague about guests who have booked. Whoever sees it first
        deals with it, and it leaves the list by itself.
      </p>
      {unread.map((text) => (
        <div key={text} className="mt-4"><Problem>{text}</Problem></div>
      ))}
      {GROUPS.map(({ stage, title, empty }) => {
        const own = rows.filter((row) => row.stage === stage);
        return (
          <section key={stage} className="mt-8">
            <h2>
              {title} <span className="text-muted">({own.length})</span>
            </h2>
            {own.length === 0 ? (
              <p className="mt-3 rounded-panel border border-hairline bg-bg p-4 text-sm text-muted">{empty}</p>
            ) : (
              <ul className="mt-3 rounded-panel border border-hairline bg-bg">
                {own.map((row) => <Row key={row.key} row={row} />)}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** One row of the list, linked to where it is dealt with. */
function Row({ row }: { row: WaitRow }) {
  return (
    <li className="border-b border-hairline px-4 py-3 text-sm last:border-0">
      {row.urgent ? <span className="mr-2 font-semibold text-deep-red">Urgent</span> : null}
      {row.href ? (
        <Link href={row.href} className="font-semibold text-primary hover:underline">{row.title}</Link>
      ) : (
        <span className="font-semibold text-text">{row.title}</span>
      )}
      {row.detail ? <p className="mt-0.5 text-text wrap-anywhere">{row.detail}</p> : null}
    </li>
  );
}
