import { CleaningStoreError, getJson, set } from "../cleaning/store";
import { daysApart, type Transfer, type Way } from "./lines";

/**
 * What AgentSiam knows about a transfer that the invoice does not say: the flight, the time,
 * the car and the driver booked for it.
 *
 * Drivers are booked each time and are not on the team, so there is no person to look one up
 * by: a name and a phone number, typed in per transfer. Paul, 16/12/2026. **The record holds
 * no guest name and no door code.** The name on the screen is read live from the booking.
 *
 * One key per transfer, under the invoice line's id, written whole. It deletes itself a month
 * after the guest has left, because it holds somebody's phone number and a flight.
 */

export type Details = {
  flight: string;
  /** Landing or departure time, 24 hours, `14:35`. */
  time: string;
  car: "" | "sedan" | "suv";
  driver: string;
  phone: string;
  /** Only read for a line that does not say them itself. */
  way: Way | "";
  date: string;
};

export const NO_DETAILS: Details = {
  flight: "", time: "", car: "", driver: "", phone: "", way: "", date: "",
};

/** The car is booked at least this many days ahead, the rule in the property's own profile. */
export const BOOK_AHEAD_DAYS = 3;
const KEPT_AFTER_DEPARTURE_DAYS = 30;

export const transferKey = (id: number) => `cleaning:transfer:${id}`;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** What was typed, cleaned, or the sentence that says what is wrong with it. */
export function cleanDetails(sent: Record<string, unknown>, transfer: Transfer): Details | string {
  const flight = text(sent.flight, 12).toUpperCase().replace(/\s/g, "");
  if (flight && !/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight)) {
    return "A flight number is two characters and up to four digits, like TG102.";
  }
  const time = text(sent.time, 5);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "A time is written like 14:35.";
  const phone = text(sent.phone, 24);
  if (phone && !/^\+?[\d\s()-]{8,23}$/.test(phone)) return "That is not a phone number.";
  const car = sent.car === "sedan" || sent.car === "suv" ? sent.car : "";
  const details: Details = { flight, time, car, driver: text(sent.driver, 60), phone, way: "", date: "" };
  if (transfer.way) return details;

  details.way = sent.way === "pickup" || sent.way === "drop-off" ? sent.way : "";
  details.date = text(sent.date, 10);
  if (details.date) {
    if (!details.way) return "Say whether it is the pickup or the drop-off.";
    const at = new Date(`${details.date}T00:00:00Z`);
    const next = details.way === "pickup" ? transfer.arrival : transfer.departure;
    if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== details.date) {
      return "That date is not on the calendar.";
    }
    if (Math.abs(daysApart(next, details.date)) > 1) {
      return `The ${details.way} has to be within a day of the ${details.way === "pickup" ? "arrival" : "departure"}.`;
    }
  }
  return details;
}

export async function readDetails(id: number): Promise<Details> {
  const stored = await getJson(transferKey(id));
  if (stored === null) return NO_DETAILS;
  if (typeof stored !== "object" || Array.isArray(stored)) {
    throw new CleaningStoreError(`${transferKey(id)} is not a transfer.`);
  }
  return { ...NO_DETAILS, ...(stored as Partial<Details>) };
}

export async function saveDetails(transfer: Transfer, details: Details, today: string): Promise<void> {
  const days = Math.max(0, daysApart(today, transfer.departure)) + KEPT_AFTER_DEPARTURE_DAYS;
  await set(transferKey(transfer.id), JSON.stringify(details), days * 86_400);
}

/** The transfer as it stands, the invoice first and what was typed only where it is silent. */
export function standing(transfer: Transfer, details: Details, today: string) {
  const way = transfer.way ?? (details.way || null);
  const date = transfer.date ?? (details.date || null);
  const missing = [
    !way && "pickup or drop-off",
    !date && "date",
    !details.flight && "flight number",
    !details.time && (way === "drop-off" ? "departure time" : "landing time"),
    !details.driver && "driver",
    details.driver && !details.phone && "driver's phone",
  ].filter((one): one is string => typeof one === "string" && one !== "");
  // With no day yet, the arrival is the earliest it can be, so the warning is never late.
  const daysLeft = daysApart(today, date ?? transfer.arrival);
  return { way, date, missing, daysLeft, bookNow: !details.driver && daysLeft <= BOOK_AHEAD_DAYS };
}
