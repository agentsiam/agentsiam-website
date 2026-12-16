import { TransferForm } from "@/components/admin/transfer-form";
import { requireSession } from "@/lib/admin/guard";
import { bookingsWithInvoices } from "@/lib/beds24";
import { todayInBangkok } from "@/lib/cleaning/document";
import { ADMIN_CLEANING_TRANSFERS } from "@/lib/cleaning/routes";
import { storeProblem } from "@/lib/cleaning/store";
import { NO_DETAILS, readDetails, standing } from "@/lib/transfers/details";
import { readTransfers } from "@/lib/transfers/lines";

/**
 * Airport pickups and drop-offs still ahead, soonest first, each with what is missing before
 * the car can be booked.
 *
 * A transfer is here because the booking's invoice has a line for it, read live on every load.
 * This screen never writes to the booking. It is the admin's alone: the driver is booked each
 * time, so there is nobody to publish one to. Paul, 16/12/2026.
 */

export const dynamic = "force-dynamic";

const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
});
const shownDay = (iso: string) => DAY.format(Date.parse(`${iso}T00:00:00Z`)).replace(",", "");

export default async function AdminTransfersPage() {
  await requireSession(ADMIN_CLEANING_TRANSFERS);
  const today = todayInBangkok();

  const problem = storeProblem();
  const read = problem
    ? null
    : await bookingsWithInvoices(today)
        .then((bookings) => readTransfers(bookings, today))
        .catch(() => null);
  if (!read) {
    return (
      <div>
        <h1>Airport transfers</h1>
        <p className="mt-4 rounded-box border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {problem ?? "The bookings could not be read, so this list would be incomplete. Reload the page."}
        </p>
      </div>
    );
  }

  const rows = await Promise.all(
    read.transfers.map(async (transfer) => {
      // A record that did not read is said on its card, with no form: saving over it would
      // replace a driver nobody could see.
      const details = await readDetails(transfer.id).catch(() => null);
      return { transfer, details, now: standing(transfer, details ?? NO_DETAILS, today) };
    }),
  );
  const ahead = rows
    .filter(({ now }) => !now.date || now.date >= today)
    .sort((a, b) =>
      (a.now.date ?? a.transfer.arrival).localeCompare(b.now.date ?? b.transfer.arrival),
    );

  return (
    <div>
      <h1>Airport transfers</h1>

      {read.unreadable.length > 0 ? (
        <section className="mt-4 rounded-box border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          <h2 className="font-semibold">Invoice lines that could not be read</h2>
          <ul className="mt-2 space-y-1">
            {read.unreadable.map((line) => (
              <li key={line.id}>
                {line.guest}, booking {line.booking}: &ldquo;{line.text}&rdquo;. {line.why}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            Write it as &ldquo;Airport pickup, 15/01/2027&rdquo; or &ldquo;Airport drop-off, 20/01/2027&rdquo;.
          </p>
        </section>
      ) : null}

      {ahead.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No airport transfers on any booking ahead.</p>
      ) : null}

      <ul className="mt-4 space-y-4">
        {ahead.map(({ transfer, details, now }) => (
          <li key={transfer.id} className="rounded-panel border border-hairline bg-bg p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold text-text">
                {now.way === "pickup" ? "Pickup" : now.way === "drop-off" ? "Drop-off" : "Transfer"}
                {", "}
                {now.date ? shownDay(now.date) : "date not known"}
              </h2>
              <span className="text-sm text-text">{transfer.guest}</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Booking {transfer.booking}, {shownDay(transfer.arrival)} to {shownDay(transfer.departure)}.{" "}
              {transfer.guests} {transfer.guests === 1 ? "guest" : "guests"}
              {transfer.guests >= 4 ? ", so an SUV" : ""}.{" "}
              {transfer.charge ? `${transfer.charge.toLocaleString("en-GB")} THB on the invoice.` : "Free for the guest."}
            </p>
            {details ? (
              <>
                <p className={`mt-2 text-sm font-semibold ${now.bookNow ? "text-deep-red" : "text-text"}`}>
                  {now.bookNow ? "Book the car now. " : ""}
                  {now.missing.length > 0 ? `Missing: ${now.missing.join(", ")}.` : "Ready."}
                </p>
                <TransferForm
                  id={transfer.id}
                  details={details}
                  askWay={transfer.way === null}
                  timeLabel={now.way === "drop-off" ? "Departure time" : now.way ? "Landing time" : "Flight time"}
                />
              </>
            ) : (
              <p className="mt-2 text-sm text-deep-red">
                What was saved for this transfer could not be read. Reload the page.
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
