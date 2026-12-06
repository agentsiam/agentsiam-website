import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { CsvError } from "@/lib/admin/csv";
import { cleanChanges, leadRowProblem, recordSpec, touchesStageRule } from "@/lib/admin/records";
import { parseManualInquiry } from "@/lib/admin/manual-inquiry";
import { registrationProblem } from "@/lib/admin/registrations";
import { readJsonObject, SAVE_BODY_LIMIT } from "@/lib/admin/request-body";
import type { Registration } from "@/lib/admin/types";
import {
  addClient,
  addLead,
  addOwnerLead,
  addPartner,
  addProperty,
  addRegistration,
  readLeads,
  readOwnerLeads,
  readPartners,
  readRegistrations,
  updateClient,
  updateLead,
  updateOwnerLead,
  updatePartner,
  updateProperty,
  updateRegistration,
  writeManualInquiry,
  StoreError,
} from "@/lib/admin/store";

// Node runtime, like the other POST routes on this site.
export const runtime = "nodejs";

/**
 * Saving one row of one CRM table: a renter lead, an owner lead, a pool property.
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
 * A new renter lead may carry `inquiry`, the structured enquiry as JSON text, for a lead that
 * arrived by email or phone rather than through the request form. It is checked before
 * anything is written, so a refused enquiry leaves no row behind, and written to
 * `inquiries/<id>.json` once the row has its id.
 */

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

  const cleaned = cleanChanges(spec, body.changes as Record<string, unknown>);
  if ("error" in cleaned) {
    return NextResponse.json({ error: cleaned.error }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  const historyEntry = typeof body.historyEntry === "string" ? body.historyEntry : "";
  // Null rather than "" when it was not sent: a client saved from a form that did not show
  // the prose must keep the prose, while one that sent an empty box meant to empty it.
  const prose = typeof body.body === "string" ? body.body : null;

  const inquiryText = typeof body.inquiry === "string" ? body.inquiry : "";
  if (inquiryText.trim() && (id || spec.kind !== "renter")) {
    return NextResponse.json(
      { error: "A structured enquiry is only taken when adding a renter lead." },
      { status: 400 },
    );
  }
  const parsedInquiry = parseManualInquiry(inquiryText);
  if ("error" in parsedInquiry) {
    return NextResponse.json({ error: parsedInquiry.error }, { status: 400 });
  }

  if (id && !new RegExp(`^${spec.idPrefix}-\\d{4}$`).test(id)) {
    return NextResponse.json({ error: `${id} is not a ${spec.one} ID.` }, { status: 400 });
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
      { error: "Nothing was changed, so nothing was saved." },
      { status: 400 },
    );
  }

  try {
    // A registration is checked against the programme's rules before anything is written:
    // the partner exists and has signed before one is accepted, and one partner per property.
    if (spec.kind === "registration") {
      const all = await readRegistrations();
      const current = id ? all.find((row) => row.registration_id === id) : undefined;
      if (id && !current) return NextResponse.json({ error: `No registration ${id}.` }, { status: 400 });
      const base: Registration = current ?? {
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
      const merged = { ...base, ...cleaned.changes } as Registration;
      const refused = registrationProblem(
        merged,
        current,
        all.filter((row) => row.registration_id !== id),
        await readPartners(),
      );
      if (refused) return NextResponse.json({ error: refused }, { status: 400 });
      if (!id && !cleaned.changes.status) cleaned.changes.status = "pending";
    }

    // A lead is held to the stage table once a save touches the stage, the lost reason or the
    // next action date: lost says why, nurture says when.
    if ((spec.kind === "owner" || spec.kind === "renter") && touchesStageRule(cleaned.changes)) {
      const leads = (spec.kind === "owner" ? await readOwnerLeads() : await readLeads()) as unknown as Record<
        string,
        string
      >[];
      const current = id ? leads.find((row) => row.lead_id === id) : undefined;
      const refused = leadRowProblem({ ...current, ...cleaned.changes }, cleaned.changes);
      if (refused) return NextResponse.json({ error: refused }, { status: 400 });
    }

    if (id) {
      const wrote =
        spec.kind === "partner"
          ? await updatePartner(id, cleaned.changes, session.who)
          : spec.kind === "registration"
            ? await updateRegistration(id, cleaned.changes, session.who)
            : spec.kind === "renter"
              ? await updateLead(id, cleaned.changes, session.who)
              : spec.kind === "owner"
                ? await updateOwnerLead(id, cleaned.changes, session.who, historyEntry)
                : spec.kind === "property"
                  ? await updateProperty(id, cleaned.changes, session.who)
                  : await updateClient(id, cleaned.changes, prose, session.who);
      if (!wrote) {
        return NextResponse.json(
          { error: "Nothing was changed, so nothing was saved." },
          { status: 400 },
        );
      }
      return NextResponse.json({ id });
    }

    const added =
      spec.kind === "renter"
        ? await addLead(cleaned.changes, session.who)
        : spec.kind === "owner"
          ? await addOwnerLead(cleaned.changes, session.who)
          : spec.kind === "client"
            ? await addClient(cleaned.changes, session.who)
            : spec.kind === "partner"
              ? await addPartner(cleaned.changes, session.who)
              : spec.kind === "registration"
                ? await addRegistration(cleaned.changes, session.who)
                : await addProperty(cleaned.changes, session.who);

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
            error: `Renter lead ${added} was added, but its structured enquiry was not saved: ${reason}. Do not add the lead again.`,
          },
          { status: 409 },
        );
      }
    }
    return NextResponse.json({ id: added });
  } catch (error) {
    // A CsvError is the request's fault: an id that is not in the file, or a column that
    // file does not have. A StoreError is the store's: unreachable, or still conflicting
    // after three attempts. They are different answers, so they get different codes.
    if (error instanceof CsvError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof StoreError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
