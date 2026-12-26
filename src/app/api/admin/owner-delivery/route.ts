import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { addPoolPropertyToShortlist, PoolToShortlistError } from "@/lib/admin/pool-to-shortlist";
import { personOfProperty } from "@/lib/admin/property-person";
import {
  LEAD_ID,
  PROPERTY_ID,
  readLead,
  readPeople,
  readProperty,
  updateOwnerLead,
  updatePartner,
  updateProperty,
  updateShortlist,
} from "@/lib/admin/store";
import { today } from "@/lib/admin/types";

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
    // The closed and blocked checks, the shortlist and the pool row's offer, as the agent API does it too.
    try {
      await addPoolPropertyToShortlist(leadId, property, session.who, `${session.who} via the admin`);
    } catch (error) {
      if (error instanceof PoolToShortlistError) return bad(error.message, error.status);
      throw error;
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
