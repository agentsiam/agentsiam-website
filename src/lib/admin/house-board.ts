/**
 * Which house for whom: every open guest lead against every pool house, in one list, for a page in
 * the admin and for the agents (Paul, 30/12/2026). The rule is the CRM README's in
 * agentsiam-consulting, "Choosing houses for a guest lead"; change it there first.
 *
 * It adds up what `matchHouses` says per guest and decides nothing itself. What it adds is the view
 * across guests: an owner is asked once for every guest their houses fit, not once per guest, and a
 * confirmed house that suits two guests says so. Nothing is stored, so nobody fills it in. Pure.
 */

import { isSettled, ENOUGH_CONFIRMED, type HouseMatches, type MatchedHouse, type MovedHouse, type Need } from "./house-match";
import { personOfProperty, type People } from "./property-person";
import type { Lead, PoolProperty } from "./types";

export type BoardGuest = {
  lead_id: string;
  name: string;
  check_in: string;
  check_out: string;
  guests: number | null;
  /** What this guest needs next, the same line as on the lead's page. */
  next_step: string;
  /** The houses already offered to this guest and not turned down. They are not proposed again. */
  offered: HouseMatches["offered"];
};

type For = Pick<BoardGuest, "lead_id" | "name" | "check_in" | "check_out" | "guests">;
/** `also_for`: the other open guests this house is confirmed for, on nights that overlap. */
export type ProposedHouse = MatchedHouse & { also_for: string[] };
export type LaterHouse = MovedHouse & { also_for: string[] };

export type BoardAsk = {
  guest: For;
  house: MatchedHouse;
  /** ask: the nights and the total price. asked: no answer yet. price: the nights are confirmed. */
  what: "ask" | "asked" | "price";
};

export type BoardOwner = {
  /** The owner lead or partner, `L-####` or `PT-####`. */
  id: string;
  kind: "owner" | "partner";
  name: string;
  /** The one channel we write to them on, as on their record. Blank when nobody set it. */
  main_channel: string;
  /** The best house's points and chance, which the owners are ordered by. */
  points: number;
  asks: BoardAsk[];
};

export type HouseBoard = {
  propose: { guest: For; houses: ProposedHouse[] }[];
  check: BoardOwner[];
  if_guest_moves: { guest: For; houses: LaterHouse[] }[];
  guests: BoardGuest[];
};

export type LeadMatches = { lead: Pick<Lead, "lead_id" | "name">; need: Need; matches: HouseMatches };

const score = (house: MatchedHouse) => house.points + house.chance;
const overlap = (a: For, b: For) => a.check_in < b.check_out && b.check_in < a.check_out;

export function houseBoard(all: LeadMatches[], houses: PoolProperty[], people: People): HouseBoard {
  const forGuest = ({ lead, need }: LeadMatches): For => ({
    lead_id: lead.lead_id,
    name: lead.name,
    check_in: need.checkIn,
    check_out: need.checkOut,
    guests: need.guests,
  });
  const settled = new Map(all.map((one) => [one.lead.lead_id, one.matches.confirmed.filter(isSettled)]));
  const byId = new Map(houses.map((house) => [house.property_id, house]));

  const alsoFor = (guest: For, propertyId: string) =>
    all
      .filter(
        (other) =>
          other.lead.lead_id !== guest.lead_id &&
          overlap(guest, forGuest(other)) &&
          settled.get(other.lead.lead_id)?.some((theirs) => theirs.property_id === propertyId),
      )
      .map((other) => other.lead.lead_id);

  const propose = all
    .map((one) => {
      const guest = forGuest(one);
      return {
        guest,
        houses: (settled.get(guest.lead_id) ?? []).filter((house) => !house.offered_on).map((house) => ({
          ...house,
          also_for: alsoFor(guest, house.property_id),
        })),
      };
    })
    .filter((one) => one.houses.length > 0);

  // An owner asked today for one guest is asked in the same message for every other guest the house
  // fits, those further down their own line included, as long as that guest's owners are being asked.
  const wanted = new Set(
    all.flatMap(({ matches }) => [...matches.ask_now, ...matches.asked].map((house) => house.property_id)),
  );
  const owners = new Map<string, BoardOwner>();
  for (const one of all) {
    const { matches } = one;
    const inLine = matches.ask_now.length > 0 ? matches.next_in_line.filter((house) => wanted.has(house.property_id)) : [];
    const asks: [BoardAsk["what"], MatchedHouse[]][] = [
      ["ask", [...matches.ask_now, ...inLine]],
      ["asked", matches.asked],
      ["price", matches.confirmed.filter((house) => !isSettled(house))],
    ];
    for (const [what, found] of asks) {
      for (const house of found) {
        const row = byId.get(house.property_id);
        const id = row?.owner_lead_id || row?.partner_id;
        if (!row || !id) continue;
        const person = personOfProperty(row, people);
        const owner: BoardOwner = owners.get(id) ?? {
          id,
          kind: row.owner_lead_id ? "owner" : "partner",
          name: person?.holder.name || "",
          main_channel: person?.mainChannel ?? "",
          points: 0,
          asks: [],
        };
        owner.points = Math.max(owner.points, score(house));
        owner.asks.push({ guest: forGuest(one), house, what });
        owners.set(id, owner);
      }
    }
  }
  const check = [...owners.values()].sort(
    (a, b) =>
      // An owner with nothing new to be asked waits below the ones to write to today.
      Number(a.asks.every((ask) => ask.what === "asked")) - Number(b.asks.every((ask) => ask.what === "asked")) ||
      b.points - a.points ||
      a.id.localeCompare(b.id),
  );
  for (const owner of check) {
    owner.asks.sort((a, b) => score(b.house) - score(a.house) || a.house.property_id.localeCompare(b.house.property_id));
  }

  return {
    propose,
    check,
    if_guest_moves: all
      .map((one) => ({ ...one, later: one.matches.if_guest_moves.filter((house) => !house.offered_on) }))
      .filter((one) => one.later.length > 0 && (settled.get(one.lead.lead_id) ?? []).length < ENOUGH_CONFIRMED)
      .map((one) => {
        const guest = forGuest(one);
        const houses = one.later.map((house) => ({ ...house, also_for: alsoFor(guest, house.property_id) }));
        return { guest, houses };
      }),
    guests: all.map((one) => ({
      ...forGuest(one),
      next_step: one.matches.next_step,
      offered: one.matches.offered,
    })),
  };
}
