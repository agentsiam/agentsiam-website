import Link from "next/link";
import type { ReactNode } from "react";
import { proseDate } from "@/lib/admin/dates";
import { requireSession } from "@/lib/admin/guard";
import type { BoardAsk, BoardGuest, BoardOwner, HouseBoard } from "@/lib/admin/house-board";
import type { MatchedHouse } from "@/lib/admin/house-match";
import { readHouseBoard } from "@/lib/admin/lead-matches";
import { adminLeadPath, adminOwnerPath, adminPartnerPath, adminPropertyPath } from "@/lib/admin/routes";
import { storeProblem } from "@/lib/admin/store";

/**
 * Which house for whom: every open guest lead against every pool house. What is confirmed and can be
 * proposed, whose dates still have to be checked, and what fits if the guest can arrive a few days
 * later. The agents read the same list at /api/agent/house-board. Nothing is filled in here.
 */

export const dynamic = "force-dynamic";

type Guest = Pick<BoardGuest, "lead_id" | "name" | "check_in" | "check_out" | "guests">;

const LINK = "font-semibold text-primary hover:underline";

function GuestWords({ guest }: { guest: Guest }) {
  const says = [
    guest.check_in ? `${proseDate(guest.check_in)} to ${proseDate(guest.check_out)}` : "no exact dates",
    guest.guests ? `${guest.guests} ${guest.guests === 1 ? "guest" : "guests"}` : "",
  ].filter(Boolean);
  return (
    <>
      <Link href={adminLeadPath(guest.lead_id)} className={LINK}>
        {guest.lead_id} {guest.name}
      </Link>{" "}
      <span className="text-xs text-muted">{says.join(", ")}</span>
    </>
  );
}

function HouseWords({ house }: { house: MatchedHouse }) {
  return (
    <>
      <Link href={adminPropertyPath(house.property_id)} className={LINK}>
        {house.property_id} {house.name}
      </Link>{" "}
      <span className="text-xs text-muted">fits {house.points} of 100</span>
    </>
  );
}

function AlsoFor({ leads }: { leads: string[] }) {
  if (leads.length === 0) return null;
  return <p className="text-xs text-deep-gold">Also confirmed for {leads.join(" and ")} on overlapping nights</p>;
}

const priceWords = (house: MatchedHouse) =>
  house.guest_price_for_stay === null
    ? "price not known"
    : `THB ${house.guest_price_for_stay.toLocaleString("en-GB")} for the stay${house.price_from_nightly_rate ? ", nightly rate added up" : ""}`;

function Group({ title, says, empty, children }: { title: string; says: string; empty: string; children: ReactNode[] }) {
  return (
    <section className="mt-6 rounded-panel border border-hairline bg-bg p-5">
      <h2 className="text-base font-semibold text-text">
        {title} ({children.length})
      </h2>
      <p className="mt-1 text-xs text-muted">{says}</p>
      {children.length > 0 ? (
        <ul className="mt-2 divide-y divide-hairline text-sm">{children}</ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

const ASK_WORDS: Record<BoardAsk["what"], (ask: BoardAsk) => string> = {
  ask: () => "Ask the nights and the total price",
  asked: (ask) => `Asked ${proseDate(ask.house.asked_on)}, no answer yet`,
  price: () => "Nights confirmed, ask the price",
};

function Owner({ owner }: { owner: BoardOwner }) {
  const houses = [...new Map(owner.asks.map((ask) => [ask.house.property_id, ask.house])).values()];
  return (
    <li className="py-4">
      <p>
        <Link href={owner.kind === "owner" ? adminOwnerPath(owner.id) : adminPartnerPath(owner.id)} className={LINK}>
          {owner.id} {owner.name}
        </Link>{" "}
        <span className="text-xs text-muted">{[owner.kind === "owner" ? "owner" : "property agent", owner.main_channel].filter(Boolean).join(", ")}</span>
      </p>
      <ul className="mt-2 space-y-3">
        {houses.map((house) => (
          <li key={house.property_id} className="border-l-2 border-hairline pl-3">
            <HouseWords house={house} />
            <ul className="mt-1 space-y-1">
              {owner.asks
                .filter((ask) => ask.house.property_id === house.property_id)
                .map((ask) => (
                  <li key={ask.guest.lead_id}>
                    For <GuestWords guest={ask.guest} />
                    <p className="text-xs text-text">
                      {ASK_WORDS[ask.what](ask)}. <span className="text-muted">On record: {ask.house.availability}.</span>
                    </p>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Board({ board }: { board: HouseBoard }) {
  return (
    <>
      <Group title="Propose" says="The owner confirmed the nights, the price is known, and the guest has not been offered it yet." empty="No confirmed house is waiting to be offered.">
        {board.propose.map(({ guest, houses }) => (
          <li key={guest.lead_id} className="py-4">
            <GuestWords guest={guest} />
            <ul className="mt-2 space-y-2">
              {houses.map((house) => (
                <li key={house.property_id} className="border-l-2 border-hairline pl-3">
                  <HouseWords house={house} />
                  <p className="text-xs text-text">{priceWords(house)}</p>
                  <AlsoFor leads={house.also_for} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </Group>
      <Group
        title="Check"
        says="It fits, and the owner has not confirmed it. One message per owner covers every guest below their name. The best fit that is most likely free comes first."
        empty="No owner has to be asked."
      >
        {board.check.map((owner) => (
          <Owner key={owner.id} owner={owner} />
        ))}
      </Group>
      <Group
        title="Fits if the guest can move"
        says="Free for the same number of nights, up to 7 days after their check-in. Offer it only while fewer than 2 houses are confirmed for them."
        empty="No house becomes free within 7 days of a guest's check-in."
      >
        {board.if_guest_moves.map(({ guest, houses }) => (
          <li key={guest.lead_id} className="py-4">
            <GuestWords guest={guest} />
            <ul className="mt-2 space-y-2">
              {houses.map((house) => (
                <li key={house.property_id} className="border-l-2 border-hairline pl-3">
                  <HouseWords house={house} />
                  <p className="text-xs text-text">
                    Check-in from {proseDate(house.move_to)}. <span className="text-muted">On record: {house.availability}.</span>
                  </p>
                  <AlsoFor leads={house.also_for} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </Group>
      <Group title="Every open guest" says="What each one needs next." empty="No guest lead is open.">
        {board.guests.map((guest) => (
          <li key={guest.lead_id} className="py-3">
            <GuestWords guest={guest} />
            {guest.offered.length > 0 ? (
              <p className="text-xs text-text">
                Offered {guest.offered.map((house) => `${house.property_id} ${house.name} on ${proseDate(house.offered_on)}`).join(", ")}.
              </p>
            ) : null}
            <p className="text-xs text-text">{guest.next_step}</p>
          </li>
        ))}
      </Group>
    </>
  );
}

export default async function MatchingPage() {
  await requireSession();
  let problem = storeProblem();
  let board: HouseBoard | null = null;
  if (!problem) {
    try {
      board = await readHouseBoard();
    } catch (error) {
      problem = error instanceof Error ? error.message : "The list could not be read.";
    }
  }
  return (
    <>
      <h1 className="text-xl font-semibold text-text" style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}>
        Which house for whom
      </h1>
      <p className="mt-2 text-sm text-muted">
        Every open guest lead against every house in the pool. The CRM works it out, so there is nothing to fill in.
      </p>
      {board ? (
        <Board board={board} />
      ) : (
        <div className="mt-6 rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">{problem}</div>
      )}
    </>
  );
}
