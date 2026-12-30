import Link from "next/link";
import { AddHouseButton } from "@/components/admin/add-pool-house";
import type { HouseMatches, MatchedHouse, Need } from "@/lib/admin/house-match";
import { proseDate } from "@/lib/admin/dates";
import { adminPropertyPath } from "@/lib/admin/routes";

/** What the list was worked out from, so a wrong answer is seen before a house is asked about. */
function needWords(need: Need): string {
  const { bedrooms } = need;
  return [
    need.checkIn ? `${proseDate(need.checkIn)} to ${proseDate(need.checkOut)}` : "",
    need.guests ? `${need.guests} guests` : "",
    bedrooms
      ? `${bedrooms.most === null ? `${bedrooms.fewest} or more` : `${bedrooms.fewest} to ${bedrooms.most}`} bedrooms, ${need.bedroomsFrom}`
      : "",
    need.budget.total === null ? "" : `THB ${Math.round(need.budget.total).toLocaleString("en-GB")} for the stay`,
    need.mustHaves.join(", "),
  ]
    .filter(Boolean)
    .join("; ");
}

function Row({ leadId, house }: { leadId: string; house: MatchedHouse & { move_to?: string } }) {
  const price =
    house.guest_price_for_stay === null
      ? "price not known"
      : `THB ${house.guest_price_for_stay.toLocaleString("en-GB")} for the stay${house.price_from_nightly_rate ? ", nightly rate added up" : ""}`;
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3">
      <span className="w-8 shrink-0 font-semibold tabular-nums" title="Points out of 100">
        {house.points}
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <Link href={adminPropertyPath(house.property_id)} className="font-semibold text-primary hover:underline">
          {house.name}
        </Link>{" "}
        <span className="text-xs text-muted">{house.property_id}</span>
        <p className="text-xs text-muted">
          {[house.bedrooms ? `${house.bedrooms} bed` : "", house.pool ? `pool: ${house.pool}` : "", price].filter(Boolean).join(", ")}
        </p>
        {house.move_to ? <p className="text-xs text-text">Check-in from {proseDate(house.move_to)}</p> : null}
        <p className="text-xs text-muted">{house.availability}</p>
        {house.status_note ? <p className="line-clamp-2 text-xs text-muted">Note: {house.status_note}</p> : null}
        {house.asked_on ? <p className="text-xs text-text">Asked {proseDate(house.asked_on)}, no answer yet</p> : null}
        {house.to_ask.length > 0 ? <p className="text-xs text-text">To ask: {house.to_ask.join(", ")}</p> : null}
        {house.doubts.map((doubt) => (
          <p key={doubt} className="text-xs text-deep-gold">
            {doubt}
          </p>
        ))}
      </div>
      {house.on_shortlist ? (
        <span className="text-xs text-muted">Offered below</span>
      ) : (
        <AddHouseButton leadId={leadId} propertyId={house.property_id} name={house.name} />
      )}
    </li>
  );
}

function Rows({ leadId, houses }: { leadId: string; houses: (MatchedHouse & { move_to?: string })[] }) {
  return (
    <ul className="divide-y divide-hairline">
      {houses.map((house) => (
        <Row key={house.property_id} leadId={leadId} house={house} />
      ))}
    </ul>
  );
}

function Folded({ leadId, title, houses }: { leadId: string; title: string; houses: MatchedHouse[] }) {
  if (houses.length === 0) return null;
  return (
    <details className="mt-3 border-t border-hairline pt-3">
      <summary className="cursor-pointer text-xs font-semibold text-muted">
        {title} ({houses.length})
      </summary>
      <Rows leadId={leadId} houses={houses} />
    </details>
  );
}

/** Which pool houses fit this guest, best first. The rule is the CRM README's, "Choosing houses for
 * a guest lead"; src/lib/admin/house-match.ts works it out. */
export function HouseMatchList({
  leadId,
  need,
  matches,
  open,
}: {
  leadId: string;
  need: Need;
  matches: HouseMatches;
  /** Open while nothing is offered yet; folded once the houses offered are the work. */
  open: boolean;
}) {
  const { confirmed, ask_now: askNow, asked, left_out: out } = matches;
  const words = needWords(need);
  return (
    <details open={open} className="mt-4 rounded-box border border-hairline p-4">
      <summary className="cursor-pointer font-semibold">
        Houses that fit
        {need.bedrooms === null ? "" : `: ${confirmed.length} confirmed free, ${askNow.length} to ask now`}
      </summary>
      {words ? <p className="mt-1 text-xs text-muted">Matched on: {words}</p> : null}
      {need.notes.map((note) => (
        <p key={note} className="mt-1 text-xs text-deep-gold">
          {note}
        </p>
      ))}
      {need.bedrooms === null ? null : (
        <>
          <p className="mt-3 font-semibold">{matches.next_step}</p>
          <h4 className="mt-4 text-xs font-semibold">Owner confirmed free ({confirmed.length})</h4>
          {confirmed.length > 0 ? (
            <Rows leadId={leadId} houses={confirmed} />
          ) : (
            <p className="mt-1 text-xs text-muted">None yet.</p>
          )}
          {askNow.length > 0 ? (
            <>
              <h4 className="mt-4 text-xs font-semibold">Ask now ({askNow.length})</h4>
              <Rows leadId={leadId} houses={askNow} />
            </>
          ) : null}
          {asked.length > 0 ? (
            <>
              <h4 className="mt-4 text-xs font-semibold">Asked, no answer yet ({asked.length})</h4>
              <Rows leadId={leadId} houses={asked} />
            </>
          ) : null}
          <Folded leadId={leadId} title="Fits if the guest can move" houses={matches.if_guest_moves} />
          <Folded leadId={leadId} title="Next in line" houses={matches.next_in_line} />
          <Folded leadId={leadId} title="Has a problem, not asked" houses={matches.has_problem} />
          {out.length > 0 ? (
            <details className="mt-3 border-t border-hairline pt-3 text-xs">
              <summary className="cursor-pointer font-semibold text-muted">Left out ({out.length}), with why</summary>
              <ul className="mt-2 space-y-1 text-muted">
                {out.map((house) => (
                  <li key={house.property_id}>
                    <Link href={adminPropertyPath(house.property_id)} className="text-primary hover:underline">
                      {house.property_id} {house.name}
                    </Link>
                    : {house.reasons.join("; ")}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </details>
  );
}
