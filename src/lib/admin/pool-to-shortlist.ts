import { findBlockedPoolRow, refusalReason } from "./blocked";
import { candidateFromPool } from "./owner-delivery";
import { offerRefusal } from "./pool-state";
import { linkedHandles } from "./property-person";
import { NEW_CANDIDATE } from "./routes";
import { readBlocked, readPeople, recordOffer, updateShortlist } from "./store";
import { candidateId, emptyCandidate, today, type Candidate, type PoolProperty } from "./types";

/**
 * Putting a pool property on a guest lead's shortlist: the one way it is done, for the admin's
 * Houses offered and for the agent API, so neither can skip a check the other makes.
 */

/** Why the property was not put on the shortlist, with the HTTP status that says it. */
export class PoolToShortlistError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function because(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** Refuses a closed house, then one that matches a blocked operator. The whole pool row is checked, not only
 * what the candidate made from it keeps, with every handle of the people linked to it. Read in
 * full or not at all: a list that cannot be read refuses too. */
export async function refuseHouse(property: PoolProperty): Promise<void> {
  const closed = offerRefusal(property);
  if (closed) throw new PoolToShortlistError(closed, 400);
  let blocked;
  try {
    blocked = await readBlocked();
  } catch (error) {
    throw new PoolToShortlistError(because(error, "The blocked list is not readable."), 503);
  }
  let handles: string[];
  try {
    handles = linkedHandles(property, await readPeople());
  } catch (error) {
    throw new PoolToShortlistError(
      `Not added, because the owner leads, partners or contacts could not be read for the blocked check. ${because(error, "")}`.trim(),
      503,
    );
  }
  const match = findBlockedPoolRow(blocked, property, handles);
  if (match) throw new PoolToShortlistError(refusalReason(match), 422);
}

/**
 * Add the property to the lead's shortlist and record the offer on its pool row. The caller has
 * found both. `via` is how the commit message says who did it. Answers whether the house was
 * added, false when it was already on the shortlist.
 *
 * The shortlist first, because it is the decision, then the pool row's note that the house was
 * put to this lead. The two files cannot be written in one commit, so a failure between them
 * leaves the house on the shortlist with the pool row not yet saying so, and adding it again
 * finishes the job: it never adds a second candidate, and it records the offer whether or not
 * the shortlist needed writing. The other order left a pool row saying a house was offered to a
 * lead whose shortlist never got it.
 */
export async function addPoolPropertyToShortlist(
  leadId: string,
  property: PoolProperty,
  who: string,
  via: string,
): Promise<{ added: boolean }> {
  await refuseHouse(property);

  const candidate: Candidate = { ...emptyCandidate(), ...candidateFromPool(property) };
  let added = false;
  try {
    const now = today();
    await updateShortlist(
      leadId,
      (current) => {
        // Set on every attempt: a retry reads the file again, and may find the house there.
        added = !current.candidates.some((entry) => entry.property_id === candidate.property_id);
        if (!added) return current;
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
              added_by: who,
              added_on: now,
              updated_by: who,
              updated_on: now,
            },
          ],
        };
      },
      `Shortlist ${leadId}: add ${property.name} from the pool, ${property.property_id} (${via})`,
    );
  } catch (error) {
    throw new PoolToShortlistError(because(error, "The property was not added."), 502);
  }

  // Only the offer is recorded on the pool row. The candidate's facts were read from this row
  // through the candidate's fixed lists, so writing them back put "unknown" over a licence
  // worded any other way and cut a list of channels down to its first.
  try {
    await recordOffer(property.property_id, leadId, who);
  } catch (error) {
    const why = error instanceof Error ? ` ${error.message.trim().replace(/\.?$/, ".")}` : "";
    throw new PoolToShortlistError(
      `${property.property_id} is on the shortlist for ${leadId}, but its pool row could not be updated ` +
        `to say it was offered to this lead.${why} Add it to the shortlist again to record it; ` +
        `it will not add the house twice.`,
      502,
    );
  }
  return { added };
}
