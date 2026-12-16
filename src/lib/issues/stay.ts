import type { InvoicedBooking, InvoiceLine } from "@/lib/transfers/lines";

const LIVE = new Set(["confirmed", "new", "request"]);

export const isLive = (booking: InvoicedBooking): boolean =>
  Boolean(booking.id && booking.arrival && booking.departure && LIVE.has((booking.status ?? "").toLowerCase()));

export const guestName = (booking: InvoicedBooking): string =>
  [booking.firstName, booking.lastName].filter(Boolean).join(" ") || `Booking ${booking.id}`;

/** What the guest gets beyond the stay: every charge line but the room's own. */
export const extraLines = (booking: InvoicedBooking): InvoiceLine[] =>
  (booking.invoiceItems ?? []).filter(
    (line) => line.type === "charge" && line.description?.trim() && !line.description.startsWith("[ROOMNAME"),
  );
