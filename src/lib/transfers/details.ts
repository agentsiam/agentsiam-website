import { CleaningStoreError, getJson, set } from "../cleaning/store";
import { daysApart, type Transfer } from "./lines";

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
};

export const NO_DETAILS: Details = {
  flight: "", time: "", car: "", driver: "", phone: "",
};

/** The car is booked at least this many days ahead, the rule in the property's own profile. */
export const BOOK_AHEAD_DAYS = 3;
const KEPT_AFTER_DEPARTURE_DAYS = 30;

export const transferKey = (id: number) => `cleaning:transfer:${id}`;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** What was typed, cleaned, or the sentence that says what is wrong with it. */
export function cleanDetails(sent: Record<string, unknown>): Details | string {
  const flight = text(sent.flight, 12).toUpperCase().replace(/\s/g, "");
  if (flight && !/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight)) {
    return "A flight number is two characters and up to four digits, like TG102.";
  }
  const time = text(sent.time, 5);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "A time is written like 14:35.";
  const phone = text(sent.phone, 24);
  if (phone && !/^\+?[\d\s()-]{8,23}$/.test(phone)) return "That is not a phone number.";
  const car = sent.car === "sedan" || sent.car === "suv" ? sent.car : "";
  return { flight, time, car, driver: text(sent.driver, 60), phone };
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

/** What is still missing, and whether the car has to be booked now. */
export function standing(transfer: Transfer, details: Details, today: string) {
  const missing = [
    !details.flight && "flight number",
    !details.time && (transfer.way === "drop-off" ? "departure time" : "landing time"),
    !details.driver && "driver",
    details.driver && !details.phone && "driver's phone",
  ].filter((one): one is string => typeof one === "string" && one !== "");
  const daysLeft = daysApart(today, transfer.date);
  return { missing, bookNow: !details.driver && daysLeft <= BOOK_AHEAD_DAYS };
}
