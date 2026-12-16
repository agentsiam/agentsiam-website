/**
 * Airport transfers, read off the lines of a booking's invoice.
 *
 * The invoice is the one record of what a guest gets beyond the stay, so a pickup exists
 * because a line says so and stops existing when the line goes. Nothing here is stored.
 *
 * The wording is the one `invoice_extras.py` reads, in agentsiam-consulting's
 * cleaning-schedule skill, which owns it:
 *
 *   Airport pickup, complimentary, 15/01/2027
 *   Airport drop-off, 20/01/2027
 *
 * A bare `Shuttle` or `Shuttle fee`, which Booking.com adds itself, is a transfer whose
 * direction and day nobody wrote down. **A line about a transfer in any other wording is
 * returned as unreadable and shown, never skipped**: a guest standing at an airport is what a
 * skipped line costs.
 *
 * No imports, so the test compiles it alone.
 */

export type Way = "pickup" | "drop-off";

export type InvoiceLine = {
  id?: number;
  type?: string;
  description?: string;
  qty?: number;
  amount?: number;
};

export type InvoicedBooking = {
  id?: number;
  status?: string;
  arrival?: string;
  departure?: string;
  firstName?: string;
  lastName?: string;
  numAdult?: number;
  numChild?: number;
  invoiceItems?: InvoiceLine[];
};

export type Transfer = {
  /** The invoice line's own id. One booking can hold several transfers. */
  id: number;
  booking: number;
  guest: string;
  guests: number;
  arrival: string;
  departure: string;
  /** Null where the line does not say. */
  way: Way | null;
  date: string | null;
  /** What the line charges the guest, in baht. */
  charge: number;
};

export type UnreadableLine = { id: number; booking: number; guest: string; text: string; why: string };

const LIVE = new Set(["confirmed", "new", "request"]);
const TRANSFER =
  /^airport (pickup|drop-off)(, complimentary)?, (\d{1,2})\/(\d{1,2})\/(\d{4})$/i;
const SHUTTLE = /^shuttle( fee)?$/i;
const NEAR = /airport|pick-?\s?up|drop-?\s?off|transfer|shuttle|taxi|\bcar\b/i;

function isoDate(day: string, month: string, year: string): string | null {
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const at = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? iso : null;
}

export function daysApart(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function readTransfers(
  bookings: InvoicedBooking[],
  today: string,
): { transfers: Transfer[]; unreadable: UnreadableLine[] } {
  const transfers: Transfer[] = [];
  const unreadable: UnreadableLine[] = [];
  for (const b of bookings) {
    if (!b.id || !b.arrival || !b.departure || !LIVE.has((b.status ?? "").toLowerCase())) continue;
    const guest = [b.firstName, b.lastName].filter(Boolean).join(" ") || `Booking ${b.id}`;
    for (const line of b.invoiceItems ?? []) {
      const text = (line.description ?? "").replace(/\s+/g, " ").trim();
      if (line.type !== "charge" || !line.id || !text || text.startsWith("[ROOMNAME")) continue;
      const refuse = (why: string) => {
        if ((b.departure as string) >= today) {
          unreadable.push({ id: line.id as number, booking: b.id as number, guest, text, why });
        }
      };
      const base = {
        id: line.id,
        booking: b.id,
        guest,
        guests: (b.numAdult ?? 0) + (b.numChild ?? 0),
        arrival: b.arrival,
        departure: b.departure,
        charge: line.amount ?? 0,
      };
      if (SHUTTLE.test(text)) {
        if (b.departure >= today) transfers.push({ ...base, way: null, date: null });
        continue;
      }
      const m = TRANSFER.exec(text);
      if (!m) {
        if (NEAR.test(text)) refuse("It is not in the agreed wording.");
        continue;
      }
      const way = m[1].toLowerCase() as Way;
      const date = isoDate(m[3], m[4], m[5]);
      if (!date) refuse("That date is not on the calendar.");
      else if (m[2] && line.amount) refuse("It says complimentary and carries a charge.");
      else if ((line.qty ?? 1) !== 1) refuse("A transfer is one trip, on its own line.");
      // A night flight can land the day before check-in or leave the day after checkout.
      else if (Math.abs(daysApart(way === "pickup" ? b.arrival : b.departure, date)) > 1) {
        refuse(`The ${way} is not next to the ${way === "pickup" ? "arrival" : "departure"}.`);
      } else if (date >= today) transfers.push({ ...base, way, date });
    }
  }
  return { transfers, unreadable };
}
