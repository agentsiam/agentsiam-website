import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { CsvError } from "@/lib/admin/csv";
import { cleanChanges, leadRowProblem, OWNER_CONTACT_COLUMNS, recordSpec, touchesStageRule } from "@/lib/admin/records";
import { decide, readChat } from "@/lib/admin/enquiries";
import { parseManualInquiry } from "@/lib/admin/manual-inquiry";
import { readRegistrationContext, registrationProblem } from "@/lib/admin/registrations";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import { NOTHING_CHANGED } from "@/lib/admin/saved";
import { appendHistory, type Registration } from "@/lib/admin/types";
import {
  addClient,
  addContact,
  carryName,
  DuplicateContactError,
  readOwnerLead,
  updateContact,
  addLead,
  addOwnerLead,
  addPartner,
  addProperty,
  addRegistration,
  historyLine,
  readPartner,
  readPartners,
  recordsOfSameName,
  RefusedError,
  StaleError,
  updateClient,
  updateLead,
  updateOwnerLead,
  updatePartner,
  updateProperty,
  updateRegistration,
  writeManualInquiry,
  StoreError,
  type RowSaveOptions,
} from "@/lib/admin/store";

// Node runtime, like the other POST routes on this site.
export const runtime = "nodejs";

/**
 * Saving one row of one CRM table: a guest lead, an owner lead, a pool property.
 *
 * One route for the three because the rules are the same three rules, and three routes
 * would be three places for them to drift. What may be written comes from the record's
 * field spec in src/lib/admin/records.ts, which is the same file the form renders from, so
 * a column the form does not offer is a column this will not write however the request is
 * shaped.
 *
 * With an `id` it changes that row and refuses if it is not there. Without one it adds a
 * row and answers with the id it was given. The store's own retry handles two people saving
 * at once; nothing here needs to know about that.
 *
 * A new guest lead may carry `inquiry`, the structured enquiry as JSON text or as the object
 * itself, for a lead that arrived by email or phone rather than through the request form. It
 * is checked before anything is written, so a refused enquiry leaves no row behind, and
 * written to `inquiries/<id>.json` once the row has its id.
 *
 * A change may carry `expect`, the values the page opened with for each field it changes, and
 * `body` among them for a client whose prose was edited. The store compares them with the
 * file inside the write attempt, and any that moved refuses the save with 409 and `changed`,
 * the fields by column. Without it a save writes as it always did.
 *
 * Rules that read other rows, the stage rule and one partner per property, are checked inside
 * the store's write attempt too, against the rows that attempt read. Checked here, before the
 * store's retry, they passed against a file the retry then no longer wrote to.
 */

function indefinite(word: string): string {
  return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`;
}

/** Whether a body field was sent with something in it. A key sent as null, or as an empty
 * string, has not asked for anything. */
function carries(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  return typeof value !== "string" || value.trim() !== "";
}

/** A registration whose status is blank is checked as pending. A registration starts pending,
 * so a blank one is a pending one that nobody filled in, and it holds its property like one.
 * Stray spaces from a hand edit do not change which status it is either. */
function asPending(row: Registration): Registration {
  return { ...row, status: (row.status ?? "").trim() || "pending" };
}

const BLANK_REGISTRATION: Registration = {
  registration_id: "",
  partner_id: "",
  registered_date: "",
  owner_name: "",
  property_address: "",
  property_id: "",
  owner_lead_id: "",
  status: "pending",
  precheck_notes: "",
  client_id: "",
  signed_date: "",
  notes: "",
};

export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const read = await readJsonObject(request, SAVE_BODY_LIMIT);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: read.status });
  const body = read.value;

  const spec = typeof body.kind === "string" ? recordSpec(body.kind) : null;
  if (!spec) {
    return NextResponse.json({ error: "That is not a record this admin edits." }, { status: 400 });
  }

  if (typeof body.changes !== "object" || body.changes === null || Array.isArray(body.changes)) {
    return NextResponse.json({ error: "No changes were sent." }, { status: 400 });
  }

  // Left out, the save adds a record. Anything sent must be the id as text: a number here
  // used to read as no id at all and added a new row where a change was meant.
  if (body.id !== undefined && body.id !== null && typeof body.id !== "string") {
    return NextResponse.json(
      { error: `id must be text, such as ${spec.idPrefix}-0003, or left out to add ${indefinite(spec.one)}.` },
      { status: 400 },
    );
  }
  const id = typeof body.id === "string" ? body.id.trim() : "";
  const cleaned = cleanChanges(spec, body.changes as Record<string, unknown>, { adding: !id });
  if ("error" in cleaned) {
    return NextResponse.json({ error: cleaned.error }, { status: 400 });
  }
  for (const key of ["historyEntry", "body"] as const) {
    if (body[key] !== undefined && body[key] !== null && typeof body[key] !== "string") {
      return NextResponse.json({ error: `${key} must be text.` }, { status: 400 });
    }
  }
  const historyEntry = typeof body.historyEntry === "string" ? body.historyEntry : "";
  // Only a lead's history takes a dated line. Anywhere else it was accepted and written
  // nowhere, and the save answered as if it had kept it.
  if (historyEntry.trim() && spec.kind !== "owner" && spec.kind !== "renter") {
    return NextResponse.json(
      {
        error: `A history line is only added to an owner or guest lead, so nothing was saved. Put it in this ${spec.one}'s own fields instead.`,
      },
      { status: 400 },
    );
  }
  // Null rather than "" when it was not sent: a client saved from a form that did not show
  // the prose must keep the prose, while one that sent an empty box meant to empty it.
  const prose = typeof body.body === "string" ? body.body : null;

  if (carries(body.inquiry) && (id || spec.kind !== "renter")) {
    return NextResponse.json(
      { error: "A structured enquiry is only taken when adding a guest lead." },
      { status: 400 },
    );
  }
  const parsedInquiry = parseManualInquiry(body.inquiry);
  if ("error" in parsedInquiry) {
    return NextResponse.json({ error: parsedInquiry.error }, { status: 400 });
  }

  if (id && !new RegExp(`^${spec.idPrefix}-\\d{4,}$`).test(id)) {
    return NextResponse.json({ error: `${id} is not ${indefinite(spec.one)} ID.` }, { status: 400 });
  }

  let expect: Record<string, string> | undefined;
  if (body.expect !== undefined && body.expect !== null) {
    const sent = body.expect;
    if (
      typeof sent !== "object" ||
      Array.isArray(sent) ||
      !Object.values(sent as Record<string, unknown>).every((value) => typeof value === "string")
    ) {
      return NextResponse.json(
        { error: "expect must be an object of the values the form opened with, each as text." },
        { status: 400 },
      );
    }
    expect = sent as Record<string, string>;
  }

  // A save that changes nothing answered 200 having written nothing: the form posts only
  // the fields it changed, and updateCsv declines a write that would produce the same bytes,
  // so "saved" and "nothing happened" looked identical from the screen. That is the one
  // pair of outcomes not to be unable to tell apart while the GitHub write path is still
  // unverified: a save that writes nothing leaves no commit, and no commit is also what a
  // token without Contents write leaves. The prose and a history line are changes in their
  // own right, so a client or owner save carrying one is not empty. Changes that only repeat
  // what the file holds are answered the same way below, once the store has compared them.
  if (id && Object.keys(cleaned.changes).length === 0 && prose === null && historyEntry.trim() === "") {
    return NextResponse.json(
      { error: NOTHING_CHANGED },
      { status: 400 },
    );
  }

  // A registration starts pending, and one saved with its status blank is written as pending,
  // so the file never holds a registration that the rules read one way and the board another.
  if (spec.kind === "registration" && (!id || "status" in cleaned.changes) && !(cleaned.changes.status ?? "").trim()) {
    cleaned.changes.status = "pending";
  }

  // An owner lead added with a history line starts its history with it, dated like any other.
  // It used to be dropped without a word while the save answered as if it had kept it.
  // Once an owner lead or a partner has a Contact, its contact details are the Contact's, edited on the
  // contact's page (CRM migration phase 3a). The lead's own cells stay as they were.
  if (id && (spec.kind === "owner" || spec.kind === "partner")) {
    const moved = Object.keys(cleaned.changes).filter((key) => key in OWNER_CONTACT_COLUMNS);
    if (moved.length > 0) {
      const held = await (spec.kind === "owner" ? readOwnerLead(id) : readPartner(id)).catch(() => null);
      const contactId = (held?.contact_id ?? "").trim();
      if (contactId) {
        return NextResponse.json(
          { error: `${id}'s contact details are on contact ${contactId} now. Edit them there; nothing was saved.` },
          { status: 400 },
        );
      }
    }
  }

  if (!id && (spec.kind === "owner" || spec.kind === "renter") && historyEntry.trim()) {
    cleaned.changes.history = appendHistory(cleaned.changes.history ?? "", historyLine(historyEntry, session.who));
  }

  try {
    // The rules that read other rows run inside the store's write attempt, given the rows that
    // attempt read, so a retry after someone else's write is checked against what they wrote.
    let check: ((rows: Record<string, string>[]) => string | null) | undefined;

    // A registration is held to the programme's rules: the partner exists and has signed
    // before one is accepted, one partner per property, and a property, owner lead or client
    // it names exists. The partners, and the lists the save's own references need, are read
    // once; it is the registrations, which two partners can be adding to at once, that each
    // attempt reads.
    if (spec.kind === "registration") {
      const partners = await readPartners();
      const context = await readRegistrationContext(cleaned.changes as unknown as Registration);
      const isRegistration = new RegExp(`^${spec.idPrefix}-\\d{4,}$`);
      check = (rows) => {
        const all = (rows as unknown as Registration[])
          .filter((row) => isRegistration.test(row.registration_id ?? ""))
          .map(asPending);
        const current = id ? all.find((row) => row.registration_id === id) : undefined;
        const merged = asPending({ ...(current ?? BLANK_REGISTRATION), ...cleaned.changes } as Registration);
        return registrationProblem(
          merged,
          current,
          all.filter((row) => row.registration_id !== id),
          partners,
          context,
        );
      };
    }

    // A lead is held to the stage table once a save touches the stage, the lost reason or the
    // next action date: lost says why, nurture says when.
    if ((spec.kind === "owner" || spec.kind === "renter") && touchesStageRule(cleaned.changes)) {
      check = (rows) => {
        const current = id ? rows.find((row) => row.lead_id === id) : undefined;
        return leadRowProblem({ ...current, ...cleaned.changes }, cleaned.changes);
      };
      // A new lead has no other row to be read against, so it is held to the rule now.
      if (!id) {
        const refused = check([]);
        if (refused) return NextResponse.json({ error: refused }, { status: 400 });
      }
    }

    if (id) {
      const options: RowSaveOptions = { expect, check };
      const renames = "name" in cleaned.changes || "nickname" in cleaned.changes;
      const samePerson = renames ? await recordsOfSameName(spec.kind, id) : [];
      const wrote =
        spec.kind === "contact"
          ? await updateContact(id, cleaned.changes, session.who, { ...options, notADuplicate: body.notADuplicate === true })
          : spec.kind === "partner"
          ? await updatePartner(id, cleaned.changes, session.who, options)
          : spec.kind === "registration"
            ? await updateRegistration(id, cleaned.changes, session.who, options)
            : spec.kind === "renter"
              ? await updateLead(id, cleaned.changes, session.who, options, historyEntry)
              : spec.kind === "owner"
                ? await updateOwnerLead(id, cleaned.changes, session.who, historyEntry, options)
                : spec.kind === "property"
                  ? await updateProperty(id, cleaned.changes, session.who, options)
                  : await updateClient(id, cleaned.changes, prose, session.who, { expect });
      if (!wrote) {
        return NextResponse.json(
          { error: NOTHING_CHANGED },
          { status: 400 },
        );
      }
      const failed = await carryName(samePerson, cleaned.changes, session.who);
      if (failed.length > 0) {
        return NextResponse.json(
          { id, error: `The name was saved on ${id} but not on ${failed.join(", ")}, the same person. Change it there too.` },
          { status: 409 },
        );
      }
      return NextResponse.json({ id });
    }

    const added =
      spec.kind === "contact"
        ? await addContact(cleaned.changes, session.who, { notADuplicate: body.notADuplicate === true })
        : spec.kind === "renter"
        ? await addLead(cleaned.changes, session.who)
        : spec.kind === "owner"
          ? await addOwnerLead(cleaned.changes, session.who)
          : spec.kind === "client"
            ? await addClient(cleaned.changes, session.who)
            : spec.kind === "partner"
              ? await addPartner(cleaned.changes, session.who)
              : spec.kind === "registration"
                ? await addRegistration(cleaned.changes, session.who, check)
                : await addProperty(cleaned.changes, session.who);

    // The conversation this lead was made from belongs to it from now on. The row is saved
    // either way: a join that failed leaves the entry on the list, to be joined from there.
    if (carries(body.enquiry) && ["renter", "owner", "partner"].includes(spec.kind)) {
      try {
        const chat = await readChat(body.enquiry);
        if (chat) await decide(chat, "lead", session.who, added);
      } catch (error) {
        console.error(`[admin/rows] ${added} was added but its conversation was not joined`, error);
      }
    }

    if (parsedInquiry.inquiry) {
      try {
        await writeManualInquiry(added, parsedInquiry.inquiry, session.who);
      } catch (error) {
        // The row is already in the file, so saying "nothing was saved" would invite a second
        // row. Name the id that was added and what is missing from it.
        const reason = error instanceof Error ? error.message : "the store did not answer";
        return NextResponse.json(
          {
            id: added,
            error: `Guest lead ${added} was added, but its structured enquiry was not saved: ${reason}. Do not add the lead again.`,
          },
          { status: 409 },
        );
      }
    }
    return NextResponse.json({ id: added });
  } catch (error) {
    // A StaleError is someone else's save landing first: 409 with the fields, so the page can
    // say which. A RefusedError is a rule, a CsvError the request or the file: an id that is
    // not there, a column that file does not have, a row a save would lose. Both are 400. Any
    // other StoreError is the store's: unreachable, or still conflicting after three attempts.
    // The form keeps the person's edits on screen, and a reload would lose them, so the answer
    // says to copy them first; the agent API gives the store's words alone.
    if (error instanceof StaleError) {
      return NextResponse.json(
        {
          error: `${error.message} Your edits are still on the page: copy what you want to keep, then reload to see the new values.`,
          changed: error.changed,
        },
        { status: 409 },
      );
    }
    // Two people can share a phone. The form offers to save again saying so.
    if (error instanceof DuplicateContactError) {
      return NextResponse.json({ error: error.message, duplicate: true, matches: error.matches }, { status: 409 });
    }
    if (error instanceof RefusedError || error instanceof CsvError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof StoreError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
