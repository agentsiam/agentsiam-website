import type { PoolProperty } from "./types";

/**
 * Links that open a pool house's own Booking.com and Agoda listings with a stay's dates and
 * guests already filled in, for a person to check by eye (Paul, 13/12/2026). Airbnb has none:
 * its calendar is read automatically, in airbnb-calendar.ts. Nothing here fetches a page: the
 * link is opened by whoever clicks it, and they read what the site shows.
 *
 * The query parameters are the ones each site's own search writes into its address bar.
 * A site that renames one still opens the listing, only without the dates filled in.
 */

export type OtaSite = "Booking.com" | "Agoda";
export type OtaLink = { site: OtaSite; url: string };

export type Stay = {
  /** The first night and the check-out day, YYYY-MM-DD. */
  checkIn: string;
  checkOut: string;
  adults?: number | null;
  children?: number | null;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function nightsOf(stay: Stay): number | null {
  if (!ISO.test(stay.checkIn) || !ISO.test(stay.checkOut)) return null;
  const nights = Math.round((Date.parse(`${stay.checkOut}T00:00:00Z`) - Date.parse(`${stay.checkIn}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(nights) && nights > 0 ? nights : null;
}

/** A whole number of people, or null when it was not given or makes no sense. */
function people(value: number | null | undefined, least: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= least && value <= 50 ? value : null;
}

/** The listing's address with its own query and fragment dropped, or null if it is not one. */
function bare(url: string, host: RegExp): URL | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" || !host.test(parsed.hostname)) return null;
    parsed.search = "";
    parsed.hash = "";
    return parsed;
  } catch {
    return null;
  }
}

/**
 * One link per Booking.com or Agoda listing the house has, in that order. With a
 * stay whose dates read, each carries them; without one, each opens the listing as it is.
 */
export function otaCheckLinks(
  house: Partial<Pick<PoolProperty, "booking_url" | "agoda_url">>,
  stay: Stay | null,
): OtaLink[] {
  const nights = stay ? nightsOf(stay) : null;
  const dated = stay && nights !== null ? stay : null;
  const adults = dated ? people(dated.adults, 1) : null;
  const children = dated ? people(dated.children, 0) : null;
  const links: OtaLink[] = [];

  const booking = bare(house.booking_url ?? "", /(^|\.)booking\.com$/i);
  if (booking) {
    if (dated) {
      booking.searchParams.set("checkin", dated.checkIn);
      booking.searchParams.set("checkout", dated.checkOut);
      booking.searchParams.set("group_adults", String(adults ?? 2));
      booking.searchParams.set("group_children", String(children ?? 0));
      booking.searchParams.set("no_rooms", "1");
    }
    links.push({ site: "Booking.com", url: booking.toString() });
  }

  const agoda = bare(house.agoda_url ?? "", /(^|\.)agoda\.com$/i);
  if (agoda) {
    if (dated && nights !== null) {
      agoda.searchParams.set("checkIn", dated.checkIn);
      agoda.searchParams.set("checkOut", dated.checkOut);
      agoda.searchParams.set("los", String(nights));
      agoda.searchParams.set("adults", String(adults ?? 2));
      agoda.searchParams.set("children", String(children ?? 0));
      agoda.searchParams.set("rooms", "1");
    }
    links.push({ site: "Agoda", url: agoda.toString() });
  }

  return links;
}
