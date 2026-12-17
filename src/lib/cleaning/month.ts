import { acceptState } from "./accept";
import { scheduleFor } from "./assign";
import { syncCancelled } from "./cancelled";
import { knownPeople } from "./devices";
import { monthOf, propertyFromSlug, propertyOf, timeRank, todayInBangkok, visitSlug, type Visit } from "./document";
import { before, pastVisits } from "./history";

/**
 * Everybody's cleans in one calendar month, for Paul.
 *
 * Paul, 17/12/2026: the board stops after fourteen days and the rest of a schedule was only to be
 * seen one person at a time. This reads each person the way the board does, through `scheduleFor`
 * and `acceptState`, so a clean he has moved or given away stands where it is now.
 *
 * Two kinds of clean are here that the board does not draw: the ones already past, out of each
 * person's ledger, which say nothing about an answer, and the ones somebody had accepted that were
 * cancelled, because "what happened to the 13th" is a question a month view gets asked.
 */

export type MonthStatus = "accepted" | "waiting" | "declined" | "past" | "cancelled";
export type MonthSeat = { person: string; role: string; status: MonthStatus };
export type MonthJob = {
  slug: string;
  date: string;
  time: string;
  houseId: string | null;
  house: string;
  type: string | null;
  cancelled: boolean;
  seats: MonthSeat[];
};
export type MonthBoard = {
  jobs: MonthJob[];
  people: string[];
  houses: { id: string; name: string }[];
  /** The last day any published schedule holds a clean on. A month beyond it may simply not be published. */
  publishedUntil: string | null;
  /** What could not be read, in words. */
  unread: string[];
};

export async function monthBoard(
  month: string,
  only: { person?: string; house?: string } = {},
  today: string = todayInBangkok(),
): Promise<MonthBoard> {
  const jobs = new Map<string, MonthJob>();
  const houses = new Map<string, string>();
  const people: string[] = [];
  const unread: string[] = [];
  let publishedUntil: string | null = null;

  const put = (
    one: { slug: string; date: string; time: string; houseId: string | null; house: string; type: string | null },
    seat: MonthSeat,
  ) => {
    if (one.houseId && one.house) houses.set(one.houseId, one.house);
    if (monthOf(one.date) !== month) return;
    if (only.person && seat.person !== only.person) return;
    if (only.house && one.houseId !== only.house) return;
    // A cancelled clean is kept apart from a live one on the same slug: the cleaner's part can be
    // given away while the laundry stands.
    const cancelled = seat.status === "cancelled";
    const key = `${one.slug}${cancelled ? " cancelled" : ""}`;
    const job = jobs.get(key) ?? { ...one, cancelled, seats: [] };
    job.house ||= one.house;
    job.type ??= one.type;
    job.seats.push(seat);
    jobs.set(key, job);
  };

  for (const person of await knownPeople()) {
    try {
      const schedule = await scheduleFor(person);
      if (!schedule) continue;
      people.push(person);
      const { role } = schedule;
      const state = await acceptState(person, schedule.visits);
      const cancelled = await syncCancelled(person);
      const seen = new Set(cancelled.map((one) => one.slug));
      for (const visit of schedule.visits) {
        const slug = visitSlug(visit);
        seen.add(slug);
        if (!publishedUntil || visit.date > publishedUntil) publishedUntil = visit.date;
        const status: MonthStatus =
          visit.date < today
            ? "past"
            : state.declinedAt.has(slug)
              ? "declined"
              : state.waiting.has(slug)
                ? "waiting"
                : "accepted";
        put(
          {
            slug, date: visit.date, time: visit.time, houseId: visit.property,
            house: propertyOf(schedule, visit)?.name ?? "", type: visit.type,
          },
          { person, role, status },
        );
      }
      const kept = (one: { slug: string; date: string; time: string; house: string }) => ({
        slug: one.slug, date: one.date, time: one.time, house: one.house,
        houseId: propertyFromSlug(one.slug), type: null,
      });
      for (const one of cancelled) put(kept(one), { person, role, status: "cancelled" });
      for (const one of before(await pastVisits(person), today)) {
        if (!seen.has(one.slug)) put(kept(one), { person, role, status: "past" });
      }
    } catch {
      unread.push(person);
    }
  }

  const rank = (job: MonthJob) => timeRank({ time: job.time } as Visit);
  for (const job of jobs.values()) {
    job.seats.sort(
      (a, b) =>
        Number(a.role === "laundry") - Number(b.role === "laundry") || a.person.localeCompare(b.person),
    );
  }
  return {
    jobs: [...jobs.values()].sort(
      (a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.house.localeCompare(b.house),
    ),
    people,
    houses: [...houses].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    publishedUntil,
    unread,
  };
}
