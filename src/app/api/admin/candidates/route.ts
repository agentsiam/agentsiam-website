import { NextResponse } from "next/server";
import { offerRefusal } from "@/lib/admin/pool-state";
import { currentSession } from "@/lib/admin/guard";
import { NEW_CANDIDATE } from "@/lib/admin/routes";
import {
  candidateFacts,
  findBlocked,
  findBlockedPoolRow,
  refusalReason,
} from "@/lib/admin/blocked";
import {
  LEAD_ID,
  linkCandidateToPool,
  poolRowFor,
  readBlocked,
  readLead,
  readPeople,
  readProperties,
  readShortlist,
  updateShortlist,
} from "@/lib/admin/store";
import { linkedHandles } from "@/lib/admin/property-person";
import {
  CANDIDATE_STATUSES,
  LICENCES,
  POOL_KINDS,
  STATUSES_NEEDING_READY,
  WALKABLE,
  YES_NO_UNKNOWN,
  candidateId,
  emptyCandidate,
  missingForReady,
  today,
  type Candidate,
  type CandidateStatus,
  type PoolProperty,
} from "@/lib/admin/types";

// Node runtime: the store reads the filesystem when it is pointed at a local checkout.
export const runtime = "nodejs";

/**
 * Saving and removing a shortlist candidate.
 *
 * Three things happen in order, and the order is the design. The session is checked, so a
 * signed-out caller never reaches the store even though the proxy already turned them
 * away. The candidate is validated, so a hand-rolled POST cannot write a status or a
 * licence value the document store does not recognise. Then the blocked list is checked,
 * and a match is refused with the outlet named: a candidate from another management
 * company's channel is never written, however it arrived.
 *
 * The write itself is a read, a change and a write of one JSON file, retried against the
 * newer file if it changed underneath. Two people saving two candidates on the same lead
 * in the same second cannot lose one.
 */

/**
 * The longest each free-text field may be, with the form's label for it. A longer value is
 * refused, never cut: a candidate added from the pool carries the pool row's own values,
 * and the save writes them back to that row, so a value cut at 120 characters shortened the
 * pool's name and contact for good, once mid-way through a profile link and once inside a
 * bracketed note, which then reached the owner message. The limits sit well above anything
 * the pool holds, so a value from the pool always fits.
 */
const MAX = {
  property_name: { max: 300, label: "Property name" },
  source_link: { max: 2000, label: "Source link" },
  area: { max: 500, label: "Area" },
  map_link: { max: 2000, label: "Map link" },
  bedrooms: { max: 200, label: "Bedrooms" },
  bed_set_up: { max: 500, label: "Bed set-up" },
  transport_if_not_walkable: { max: 1000, label: "Transport offered instead" },
  rejected_reason: { max: 1000, label: "Why it was rejected" },
  notes: { max: 4000, label: "Notes" },
} as const;

const MAX_PHOTO_LINK = 2000;

const MAX_PHOTO_LINKS = 20;

/** 50 million baht for one stay is not a price, it is a typo or a hand-rolled POST. */
const MAX_PRICE_THB = 50_000_000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function oneOf(value: unknown, allowed: readonly string[], fallback = ""): string | null {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (trimmed === "") return fallback;
  return allowed.includes(trimmed) ? trimmed : null;
}

type Incoming = Record<string, unknown>;

function badRequest(error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status: 400 });
}

/**
 * Another candidate on the shortlist that is already this pool row, when this save would
 * make a second one, or null. One pool house is one candidate per lead, the rule Add from
 * pool keeps: the form could add the same house a second time under its own name, and the
 * lead then carried two answers, two prices and two "asked" dates for one building. A
 * candidate that already pointed at the house before this save is not refused, so a pair
 * written before this rule can still be edited, and one of them removed.
 */
function sameHouse(candidates: Candidate[], propertyId: string, id: string): Candidate | null {
  if (!propertyId) return null;
  const before = id ? candidates.find((entry) => entry.id === id) : undefined;
  if (before?.property_id === propertyId) return null;
  return candidates.find((entry) => entry.property_id === propertyId && entry.id !== id) ?? null;
}

function alreadyThere(propertyId: string, twin: Candidate): string {
  return (
    `${propertyId} is already on this shortlist as ${twin.property_name || twin.id}. Open that ` +
    `candidate and change it there; nothing was saved.`
  );
}

/** Thrown from inside the shortlist write when another save put the same house there first. */
class SameHouseError extends Error {}

/**
 * Why an edit to a candidate that has left the shortlist is not saved. The form names the
 * candidate it opened; when that id is gone, somebody removed it while the form was open, and
 * the save used to put it back as a new candidate under another id.
 */
function removedMeanwhile(id: string, leadId: string): string {
  return (
    `${id} is no longer on the shortlist of ${leadId}: it was removed while this form was open, ` +
    `so the edit was not saved. Reload the lead page to see the shortlist as it is now, and add ` +
    `the house again if it belongs there.`
  );
}

/**
 * Thrown from inside the shortlist write when the candidate to remove is not on the file as
 * it is at that moment, so the write stops before anything is written.
 */
class NotOnShortlist extends Error {}

export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  let body: { leadId?: unknown; candidate?: unknown };
  try {
    const parsed: unknown = await request.json();
    // JSON that is not an object, such as a body of `null`, parses without an error and
    // then fails at the first field read, which crashed the route instead of answering.
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError();
    body = parsed as { leadId?: unknown; candidate?: unknown };
  } catch {
    return badRequest("Malformed request.");
  }

  const leadId = typeof body.leadId === "string" ? body.leadId : "";
  if (!LEAD_ID.test(leadId)) return badRequest("That is not a lead ID.");

  const incoming = (body.candidate ?? {}) as Incoming;

  // A shortlist only exists for a lead that exists. Without this, a crafted lead ID would
  // create a file in the document store for a renter nobody has ever spoken to.
  const lead = await readLead(leadId);
  if (!lead) return NextResponse.json({ error: `No lead ${leadId}.` }, { status: 404 });

  const typed = Object.fromEntries(
    Object.keys(MAX).map((key) => [key, text(incoming[key])]),
  ) as Record<keyof typeof MAX, string>;
  for (const [key, { max, label }] of Object.entries(MAX)) {
    const length = typed[key as keyof typeof MAX].length;
    if (length > max) {
      return badRequest(
        `${label} is ${length} characters long, and a candidate keeps at most ${max}. Shorten it and save again; nothing was saved.`,
      );
    }
  }

  const propertyName = typed.property_name;
  if (!propertyName) return badRequest("A candidate needs a property name.");

  const pool = oneOf(incoming.pool, POOL_KINDS);
  const walkable = oneOf(incoming.walkable, WALKABLE);
  const licence = oneOf(incoming.licence, LICENCES, "unknown");
  const available = oneOf(incoming.available, YES_NO_UNKNOWN, "unknown");
  const includesEverything = oneOf(incoming.price_includes_everything, YES_NO_UNKNOWN, "unknown");
  const status = oneOf(incoming.status, CANDIDATE_STATUSES, "to contact");

  if (
    pool === null ||
    walkable === null ||
    licence === null ||
    available === null ||
    includesEverything === null ||
    status === null
  ) {
    return badRequest("One of the fixed-choice fields holds a value this does not recognise.");
  }

  let price: number | null = null;
  if (incoming.total_price_thb !== null && incoming.total_price_thb !== undefined && incoming.total_price_thb !== "") {
    const parsed = Number(incoming.total_price_thb);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_PRICE_THB) {
      return badRequest("The total price has to be a number of baht, or left empty.");
    }
    price = Math.round(parsed);
  }

  const confirmedOn = text(incoming.availability_confirmed_on);
  if (confirmedOn && !ISO_DATE.test(confirmedOn)) {
    return badRequest("The date the owner confirmed has to be a date.");
  }

  const askedOn = text(incoming.asked_on);
  if (askedOn && !ISO_DATE.test(askedOn)) {
    return badRequest("The date the owner was asked has to be a date.");
  }

  const offeredOn = text(incoming.offered_on);
  if (offeredOn && !ISO_DATE.test(offeredOn)) {
    return badRequest("The date the guest was offered it has to be a date.");
  }

  const photoLinks = Array.isArray(incoming.photo_links)
    ? incoming.photo_links.map((link) => text(link)).filter(Boolean)
    : [];
  if (photoLinks.length > MAX_PHOTO_LINKS) {
    return badRequest(
      `A candidate keeps at most ${MAX_PHOTO_LINKS} photo links, and this has ${photoLinks.length}. Keep the best ${MAX_PHOTO_LINKS} and save again.`,
    );
  }
  const longLink = photoLinks.findIndex((link) => link.length > MAX_PHOTO_LINK);
  if (longLink >= 0) {
    return badRequest(
      `Photo link ${longLink + 1} is longer than ${MAX_PHOTO_LINK} characters. Paste a shorter link to the photo and save again.`,
    );
  }

  const candidate: Candidate = {
    ...emptyCandidate(),
    id: text(incoming.id).slice(0, 64),
    // Carried through from the stored candidate rather than typed. A pool id the caller
    // invented is checked against the pool before it is believed, in linkCandidateToPool.
    property_id: text(incoming.property_id).slice(0, 16),
    property_name: propertyName,
    source_link: typed.source_link,
    // Not typed: a candidate's owner is the person linked to its pool row, and their details
    // are shown from there. A candidate saved before that keeps what it had, below, so an old
    // shortlist file still opens and still saves as it was.
    contact_channel: "",
    contact_handle: "",
    area: typed.area,
    map_link: typed.map_link,
    bedrooms: typed.bedrooms,
    bed_set_up: typed.bed_set_up,
    pool,
    walkable,
    transport_if_not_walkable: walkable === "no" ? typed.transport_if_not_walkable : "",
    licence,
    asked_on: askedOn,
    offered_on: offeredOn,
    available,
    availability_confirmed_on: confirmedOn,
    total_price_thb: price,
    price_includes_everything: includesEverything,
    photo_links: photoLinks,
    status: status as CandidateStatus,
    rejected_reason: status === "rejected" ? typed.rejected_reason : "",
    notes: typed.notes,
  };

  // An existing candidate keeps the contact it was saved with, as it is on the file: the
  // form no longer sends one, and the blocked check still reads it.
  if (candidate.id) {
    let stored: Candidate | undefined;
    try {
      stored = (await readShortlist(leadId)).candidates.find((entry) => entry.id === candidate.id);
    } catch (error) {
      return NextResponse.json(
        {
          error: `The candidate was not saved, because the shortlist could not be read. ${
            error instanceof Error ? error.message : ""
          }`.trim(),
        },
        { status: 502 },
      );
    }
    if (stored) {
      candidate.contact_channel = stored.contact_channel ?? "";
      candidate.contact_handle = stored.contact_handle ?? "";
    }
  }

  if (candidate.status === "rejected" && !candidate.rejected_reason) {
    return badRequest("A rejection needs a reason.");
  }

  const missing = missingForReady(candidate);
  if (STATUSES_NEEDING_READY.includes(candidate.status) && missing.length > 0) {
    return NextResponse.json(
      {
        error: `Not complete enough for "${candidate.status}". Still missing: ${missing.join(", ")}.`,
        missing,
      },
      { status: 422 },
    );
  }

  // The blocked list is read on every save rather than cached, so an outlet added a minute
  // ago is enforced a minute later.
  let blockedList;
  try {
    blockedList = await readBlocked();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The blocked list is not readable." },
      { status: 503 },
    );
  }

  const match = findBlocked(blockedList, candidateFacts(candidate));
  if (match) {
    return NextResponse.json({ error: refusalReason(match), blocked: true }, { status: 422 });
  }

  // The pool row this candidate is, when the pool already has it, is checked as well, with
  // the same check Add from pool makes. A candidate typed by name with no contact carries
  // nothing to match, and the save then linked it to a blocked operator's pool row whose
  // contact would have refused it.
  let properties: PoolProperty[];
  try {
    properties = await readProperties();
  } catch (error) {
    return NextResponse.json(
      {
        error: `The candidate was not saved, because the property pool could not be read. ${
          error instanceof Error ? error.message : ""
        }`.trim(),
      },
      { status: 502 },
    );
  }
  const poolRow = poolRowFor(candidate, properties);
  // A closed house takes no new guest lead. One already on the shortlist can still be edited.
  const refusal = poolRow && !candidate.id ? offerRefusal(poolRow) : null;
  if (refusal) return badRequest(refusal);
  // The people linked to that row hold its contact details, so they are checked too. Read in
  // full or not at all: a house is never passed on a partial read.
  let rowMatch = null;
  if (poolRow) {
    try {
      rowMatch = findBlockedPoolRow(blockedList, poolRow, linkedHandles(poolRow, await readPeople()));
    } catch (error) {
      return NextResponse.json(
        {
          error: `The candidate was not saved, because the owner leads, partners or contacts could not be read for the blocked check. ${
            error instanceof Error ? error.message : ""
          }`.trim(),
        },
        { status: 502 },
      );
    }
  }
  if (rowMatch) {
    return NextResponse.json({ error: refusalReason(rowMatch), blocked: true }, { status: 422 });
  }

  // Asked before anything is written, so a refused second copy leaves the pool untouched.
  // Asked again inside the shortlist write, against the file as it is then.
  if (poolRow || candidate.id) {
    let current;
    try {
      current = await readShortlist(leadId);
    } catch (error) {
      return NextResponse.json(
        {
          error: `The candidate was not saved, because the shortlist could not be read. ${
            error instanceof Error ? error.message : ""
          }`.trim(),
        },
        { status: 502 },
      );
    }
    // Refused before the pool is touched, and asked again inside the shortlist write.
    if (candidate.id && !current.candidates.some((entry) => entry.id === candidate.id)) {
      return NextResponse.json({ error: removedMeanwhile(candidate.id, leadId) }, { status: 409 });
    }
    const twin = poolRow ? sameHouse(current.candidates, poolRow.property_id, candidate.id) : null;
    if (poolRow && twin) {
      return NextResponse.json({ error: alreadyThere(poolRow.property_id, twin) }, { status: 409 });
    }
  }

  // The pool row first, so the candidate is saved already carrying its `property_id` and
  // one shortlist commit covers the whole save. A pool row written here and then a
  // shortlist save that fails leaves a property in the pool with no candidate pointing at
  // it, which is visible on the Property pool screen and is adopted rather than duplicated
  // on the next attempt, because the match falls back to the name.
  let propertyId = candidate.property_id;
  try {
    propertyId = await linkCandidateToPool(candidate, leadId, session.who, properties);
  } catch (error) {
    return NextResponse.json(
      {
        error: `The candidate was not saved, because the property pool could not be ${
          candidate.property_id ? "updated" : "added to"
        }. ${error instanceof Error ? error.message : ""}`.trim(),
      },
      { status: 502 },
    );
  }
  candidate.property_id = propertyId;

  const now = today();
  try {
    const saved = await updateShortlist(
      leadId,
      (current) => {
        const candidates = [...current.candidates];
        const twin = sameHouse(candidates, candidate.property_id, candidate.id);
        if (twin) throw new SameHouseError(alreadyThere(candidate.property_id, twin));
        const existing = candidate.id
          ? candidates.findIndex((entry) => entry.id === candidate.id)
          : -1;
        if (candidate.id && existing < 0) throw new NotOnShortlist();

        if (existing >= 0) {
          candidates[existing] = {
            ...candidate,
            added_by: candidates[existing].added_by,
            added_on: candidates[existing].added_on,
            updated_by: session.who,
            updated_on: now,
          };
        } else {
          candidates.push({
            ...candidate,
            // "new" is the address of the empty form, so a candidate given it as its id
            // could never be opened. It counts as taken, and such a name gets "new-2".
            id: candidateId(candidate.property_name, [
              ...candidates.map((entry) => entry.id),
              NEW_CANDIDATE,
            ]),
            added_by: session.who,
            added_on: now,
            updated_by: session.who,
            updated_on: now,
          });
        }

        return { lead_id: leadId, updated_on: now, candidates };
      },
      `Shortlist ${leadId}: ${candidate.id ? "update" : "add"} ${candidate.property_name} (${session.who} via the admin)`,
    );

    const stored =
      saved.candidates.find((entry) => entry.id === candidate.id) ??
      saved.candidates[saved.candidates.length - 1];
    return NextResponse.json({ ok: true, candidate: stored });
  } catch (error) {
    if (error instanceof NotOnShortlist) {
      return NextResponse.json({ error: removedMeanwhile(candidate.id, leadId) }, { status: 409 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The save did not land." },
      { status: error instanceof SameHouseError ? 409 : 502 },
    );
  }
}

export async function DELETE(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  let body: { leadId?: unknown; id?: unknown };
  try {
    const parsed: unknown = await request.json();
    // JSON that is not an object, such as a body of `null`, parses without an error and
    // then fails at the first field read, which crashed the route instead of answering.
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError();
    body = parsed as { leadId?: unknown; id?: unknown };
  } catch {
    return badRequest("Malformed request.");
  }

  const leadId = typeof body.leadId === "string" ? body.leadId : "";
  const id = typeof body.id === "string" ? body.id : "";
  if (!LEAD_ID.test(leadId) || !id) return badRequest("Which candidate, on which lead?");

  // A removal that removes nothing writes nothing. Before this check, removing from a lead
  // that does not exist answered "ok" and created a shortlist file for it, and removing a
  // candidate that was already gone re-dated the file in a commit that changed nothing else.
  let lead;
  try {
    lead = await readLead(leadId);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The leads list is not readable." },
      { status: 502 },
    );
  }
  if (!lead) return NextResponse.json({ error: `No lead ${leadId}.` }, { status: 404 });

  try {
    await updateShortlist(
      leadId,
      (current) => {
        if (!current.candidates.some((entry) => entry.id === id)) throw new NotOnShortlist();
        return {
          lead_id: leadId,
          updated_on: today(),
          candidates: current.candidates.filter((entry) => entry.id !== id),
        };
      },
      `Shortlist ${leadId}: remove ${id} (${session.who} via the admin)`,
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof NotOnShortlist) {
      return NextResponse.json(
        {
          error:
            `No candidate ${id} on ${leadId}, so nothing was removed. Reload the lead page to ` +
            `see its shortlist as it is now.`,
        },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The removal did not land." },
      { status: 502 },
    );
  }
}
