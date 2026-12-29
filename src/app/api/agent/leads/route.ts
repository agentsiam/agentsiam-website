import { readS7Steps, type S7Step } from "@/lib/admin/s7-steps";
import { NextResponse } from "next/server";
import { agentOf, AGENT_ACCESS_CONFIGURED } from "@/lib/admin/agent-auth";
import { CsvError } from "@/lib/admin/csv";
import { cleanInquiryChanges, inquiryChangesProblem, parseManualInquiry } from "@/lib/admin/manual-inquiry";
import { contactsSharingHandle } from "@/lib/admin/contact-keys";
import {
  cleanChanges,
  leadRowProblem,
  OWNER_CONTACT_COLUMNS,
  recordSpec,
  writableFields,
  type RecordSpec,
} from "@/lib/admin/records";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import {
  addContact,
  addLead,
  DuplicateContactError,
  addOwnerLead,
  CONTACT_ID,
  readContacts,
  readContactsIfAny,
  updateContact,
  addProperty,
  addPartner,
  carryName,
  PARTNER_ID,
  readPartners,
  recordsOfSameName,
  updatePartner,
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
  readPeople,
  readProperties,
  readPriceBook,
  readPageJson,
  readPagePhotos,
  readPropertyEvidence,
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
import { appendHistory, type Contact, type OwnerLead, type PoolProperty } from "@/lib/admin/types";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { personOfProperty, removedColumnRefusal, type People } from "@/lib/admin/property-person";
import { siteHouseOfPoolRow } from "@/lib/admin/house-links";
import { listingState } from "@/lib/admin/listing-state";
import { introductionFee } from "@/lib/admin/owner-delivery";
import { pdfPath } from "@/lib/pdf/link";
import { priceGaps } from "@/lib/pdf/sheet";
import { SITE_URL } from "@/lib/site";
import { reachLine, reachOf } from "@/lib/admin/reach";
import { guestReachGap } from "@/lib/admin/readiness";
import { NO_EVIDENCE, propertyStatus, recordGaps, type PropertyStatus } from "@/lib/admin/property-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Guest leads, owner leads and the property pool for agents: the Sales Support Agent's way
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
 * GET    ?kind=renter|owner|property|contact|partner            every row
 * GET    ?kind=renter|owner|property|contact|partner&id=G-0010  one row, and its inquiry record when there is one
 * POST   { kind, changes, inquiry?, historyEntry?, notADuplicate?, dryRun? } add a row
 * PATCH  { kind, id, changes?, inquiryChanges?, historyEntry?, dryRun? }    change one
 *
 * `inquiry` (a new guest lead, the enquiry as one object or as that object in JSON text) and
 * `inquiryChanges` (an existing guest lead, an object of top-level fields) carry the
 * structured enquiry; both refuse contact handles and values of the wrong type.
 * `historyEntry` is a dated history line on an owner lead, a guest lead or a partner, the first one when adding.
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
 * Its photos go through /api/agent/photos.
 *
 * A property is refused until it can be recorded: a name, a type, an area, where it was found
 * and an owner lead or partner with a way to reach them, the CRM README's "Minimum data". The
 * refusal lists what is `missing`. A change that would take one of those away is refused too; a
 * row already short of one can still be changed. One property read by id, and every add or
 * change, dry run included, answers `propertyStatus`: the four outputs, each with what is
 * missing, and `text`, the status as it is posted. `pdfUrl` beside it is the
 * permanent link of the PDF with the price, there when the price may show, and
 * `pdfUrlWithoutPrice` the one without; neither is there while a fact the PDF needs is missing.
 *
 * A property holds no contact details of its own (Paul, 23/12/2026). One property read by id
 * answers `person`, read only: the owner lead's Contact, the owner lead, the row's own
 * Contact, the partner's Contact or the partner, in that order, with `case` saying which, or
 * null with nobody linked. A write that names `contact_channel`, `contact_handle`, `line_id`,
 * `first_contact_date` or `last_contact_date` is refused by name, saying where the detail
 * belongs. An owner lead and a partner read by id also answer `s7Steps`, the renter
 * introductions through their houses.
 *
 * A contact (CRM migration phase 3a) is a row in contacts.csv, `CT-####`, answered in the same
 * shape. Adding one, or a change that adds an email, phone, LINE ID or LINE account, is refused
 * with 409 and `matches` when an active contact already holds it, until the request says
 * `notADuplicate: true`. Once an owner lead has a contact (`contact_id`), its email, line_id,
 * line_user_id and contact_info are the contact's: a PATCH on the lead that changes them is
 * written to the contact, contact_info as its contact_notes, and the answer names it as
 * `contact` with `contactChanged`. The lead's own cells stay as they were.
 */

type Kind = "renter" | "owner" | "property" | "contact" | "partner";

function refuse(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** "an owner lead", "a guest lead". */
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

const KIND_REFUSAL = "kind must be renter, owner, property, contact or partner.";

function kindOf(value: unknown): { kind: Kind; spec: RecordSpec } | null {
  if (value !== "renter" && value !== "owner" && value !== "property" && value !== "contact" && value !== "partner") {
    return null;
  }
  const spec = recordSpec(value);
  return spec ? { kind: value, spec } : null;
}

function idPattern(kind: Kind): RegExp {
  return kind === "renter"
    ? LEAD_ID
    : kind === "owner"
      ? OWNER_ID
      : kind === "contact"
        ? CONTACT_ID
        : kind === "partner"
          ? PARTNER_ID
          : PROPERTY_ID;
}

/**
 * Columns phase 1 of the CRM migration added to the files, blank, before anything fills them.
 * Left out of every answer until the phase that fills them, so a blank column is never read as
 * "unassigned". contact_id and owner_contact_id are answered from phase 3a, and a pool row's
 * partner_id from the day the admin could set it: a column a person can fill is one an agent
 * may read.
 */
const NOT_YET_LIVE: Record<Kind, readonly string[]> = {
  renter: [],
  owner: ["opportunity_id", "converted_on", "assigned_to"],
  property: [],
  contact: [],
  partner: [],
};

function withoutNotYetLive(kind: Kind, row: Record<string, string>): Record<string, string> {
  const hidden = NOT_YET_LIVE[kind];
  if (hidden.length === 0) return row;
  return Object.fromEntries(Object.entries(row).filter(([key]) => !hidden.includes(key)));
}

/** Where a property stands on its four outputs. Never costs the answer it comes with: a file that
 * cannot be read is said beside it. */
async function statusOf(
  row: Record<string, string>,
  people?: People,
): Promise<{ propertyStatus?: PropertyStatus; pdfUrl?: string; pdfUrlWithoutPrice?: string; propertyStatusProblem?: string }> {
  try {
    const property = row as unknown as PoolProperty;
    const id = property.property_id ?? "";
    const listed = Boolean(id && siteHouseOfPoolRow(id));
    const [everyone, evidence, priceBook] = await Promise.all([
      people ?? readPeople(),
      id ? readPropertyEvidence(id) : NO_EVIDENCE,
      listed ? readPriceBook() : readPriceBook().catch(() => null),
    ]);
    const ratePct = priceBook ? (introductionFee(priceBook)?.ratePct ?? null) : null;
    const page = listed ? listingState(property, ratePct, await readPagePhotos(id).catch(() => null), await readPageJson(id)) : null;
    const status = propertyStatus(property, everyone, evidence, listed, page);
    // A closed house gives no PDF link, because the links do not open.
    const ready = id && !isClosedHouse(property) && status.lines.every((line) => line.output !== "pdf" || line.missing.length === 0);
    const priced = ready && priceGaps(property, ratePct, listed).length === 0 ? pdfPath(property, { priced: true }) : null;
    const unpriced = ready ? pdfPath(property, { priced: false }) : null;
    return {
      propertyStatus: status,
      ...(priced ? { pdfUrl: `${SITE_URL}${priced}` } : {}),
      ...(unpriced ? { pdfUrlWithoutPrice: `${SITE_URL}${unpriced}` } : {}),
    };
  } catch (error) {
    return { propertyStatusProblem: error instanceof Error ? error.message : "Its status could not be worked out." };
  }
}

async function rowsOf(kind: Kind): Promise<Record<string, string>[]> {
  const rows =
    kind === "renter"
      ? await readLeads()
      : kind === "owner"
        ? await readOwnerLeads()
        : kind === "contact"
          ? await readContacts()
          : kind === "partner"
            ? await readPartners()
            : await readProperties();
  return (rows as unknown as Record<string, string>[]).map((row) => withoutNotYetLive(kind, row));
}

/** How to reach each person, in the words the admin shows (lib/admin/reach.ts), beside the rows
 * and never a column of them. Contacts that cannot be read cost a linked person's details only. */
async function reachById(kind: Kind, rows: Record<string, string>[], idColumn: string): Promise<Record<string, string>> {
  if (kind === "property" || kind === "contact") return {};
  const contacts = kind === "renter" ? [] : await readContactsIfAny().catch(() => []);
  return Object.fromEntries(
    rows.map((row) => {
      const contact = contacts.find(({ contact_id }) => contact_id && contact_id === (row.contact_id ?? "").trim()) ?? null;
      return [row[idColumn], reachLine(reachOf(row, { contact }))];
    }),
  );
}

/** Whether a body field carries anything. A tool that always sends the key, as null or an
 * empty string, has not asked for it. */
function carries(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  return typeof value !== "string" || value.trim() !== "";
}

/** Why a property request carries something only a lead takes, or null. */
function propertyRefusal(body: Record<string, unknown>): string | null {
  if (carries(body.inquiry)) return "A property has no structured enquiry; inquiry is only for a guest lead.";
  if (carries(body.inquiryChanges)) return "inquiryChanges is only for a guest lead.";
  if (carries(body.historyEntry)) return "A property has no history column; put it in notes instead.";
  return null;
}

/** Why a partner request carries something only a lead takes, or null. An agent or agency who
 * supplies a house is a partner record, never an owner lead (CRM README, "Working a lead"). */
function partnerRefusal(body: Record<string, unknown>): string | null {
  if (carries(body.inquiry)) return "A partner has no structured enquiry; inquiry is only for a guest lead.";
  if (carries(body.inquiryChanges)) return "inquiryChanges is only for a guest lead.";
  return null;
}

/** Why a contact request carries something only a lead takes, or null. */
function contactRefusal(body: Record<string, unknown>): string | null {
  if (carries(body.inquiry)) return "A contact has no structured enquiry; inquiry is only for a guest lead.";
  if (carries(body.inquiryChanges)) return "inquiryChanges is only for a guest lead.";
  if (carries(body.historyEntry)) return "A contact has no history column; put it on their owner lead instead.";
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
  if (error instanceof DuplicateContactError) return refuse(error.message, 409, { matches: error.matches });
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
    if (!id) {
      const reach = await reachById(which.kind, rows, which.spec.idColumn);
      return NextResponse.json({ kind: which.kind, leads: rows, ...(Object.keys(reach).length ? { reach } : {}) });
    }
    if (!idPattern(which.kind).test(id)) return refuse(`${id} is not ${indefinite(which.spec.one)} ID.`, 400);
    const matching = rows.filter((row) => row[which.spec.idColumn] === id);
    if (matching.length === 0) return refuse(`${id} is not in ${which.spec.file}.`, 404);
    const shared = await sharedId(which.spec, id, matching.length);
    if (shared) return shared;
    const lead = matching[0];
    const reachText = (await reachById(which.kind, [lead], which.spec.idColumn))[id];
    const reach = reachText ? { reach: reachText } : {};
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
    // An owner lead also carries where each renter introduction with them stands, so the next
    // message to them can be aimed at the step it has to close (Paul, 07/12/2026). A failed
    // read leaves it out and says so rather than losing the lead.
    let s7: { s7Steps?: S7Step[]; s7Problem?: string } = {};
    if (which.kind === "owner" || which.kind === "partner") {
      try {
        s7 = { s7Steps: await readS7Steps(id) };
      } catch (error) {
        s7 = { s7Problem: error instanceof Error ? error.message : "The renter introductions could not be read." };
      }
    }
    // A property's contact details are its person's, read live and never written through it.
    let person: Record<string, unknown> = {};
    if (which.kind === "property") {
      try {
        const people = await readPeople();
        person = {
          person: personOfProperty(lead as unknown as PoolProperty, people),
          ...(await statusOf(lead, people)),
        };
      } catch (error) {
        person = { person: null, personProblem: error instanceof Error ? error.message : "The people linked to it could not be read." };
      }
    }
    return NextResponse.json(
      inquiryProblem
        ? { kind: which.kind, lead, ...reach, inquiry, inquiryProblem, ...s7, ...person }
        : { kind: which.kind, lead, ...reach, inquiry, ...s7, ...person },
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
  const isLead = which.kind === "owner" || which.kind === "renter";
  if (typeof body.changes !== "object" || body.changes === null || Array.isArray(body.changes)) {
    return refuse(`changes must be an object of the ${isLead ? "lead" : which.spec.one}'s columns.`, 400);
  }
  if (isProperty) {
    const refusal = propertyRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  if (which.kind === "contact") {
    const refusal = contactRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  if (which.kind === "partner") {
    const refusal = partnerRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  const input = body.changes as Record<string, unknown>;
  if (isProperty) {
    const removed = removedColumnRefusal(Object.keys(input));
    if (removed) return refuse(removed, 400);
  }
  const unknown = unknownKeys(which.spec, input);
  if (unknown.length > 0) {
    return refuse(`${which.spec.one} has no writable column ${unknown.join(", ")}.`, 400);
  }
  const cleaned = cleanChanges(which.spec, input, { adding: true });
  if ("error" in cleaned) return refuse(cleaned.error, 400);
  const name = cleaned.changes.name ?? "";
  if (!name) return refuse(isLead ? "A new lead needs a name." : `A new ${which.spec.one} needs a name.`, 400);
  // A new lead starts at `new` unless the agent says otherwise, as one added in the admin
  // does, so no row reaches the work queue without a stage.
  if (isLead && !cleaned.changes.stage) cleaned.changes.stage = "new";
  const stageRule = isLead ? leadRowProblem(cleaned.changes, cleaned.changes) : null;
  if (stageRule) return refuse(stageRule, 400);

  // A lead added with a history line starts its history with it. It used to be dropped
  // without a word, and the add answered as if it had been kept.
  const historyEntry = historyEntryOf(body);
  if (historyEntry instanceof NextResponse) return historyEntry;
  if (historyEntry && (isLead || which.kind === "partner")) {
    cleaned.changes.history = appendHistory(cleaned.changes.history ?? "", historyLine(historyEntry, gated.who));
  }

  if (carries(body.inquiry) && which.kind !== "renter") {
    return refuse("A structured enquiry is only taken for a guest lead.", 400);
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
    // A contact is checked on its handles against the active contacts, and a new owner lead
    // against the contacts as well as the other leads (CRM migration phase 3a).
    const byContact =
      which.kind === "owner"
        ? [
            ...ownersSharingContact(rows as unknown as OwnerLead[], cleaned.changes).map((lead) => lead.lead_id),
            ...contactsSharingHandle(await readContactsIfAny(), {
              email: cleaned.changes.email ?? "",
              phone: cleaned.changes.contact_info ?? "",
              line_id: cleaned.changes.line_id ?? "",
              line_user_id: cleaned.changes.line_user_id ?? "",
            }).map((match) => match.contact_id),
          ].filter((id) => !byName.includes(id))
        : which.kind === "contact"
          ? contactsSharingHandle(rows as unknown as Contact[], {
              email: cleaned.changes.email ?? "",
              phone: cleaned.changes.phone ?? "",
              line_id: cleaned.changes.line_id ?? "",
              line_user_id: cleaned.changes.line_user_id ?? "",
            })
              .map((match) => match.contact_id)
              .filter((id) => !byName.includes(id))
          : [];
    const matches = [...byName, ...byContact];
    if (matches.length > 0 && body.notADuplicate !== true) {
      const found = [
        byName.length ? `${name} is already in ${which.spec.file} as ${byName.join(", ")}.` : "",
        // A new owner lead can match other leads and contacts both; each is named with its file.
        ...[
          byContact.filter((id) => !CONTACT_ID.test(id)),
          byContact.filter((id) => CONTACT_ID.test(id)),
        ].map((ids, index) =>
          ids.length
            ? `${ids.join(", ")} in ${index === 0 ? which.spec.file : recordSpec("contact")!.file} ${ids.length === 1 ? "has" : "have"} the same email, phone or LINE ID.`
            : "",
        ),
      ]
        .filter(Boolean)
        .join(" ");
      return refuse(
        isProperty
          ? `${found} Update that row, or send notADuplicate: true if this is a different property.`
          : `${found} Update that ${isLead && !matches.some((id) => CONTACT_ID.test(id)) ? "lead" : isLead ? "record" : which.kind === "partner" ? "partner" : "contact"}, or send notADuplicate: true if this is a different ${which.kind === "partner" ? "agent or agency" : "person"}.`,
        409,
        { matches },
      );
    }

    const people = isProperty ? await readPeople() : undefined;
    if (people) {
      const missing = recordGaps(cleaned.changes as unknown as PoolProperty, people);
      if (missing.length > 0) {
        return refuse(`Property not added. Still missing: ${missing.join("; ")}.`, 400, { missing });
      }
    }

    // A guest who wrote by email was added without the address, and nobody could answer from
    // the lead's page (Paul, 29/12/2026). Asked for here, while the message is still open.
    if (which.kind === "renter" && /\bemail\b/i.test(cleaned.changes.main_channel || cleaned.changes.contact_channel || "")) {
      const reach = guestReachGap(cleaned.changes);
      if (reach) return refuse(`Guest lead not added. Still missing: ${reach}, in email.`, 400, { missing: [reach] });
    }

    if (body.dryRun === true) {
      return NextResponse.json({
        dryRun: true,
        wouldAdd: cleaned.changes,
        inquiry: parsed.inquiry,
        matches,
        ...(people ? await statusOf(cleaned.changes, people) : {}),
      });
    }

    const id =
      which.kind === "contact"
        ? await addContact(cleaned.changes, gated.who, { notADuplicate: body.notADuplicate === true })
        : which.kind === "renter"
        ? await addLead(cleaned.changes, gated.who)
        : which.kind === "owner"
          ? await addOwnerLead(cleaned.changes, gated.who)
          : which.kind === "partner"
            ? await addPartner(cleaned.changes, gated.who)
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
    return NextResponse.json({ id, ...(people ? await statusOf({ ...cleaned.changes, property_id: id }, people) : {}) });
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
  const isLead = which.kind === "owner" || which.kind === "renter";
  if (typeof body.id !== "string" || !body.id.trim()) {
    return refuse(`id must be the ${which.spec.one}'s ID as text, such as ${which.spec.idPrefix}-0003.`, 400);
  }
  const id = body.id.trim();
  if (!idPattern(which.kind).test(id)) return refuse(`${id} is not ${indefinite(which.spec.one)} ID.`, 400);
  if (isProperty) {
    const refusal = propertyRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  if (which.kind === "contact") {
    const refusal = contactRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }
  if (which.kind === "partner") {
    const refusal = partnerRefusal(body);
    if (refusal) return refuse(refusal, 400);
  }

  const input =
    body.changes === undefined ? {} : (body.changes as Record<string, unknown> | null);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return refuse(`changes must be an object of the ${isLead ? "lead" : which.spec.one}'s columns.`, 400);
  }
  if (isProperty) {
    const removed = removedColumnRefusal(Object.keys(input));
    if (removed) return refuse(removed, 400);
  }
  const unknown = unknownKeys(which.spec, input);
  if (unknown.length > 0) {
    return refuse(`${which.spec.one} has no writable column ${unknown.join(", ")}.`, 400);
  }
  const cleaned = cleanChanges(which.spec, input);
  if ("error" in cleaned) return refuse(cleaned.error, 400);

  const historyEntry = historyEntryOf(body);
  if (historyEntry instanceof NextResponse) return historyEntry;
  if (historyEntry && which.kind !== "owner" && which.kind !== "renter" && which.kind !== "partner") {
    return refuse(`A ${which.spec.one} has no history column; put it in notes instead.`, 400);
  }
  // Null is a tool sending the key with nothing in it, as for the other fields.
  const inquiryChanges = body.inquiryChanges ?? undefined;
  if (inquiryChanges !== undefined) {
    if (which.kind !== "renter") return refuse("inquiryChanges is only for a guest lead.", 400);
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
    // Closing and reopening a house is a person's choice, made on its page in the admin.
    if (
      isProperty &&
      "status" in cleaned.changes &&
      (isClosedHouse(current) || isClosedHouse({ status: cleaned.changes.status }))
    ) {
      return refuse(
        `Only a person closes or reopens a house, on its page in the admin, so the status of ${id} was not changed. Put what you learned in notes.`,
        400,
      );
    }

    // An owner lead or partner with a Contact: its contact columns are the Contact's, so a change to them
    // is written there, compared with what the Contact holds (CRM migration phase 3a).
    const contactId = which.kind === "owner" || which.kind === "partner" ? (current.contact_id ?? "").trim() : "";
    const toContact: Record<string, string> = {};
    if (contactId) {
      for (const [key, value] of Object.entries(cleaned.changes)) {
        if (key in OWNER_CONTACT_COLUMNS) {
          toContact[OWNER_CONTACT_COLUMNS[key]] = value;
          delete cleaned.changes[key];
        }
      }
    }
    const contactChanged: Record<string, string> = {};
    const contactBefore: Record<string, string> = {};
    if (Object.keys(toContact).length > 0) {
      const contact = (await readContacts()).find((row) => row.contact_id === contactId) as
        | Record<string, string>
        | undefined;
      if (!contact) return refuse(`${id} points at contact ${contactId}, which contacts.csv does not hold.`, 409);
      const checked = cleanChanges(recordSpec("contact")!, toContact);
      if ("error" in checked) return refuse(checked.error, 400);
      for (const [key, value] of Object.entries(checked.changes)) {
        if ((contact[key] ?? "") !== value) {
          contactChanged[key] = value;
          contactBefore[key] = contact[key] ?? "";
        }
      }
    }
    const touchesContact = Object.keys(contactChanged).length > 0;

    const changed: Record<string, string> = {};
    const before: Record<string, string> = {};
    for (const [key, value] of Object.entries(cleaned.changes)) {
      if ((current[key] ?? "") !== value) {
        changed[key] = value;
        before[key] = current[key] ?? "";
      }
    }
    if (isLead) {
      const stageRule = leadRowProblem({ ...current, ...changed }, changed);
      if (stageRule) return refuse(stageRule, 400);
    }
    const inquiryPatch =
      inquiryChanges === undefined ? null : cleanInquiryChanges(inquiryChanges as Record<string, unknown>);
    const hasInquiry = inquiryPatch !== null && Object.keys(inquiryPatch).length > 0;
    if (Object.keys(changed).length === 0 && !historyEntry && !hasInquiry && !touchesContact) {
      return refuse("Nothing would change, so nothing was saved.", 400);
    }
    const people = isProperty ? await readPeople() : undefined;
    const after = { ...current, ...changed };
    if (people) {
      const had = recordGaps(current as unknown as PoolProperty, people);
      const lost = recordGaps(after as unknown as PoolProperty, people).filter((gap) => !had.includes(gap));
      if (lost.length > 0) {
        return refuse(`${id} not changed: it would be left without ${lost.join("; ")}.`, 400, { missing: lost });
      }
    }

    if (body.dryRun === true) {
      return NextResponse.json({
        dryRun: true,
        id,
        before,
        after: changed,
        historyEntry: historyEntry || null,
        inquiryChanges: hasInquiry ? inquiryPatch : null,
        ...(touchesContact ? { contact: contactId, contactBefore, contactAfter: contactChanged } : {}),
        ...(people ? await statusOf(after, people) : {}),
      });
    }

    // The stage rule again inside the write attempt, against the row that attempt read, so
    // a save that lands after someone else's is held to the row as they left it.
    const check =
      isLead && Object.keys(changed).length > 0
        ? (rows: Record<string, string>[]) =>
            leadRowProblem({ ...rows.find((row) => row[which.spec.idColumn] === id), ...changed }, changed)
        : undefined;
    // The Contact first: refused for a handle another contact holds, it leaves the lead as it was.
    const wroteContact = touchesContact
      ? await updateContact(contactId, contactChanged, gated.who, { notADuplicate: body.notADuplicate === true })
      : false;
    const renames = "name" in changed || "nickname" in changed;
    const samePerson = renames ? await recordsOfSameName(which.kind, id) : [];
    let wroteRow = false;
    if (Object.keys(changed).length > 0 || historyEntry) {
      wroteRow =
        which.kind === "contact"
          ? await updateContact(id, changed, gated.who, { notADuplicate: body.notADuplicate === true })
          : which.kind === "renter"
          ? await updateLead(id, changed, gated.who, { check }, historyEntry)
          : which.kind === "owner"
            ? await updateOwnerLead(id, changed, gated.who, historyEntry, { check })
            : which.kind === "partner"
              ? await updatePartner(
                  id,
                  historyEntry
                    ? { ...changed, history: appendHistory(current.history ?? "", historyLine(historyEntry, gated.who)) }
                    : changed,
                  gated.who,
                )
              : await updateProperty(id, changed, gated.who);
    }
    const nameNotCarriedTo = wroteRow ? await carryName(samePerson, changed, gated.who) : [];
    const wroteInquiry = hasInquiry ? await updateInquiryFields(id, inquiryPatch, gated.who) : false;
    // Answered from what was written, not from what was asked: changes that only repeat what
    // the files already hold write nothing, and saying "ok" to them hid that.
    if (!wroteRow && !wroteInquiry && !wroteContact) return refuse("Nothing would change, so nothing was saved.", 400);
    return NextResponse.json({
      id,
      changed: wroteRow ? Object.keys(changed) : [],
      history: wroteRow && Boolean(historyEntry),
      inquiry: wroteInquiry,
      ...(nameNotCarriedTo.length > 0 ? { nameNotCarriedTo } : {}),
      ...(touchesContact ? { contact: contactId, contactChanged: wroteContact ? Object.keys(contactChanged) : [] } : {}),
      ...(people ? await statusOf(after, people) : {}),
    });
  } catch (error) {
    return storeFailure(error);
  }
}
