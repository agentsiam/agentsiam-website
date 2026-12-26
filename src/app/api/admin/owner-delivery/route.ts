import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { NEW_CANDIDATE } from "@/lib/admin/routes";
import { findBlockedPoolRow, refusalReason } from "@/lib/admin/blocked";
import { offerRefusal } from "@/lib/admin/pool-state";
import { candidateFromPool } from "@/lib/admin/owner-delivery";
import { linkedHandles, personOfProperty } from "@/lib/admin/property-person";
import {
  LEAD_ID,
  PROPERTY_ID,
  readBlocked,
  readLead,
  readPeople,
  readProperty,
  recordOffer,
  updateOwnerLead,
  updatePartner,
  updateProperty,
  updateShortlist,
} from "@/lib/admin/store";
import { candidateId, emptyCandidate, today, type Candidate } from "@/lib/admin/types";

// Node runtime: the store reads the filesystem when it is pointed at a local checkout.
export const runtime = "nodejs";

/**
 * The three things a person records while putting a renter's requirement to pool owners by
 * hand. Nothing here sends a message to anyone: the admin writes the message, a person sends
 * it from their own account, and these record that it happened.
 *
 *   add    a pool property goes on the lead's shortlist, through the same blocked check and
 *          pool link a candidate typed into the form goes through
 *   asked  the owner was asked today: `asked_on`, and `contacted` if it was still `to contact`
 *   terms  the owner accepted the introduction terms: `g2_terms_agreed` yes on the pool row,
 *          which is what lets the admin offer the renter's details for that property, and
 *          today as the last contact on the owner lead or partner linked to it
 */

type Body = { action?: unknown; leadId?: unknown; propertyId?: unknown; candidateId?: unknown };

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

function failed(error: unknown, fallback: string) {
  return bad(error instanceof Error ? error.message : fallback, 502);
}

/**
 * Thrown from inside the shortlist write when the candidate is not on the file as it is at
 * that moment, so the write stops before anything is written.
 */
class NotOnShortlist extends Error {}

export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return bad("Not signed in.", 401);

  let body: Body;
  try {
    const parsed: unknown = await request.json();
    // JSON that is not an object, such as a body of `null`, parses without an error and
    // then fails at the first field read, which crashed the route instead of answering.
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError();
    body = parsed as Body;
  } catch {
    return bad("Malformed request.");
  }

  const action = typeof body.action === "string" ? body.action : "";
  const leadId = typeof body.leadId === "string" ? body.leadId : "";
  const propertyId = typeof body.propertyId === "string" ? body.propertyId : "";
  const id = typeof body.candidateId === "string" ? body.candidateId : "";

  if (!LEAD_ID.test(leadId)) return bad("That is not a lead ID.");
  const lead = await readLead(leadId);
  if (!lead) return bad(`No lead ${leadId}.`, 404);

  if (action === "add") {
    if (!PROPERTY_ID.test(propertyId)) return bad("That is not a property ID.");
    const property = await readProperty(propertyId);
    if (!property) return bad(`No property ${propertyId} in the pool.`, 404);
    const refusal = offerRefusal(property);
    if (refusal) return bad(refusal);

    const candidate: Candidate = { ...emptyCandidate(), ...candidateFromPool(property) };

    let blocked;
    try {
      blocked = await readBlocked();
    } catch (error) {
      return bad(error instanceof Error ? error.message : "The blocked list is not readable.", 503);
    }
    // The whole pool row, not only what the candidate made from it keeps: the same check a
    // candidate typed by name gets when its save links it to this row, with every handle of
    // the people linked to it. Read in full or not at all.
    let handles: string[];
    try {
      handles = linkedHandles(property, await readPeople());
    } catch (error) {
      return bad(
        `Not added, because the owner leads, partners or contacts could not be read for the blocked check. ${
          error instanceof Error ? error.message : ""
        }`.trim(),
        503,
      );
    }
    const match = findBlockedPoolRow(blocked, property, handles);
    if (match) return bad(refusalReason(match), 422);

    // The shortlist first, because it is the decision, then the pool row's note that the
    // house was put to this lead. The two files cannot be written in one commit, so a failure
    // between them leaves the house on the shortlist with the pool row not yet saying so,
    // and pressing Add again finishes the job: it never adds a second candidate, and it
    // records the offer whether or not the shortlist needed writing. The other order left a
    // pool row saying a house was offered to a lead whose shortlist never got it.
    try {
      const now = today();
      await updateShortlist(
        leadId,
        (current) => {
          // Already there: nothing to add, and no second candidate for one property.
          if (current.candidates.some((entry) => entry.property_id === candidate.property_id)) {
            return current;
          }
          return {
            lead_id: leadId,
            updated_on: now,
            candidates: [
              ...current.candidates,
              {
                ...candidate,
                // "new" is the empty form's address: never a candidate's id.
                id: candidateId(candidate.property_name, [
                  ...current.candidates.map((entry) => entry.id),
                  NEW_CANDIDATE,
                ]),
                added_by: session.who,
                added_on: now,
                updated_by: session.who,
                updated_on: now,
              },
            ],
          };
        },
        `Shortlist ${leadId}: add ${property.name} from the pool, ${propertyId} (${session.who} via the admin)`,
      );
    } catch (error) {
      return failed(error, "The property was not added.");
    }

    // Only the offer is recorded on the pool row. The candidate's facts were read from this
    // row through the candidate's fixed lists, so writing them back put "unknown" over a
    // licence worded any other way and cut a list of channels down to its first.
    try {
      await recordOffer(property.property_id, leadId, session.who);
    } catch (error) {
      const why = error instanceof Error ? ` ${error.message.trim().replace(/\.?$/, ".")}` : "";
      return bad(
        `${propertyId} is on the shortlist for ${leadId}, but its pool row could not be updated ` +
          `to say it was offered to this lead.${why} Press Add to shortlist again to record it; ` +
          `it will not add the house twice.`,
        502,
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "asked") {
    if (!id) return bad("Which candidate?");
    const now = today();
    try {
      // A candidate that is not there stops the write before it happens. The answer used to
      // come after the write, so a lead with no shortlist file got one, and a shortlist got
      // a new date in a commit that recorded nothing.
      await updateShortlist(
        leadId,
        (current) => {
          if (!current.candidates.some((entry) => entry.id === id)) throw new NotOnShortlist();
          return {
            lead_id: leadId,
            updated_on: now,
            candidates: current.candidates.map((entry) =>
              entry.id !== id
                ? entry
                : {
                    ...entry,
                    asked_on: now,
                    status: entry.status === "to contact" ? "contacted" : entry.status,
                    updated_by: session.who,
                    updated_on: now,
                  },
            ),
          };
        },
        `Shortlist ${leadId}: owner of ${id} asked (${session.who} via the admin)`,
      );
      return NextResponse.json({ ok: true, asked_on: now });
    } catch (error) {
      if (error instanceof NotOnShortlist) {
        return bad(
          `No candidate ${id} on ${leadId}, so nothing was recorded. Reload the lead page to see ` +
            `its shortlist as it is now.`,
          404,
        );
      }
      return failed(error, "The date was not recorded.");
    }
  }

  if (action === "terms") {
    if (!PROPERTY_ID.test(propertyId)) return bad("That is not a property ID.");
    const property = await readProperty(propertyId);
    if (!property) return bad(`No property ${propertyId} in the pool.`, 404);
    // The contact date goes on the person, never on the property. Read first, so a house with
    // nobody linked is said rather than recorded half.
    let person;
    try {
      person = personOfProperty(property, await readPeople());
    } catch (error) {
      return failed(error, "The owner leads, partners or contacts could not be read.");
    }
    try {
      await updateProperty(propertyId, { g2_terms_agreed: "yes" }, session.who);
    } catch (error) {
      return failed(error, "The acceptance was not recorded.");
    }
    const record = person?.record ?? null;
    if (!record) {
      return NextResponse.json({
        ok: true,
        warning: `Terms recorded on ${propertyId}. No owner lead or partner is linked to it, so no last contact date was written. Link one on the property.`,
      });
    }
    try {
      const on = today();
      if (record.kind === "owner lead") await updateOwnerLead(record.id, { last_contact_date: on }, session.who);
      else await updatePartner(record.id, { last_contact_date: on }, session.who);
      return NextResponse.json({ ok: true });
    } catch (error) {
      const why = error instanceof Error ? ` ${error.message.trim().replace(/\.?$/, ".")}` : "";
      return bad(
        `Terms recorded on ${propertyId}, but the last contact date on ${record.kind} ${record.id} was not.${why} Set it on ${record.id} by hand.`,
        502,
      );
    }
  }

  return bad("Unknown action.");
}
