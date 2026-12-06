import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { CsvError } from "@/lib/admin/csv";
import { cleanInquiryChanges, inquiryChangesProblem, parseManualInquiry } from "@/lib/admin/manual-inquiry";
import {
  cleanChanges,
  leadRowProblem,
  recordSpec,
  writableFields,
  type RecordSpec,
} from "@/lib/admin/records";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import {
  addLead,
  addOwnerLead,
  addProperty,
  historyLine,
  LEAD_ID,
  linesWithId,
  OWNER_ID,
  ownersSharingContact,
  PROPERTY_ID,
  readInquiry,
  readLeads,
  readOwnerInquiry,
  readOwnerLeads,
  readProperties,
  RefusedError,
  StaleError,
  storeProblem,
  StoreError,
  updateInquiryFields,
  updateLead,
  updateOwnerLead,
  updateProperty,
  writeManualInquiry,
} from "@/lib/admin/store";
import { appendHistory, type OwnerLead } from "@/lib/admin/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Renter leads, owner leads and the property pool for agents: the Sales Support Agent's way
 * into the CRM.
 *
 * Outside /admin on purpose. The admin is a signed-in person with every screen; this is a key
 * per agent, from AGENT_TOKENS (src/lib/admin/agent-auth.ts), that opens these three tables
 * and nothing else. The field rules are the admin's own, from src/lib/admin/records.ts, so an
 * agent cannot write a column or a value a person could not.
 *
 * Stricter than the form in three ways, because nobody is looking at a screen:
 * - a key the record does not accept is refused by name rather than dropped;
 * - adding a row whose name is already in the table is refused, naming the existing ids,
 *   until the request says `notADuplicate: true`;
 * - every write can be sent with `dryRun: true` first, which validates it and answers with
 *   what would be written, and writes nothing.
 *
 * GET    ?kind=renter|owner|property            every row
 * GET    ?kind=renter|owner|property&id=G-0010  one row, and its inquiry record when there is one
 * POST   { kind, changes, inquiry?, historyEntry?, notADuplicate?, dryRun? } add a row
 * PATCH  { kind, id, changes?, inquiryChanges?, historyEntry?, dryRun? }    change one
 *
 * `inquiry` (a new renter lead, the enquiry as one object or as that object in JSON text) and
 * `inquiryChanges` (an existing renter lead, an object of top-level fields) carry the
 * structured enquiry; both refuse contact handles and values of the wrong type.
 * `historyEntry` is the owner pipeline's dated history line, the first one when adding.
 *
 * A row is read by its id, so an id that two rows of the file carry is refused with both line
 * numbers rather than answered with the first. An enquiry file that cannot be read does not
 * hold back its lead: the lead comes with `inquiry: null` and `inquiryProblem` saying which
 * file to mend.
 *
 * A pool property is a row in property-pool.csv, `P-####` in `property_id`. The answers keep
 * the lead shape, `leads` and `lead`, so the agent's tools read all three tables one way; a
 * property's `inquiry` is always null. Its name is matched for duplicates with spaces ignored
 * as well, because building names arrive as "The Base" and "TheBase". None of `inquiry`,
 * `inquiryChanges` or `historyEntry` applies to it, and each is refused rather than ignored.
 * Its photos are not here: they are added in the admin.
 */

type Kind = "renter" | "owner" | "property";

function refuse(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** "an owner lead", "a renter lead". */
function indefinite(word: string): string {
  return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`;
}

/**
 * The refusal for an id that more than one row carries, or null when it is one row's. Nothing
 * can tell which row such an id means, so an answer with the first would show one row's
 * cells under the other's name, and a change could land on the wrong one.
 */
async function sharedId(spec: RecordSpec, id: string, count: number) {
  if (count < 2) return null;
  const lines = await linesWithId(spec, id);
  const where =
    lines.length > 1 ? `, at lines ${lines.slice(0, -1).join(", ")} and ${lines[lines.length - 1]}` : "";
  return refuse(
    `${id} is on ${count} rows of ${spec.file}${where}, so it cannot be told which one is meant. Give each row its own ${spec.idColumn} in the file, then try again.`,
    409,
    { lines },
  );
}

function gate(request: Request): { who: string } | NextResponse {
  if (!AGENT_ACCESS_CONFIGURED) return refuse("Agent access is not configured.", 503);
  const agent = agentOf(request);
  if (!agent) return refuse("That key does not open the CRM.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  // What the commit messages say, so the document store's history tells a person's save
  // from an agent's.
  return { who: `${agent} through the agent API` };
}

const KIND_REFUSAL = "kind must be renter, owner or property.";

function kindOf(value: unknown): { kind: Kind; spec: RecordSpec } | null {
  if (value !== "renter" && value !== "owner" && value !== "property") return null;
  const spec = recordSpec(value);
  return spec ? { kind: value, spec } : null;
}

function idPattern(kind: Kind): RegExp {
  return kind === "renter" ? LEAD_ID : kind === "owner" ? OWNER_ID : PROPERTY_ID;
}

/**
 * Columns phase 1 of the CRM migration adds to the files, blank, before anything fills them.
 * Left out of every answer until phase 3 wires them in, so the agents see the rows exactly
 * as they did and a blank column is never read as "no contact" or "unassigned".
 */
const NOT_YET_LIVE: Record<Kind, readonly string[]> = {
  renter: [],
  owner: ["contact_id", "opportunity_id", "converted_on", "assigned_to"],
  property: ["owner_contact_id", "partner_id"],
};

function withoutNotYetLive(kind: Kind, row: Record<string, string>): Record<string, string> {
  const hidden = NOT_YET_LIVE[kind];
  if (hidden.length === 0) return row;
  return Object.fromEntries(Object.entries(row).filter(([key]) => !hidden.includes(key)));
}

async function rowsOf(kind: Kind): Promise<Record<string, string>[]> {
  const rows =
    kind === "renter"
      ? await readLeads()
      : kind === "owner"
        ? await readOwnerLeads()
        : await readProperties();
  return (rows as unknown as Record<string, string>[]).map((row) => withoutNotYetLive(kind, row));
}

/** Whether a body field carries anything. A tool that always sends the key, as null or an
 * empty string, has not asked for it. */
function carries(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  return typeof value !== "string" || value.trim() !== "";
}

/** Why a property request carries something only a lead takes, or null. */
function propertyRefusal(body: Record<string, unknown>): string | null {
  if (carries(body.inquiry)) return "A property has no structured enquiry; inquiry is only for a renter lead.";
  if (carries(body.inquiryChanges)) return "inquiryChanges is only for a renter lead.";
  if (carries(body.historyEntry)) return "A property has no history column; put it in notes instead.";
  return null;
}

/** A name with case, punctuation and spacing ignored, so "Alisa  Konoreva." is Alisa. */
function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** What two rows must share to count as the same: for a building, the name with the spaces
 * gone too. Letters of any script are kept, so two Thai names never match on being empty. */
function duplicateKey(kind: Kind, name: string): string {
  const key = nameKey(name);
  return kind === "property" ? key.replace(/\s+/g, "") : key;
}

/** Refuse a key the record does not write, by name, rather than drop it. */
function unknownKeys(spec: RecordSpec, changes: Record<string, unknown>): string[] {
  const allowed = new Set(writableFields(spec).map((field) => field.key));
  return Object.keys(changes).filter((key) => !allowed.has(key));
}

function storeFailure(error: unknown) {
  // A rule refused inside the write attempt, or the file cannot take the change: the
  // request's to change, so 400. Any other StoreError is the store's, 409, as before.
  if (error instanceof RefusedError || error instanceof CsvError) return refuse(error.message, 400);
  if (error instanceof StaleError) return refuse(error.message, 409, { changed: error.changed });
  if (error instanceof StoreError) return refuse(error.message, 409);
  throw error;
}

export async function GET(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;

  const url = new URL(request.url);
  const which = kindOf(url.searchParams.get("kind"));
  if (!which) return refuse(KIND_REFUSAL, 400);
  const id = (url.searchParams.get("id") ?? "").trim();

  try {
    const rows = await rowsOf(which.kind);
    if (!id) return NextResponse.json({ kind: which.kind, leads: rows });
    if (!idPattern(which.kind).test(id)) return refuse(`${id} is not ${indefinite(which.spec.one)} ID.`, 400);
    const matching = rows.filter((row) => row[which.spec.idColumn] === id);
    if (matching.length === 0) return refuse(`${id} is not in ${which.spec.file}.`, 404);
    const shared = await sharedId(which.spec, id, matching.length);
    if (shared) return shared;
    const lead = matching[0];
    // An enquiry file mended by hand can stop parsing. The lead is still worth answering
    // with; refusing it whole answered with a server error that named nothing.
    let inquiry: unknown = null;
    let inquiryProblem: string | null = null;
    try {
      inquiry =
        which.kind === "renter"
          ? await readInquiry(id)
          : which.kind === "owner"
            ? await readOwnerInquiry(id)
            : null;
    } catch (error) {
      if (!(error instanceof StoreError)) throw error;
      inquiryProblem = error.message;
    }
    return NextResponse.json(
      inquiryProblem ? { kind: which.kind, lead, inquiry, inquiryProblem } : { kind: which.kind, lead, inquiry },
    );
  } catch (error) {
    return storeFailure(error);
  }
}

/** The history entry sent, or a refusal when it is not text. */
function historyEntryOf(body: Record<string, unknown>): string | NextResponse {
  const sent = body.historyEntry;
  if (sent === undefined || sent === null) return "";
  if (typeof sent !== "string") return refuse("historyEntry must be text.", 400);
  return sent.trim();
}

export async function POST(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;

  const which = kindOf(body.kind);
  if (!which) return refuse(KIND_REFUSAL, 400);
  const isProperty = which.kind === "property";
  if (typeof body.changes !== "object" || body.changes === null || Array.isArray(body.changes)) {
    return refuse(`changes must be an object of the ${isProperty ? "property" : "lead"}'s columns.`, 400);
  }
  if (isProperty) {
    const refusal = propertyRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  const input = body.changes as Record<string, unknown>;
  const unknown = unknownKeys(which.spec, input);
  if (unknown.length > 0) {
    return refuse(`${which.spec.one} has no writable column ${unknown.join(", ")}.`, 400);
  }
  const cleaned = cleanChanges(which.spec, input, { adding: true });
  if ("error" in cleaned) return refuse(cleaned.error, 400);
  const name = cleaned.changes.name ?? "";
  if (!name) return refuse(isProperty ? "A new property needs a name." : "A new lead needs a name.", 400);
  // A new lead starts at `new` unless the agent says otherwise, as one added in the admin
  // does, so no row reaches the work queue without a stage.
  if (!isProperty && !cleaned.changes.stage) cleaned.changes.stage = "new";
  const stageRule = isProperty ? null : leadRowProblem(cleaned.changes, cleaned.changes);
  if (stageRule) return refuse(stageRule, 400);

  // An owner lead added with a history line starts its history with it. It used to be
  // dropped without a word, and the add answered as if it had been kept.
  const historyEntry = historyEntryOf(body);
  if (historyEntry instanceof NextResponse) return historyEntry;
  if (historyEntry && which.kind === "renter") {
    return refuse("A renter lead has no history column; put it in next_action instead.", 400);
  }
  if (historyEntry && which.kind === "owner") {
    cleaned.changes.history = appendHistory(cleaned.changes.history ?? "", historyLine(historyEntry, gated.who));
  }

  if (carries(body.inquiry) && which.kind !== "renter") {
    return refuse("A structured enquiry is only taken for a renter lead.", 400);
  }
  const parsed = parseManualInquiry(body.inquiry);
  if ("error" in parsed) return refuse(parsed.error, 400);

  try {
    const rows = await rowsOf(which.kind);
    const wanted = duplicateKey(which.kind, name);
    const byName = rows
      .filter((row) => duplicateKey(which.kind, row.name ?? "") === wanted)
      .map((row) => row[which.spec.idColumn]);
    // An owner is the same person under another spelling of their name as often as not, so
    // the email addresses, phone numbers and LINE ID in the new row are checked too, the way
    // the owner form checks a repeat enquiry.
    const byContact =
      which.kind === "owner"
        ? ownersSharingContact(rows as unknown as OwnerLead[], cleaned.changes)
            .map((lead) => lead.lead_id)
            .filter((id) => !byName.includes(id))
        : [];
    const matches = [...byName, ...byContact];
    if (matches.length > 0 && body.notADuplicate !== true) {
      const found = [
        byName.length ? `${name} is already in ${which.spec.file} as ${byName.join(", ")}.` : "",
        byContact.length
          ? `${byContact.join(", ")} in ${which.spec.file} ${byContact.length === 1 ? "has" : "have"} the same email, phone or LINE ID.`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      return refuse(
        isProperty
          ? `${found} Update that row, or send notADuplicate: true if this is a different property.`
          : `${found} Update that lead, or send notADuplicate: true if this is a different person.`,
        409,
        { matches },
      );
    }

    if (body.dryRun === true) {
      return NextResponse.json({
        dryRun: true,
        wouldAdd: cleaned.changes,
        inquiry: parsed.inquiry,
        matches,
      });
    }

    const id =
      which.kind === "renter"
        ? await addLead(cleaned.changes, gated.who)
        : which.kind === "owner"
          ? await addOwnerLead(cleaned.changes, gated.who)
          : await addProperty(cleaned.changes, gated.who);
    if (parsed.inquiry) {
      try {
        await writeManualInquiry(id, parsed.inquiry, gated.who);
      } catch (error) {
        const reason = error instanceof Error ? error.message : "the store did not answer";
        return refuse(
          `${which.spec.one} ${id} was added, but its structured enquiry was not saved: ${reason}. Do not add the lead again; send the enquiry as inquiryChanges on ${id}.`,
          409,
          { id },
        );
      }
    }
    return NextResponse.json({ id });
  } catch (error) {
    return storeFailure(error);
  }
}

export async function PATCH(request: Request) {
  const gated = gate(request);
  if (gated instanceof NextResponse) return gated;
  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;

  const which = kindOf(body.kind);
  if (!which) return refuse(KIND_REFUSAL, 400);
  const isProperty = which.kind === "property";
  if (typeof body.id !== "string" || !body.id.trim()) {
    return refuse(`id must be the ${which.spec.one}'s ID as text, such as ${which.spec.idPrefix}-0003.`, 400);
  }
  const id = body.id.trim();
  if (!idPattern(which.kind).test(id)) return refuse(`${id} is not ${indefinite(which.spec.one)} ID.`, 400);
  if (isProperty) {
    const refusal = propertyRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }

  const input =
    body.changes === undefined ? {} : (body.changes as Record<string, unknown> | null);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return refuse(`changes must be an object of the ${isProperty ? "property" : "lead"}'s columns.`, 400);
  }
  const unknown = unknownKeys(which.spec, input);
  if (unknown.length > 0) {
    return refuse(`${which.spec.one} has no writable column ${unknown.join(", ")}.`, 400);
  }
  const cleaned = cleanChanges(which.spec, input);
  if ("error" in cleaned) return refuse(cleaned.error, 400);

  const historyEntry = historyEntryOf(body);
  if (historyEntry instanceof NextResponse) return historyEntry;
  if (historyEntry && which.kind !== "owner") {
    return refuse("A renter lead has no history column; put it in next_action instead.", 400);
  }
  // Null is a tool sending the key with nothing in it, as for the other fields.
  const inquiryChanges = body.inquiryChanges ?? undefined;
  if (inquiryChanges !== undefined) {
    if (which.kind !== "renter") return refuse("inquiryChanges is only for a renter lead.", 400);
    const problem = inquiryChangesProblem(inquiryChanges);
    if (problem) return refuse(problem, 400);
  }

  try {
    const rows = await rowsOf(which.kind);
    const matching = rows.filter((row) => row[which.spec.idColumn] === id);
    if (matching.length === 0) return refuse(`${id} is not in ${which.spec.file}.`, 404);
    const shared = await sharedId(which.spec, id, matching.length);
    if (shared) return shared;
    const current = matching[0];

    const changed: Record<string, string> = {};
    const before: Record<string, string> = {};
    for (const [key, value] of Object.entries(cleaned.changes)) {
      if ((current[key] ?? "") !== value) {
        changed[key] = value;
        before[key] = current[key] ?? "";
      }
    }
    if (!isProperty) {
      const stageRule = leadRowProblem({ ...current, ...changed }, changed);
      if (stageRule) return refuse(stageRule, 400);
    }
    const inquiryPatch =
      inquiryChanges === undefined ? null : cleanInquiryChanges(inquiryChanges as Record<string, unknown>);
    const hasInquiry = inquiryPatch !== null && Object.keys(inquiryPatch).length > 0;
    if (Object.keys(changed).length === 0 && !historyEntry && !hasInquiry) {
      return refuse("Nothing would change, so nothing was saved.", 400);
    }

    if (body.dryRun === true) {
      return NextResponse.json({
        dryRun: true,
        id,
        before,
        after: changed,
        historyEntry: historyEntry || null,
        inquiryChanges: hasInquiry ? inquiryPatch : null,
      });
    }

    // The stage rule again inside the write attempt, against the row that attempt read, so
    // a save that lands after someone else's is held to the row as they left it.
    const check =
      !isProperty && Object.keys(changed).length > 0
        ? (rows: Record<string, string>[]) =>
            leadRowProblem({ ...rows.find((row) => row[which.spec.idColumn] === id), ...changed }, changed)
        : undefined;
    let wroteRow = false;
    if (Object.keys(changed).length > 0 || historyEntry) {
      wroteRow =
        which.kind === "renter"
          ? await updateLead(id, changed, gated.who, { check })
          : which.kind === "owner"
            ? await updateOwnerLead(id, changed, gated.who, historyEntry, { check })
            : await updateProperty(id, changed, gated.who);
    }
    const wroteInquiry = hasInquiry ? await updateInquiryFields(id, inquiryPatch, gated.who) : false;
    // Answered from what was written, not from what was asked: changes that only repeat what
    // the files already hold write nothing, and saying "ok" to them hid that.
    if (!wroteRow && !wroteInquiry) return refuse("Nothing would change, so nothing was saved.", 400);
    return NextResponse.json({
      id,
      changed: wroteRow ? Object.keys(changed) : [],
      history: wroteRow && Boolean(historyEntry),
      inquiry: wroteInquiry,
    });
  } catch (error) {
    return storeFailure(error);
  }
}
