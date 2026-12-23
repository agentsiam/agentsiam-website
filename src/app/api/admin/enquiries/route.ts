import { NextResponse } from "next/server";
import { answeredBefore, decide, markAnswered, readChat, restoreAnswered, undoDecision } from "@/lib/admin/enquiries";
import { ANSWERED_ON, NOT_LEAD_KINDS } from "@/lib/admin/enquiry-match";
import { currentSession } from "@/lib/admin/guard";
import { readJsonObject } from "@/lib/admin/request-body";
import { historyLine, LEAD_ID, OWNER_ID, PARTNER_ID, readPartner, storeProblem, updateLead, updateOwnerLead, updatePartner } from "@/lib/admin/store";
import { appendHistory } from "@/lib/admin/types";
import { readWorkItems } from "@/lib/admin/work-queue";
import { todayInBangkok } from "@/lib/cleaning/document";

// Node runtime: the store reads the filesystem in local development.
export const runtime = "nodejs";

/**
 * What a person decides about a conversation. `chat` is its reference, never its number.
 *
 * - `{do: "set-aside", chat, as}`: not a lead, and which kind.
 * - `{do: "join", chat, recordId}`: it belongs to a lead or partner the CRM has.
 * - `{do: "undo", chat}`: back on the list.
 * - `{do: "answered", chat, recordId, until, on}`: answered where this site cannot see. Adds a
 *   dated line to the record's history, unless `on` is "none": the message needed no answer.
 *
 * Nothing here sends anything.
 */

const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** The history line and, where the record has it, the day of last contact. */
async function writeAnswered(recordId: string, on: string, who: string): Promise<void> {
  const entry = `Answered on ${on}.`.replace("on in person", "in person");
  const day = todayInBangkok();
  if (LEAD_ID.test(recordId)) await updateLead(recordId, {}, who, {}, entry);
  else if (OWNER_ID.test(recordId)) await updateOwnerLead(recordId, { last_contact_date: day }, who, entry);
  else {
    const partner = await readPartner(recordId);
    if (!partner) throw new Error(`${recordId} is not in the CRM.`);
    const history = partner.history ?? "";
    await updatePartner(
      recordId,
      { history: appendHistory(history, historyLine(entry, who)), last_contact_date: day },
      who,
      { expect: { history } },
    );
  }
}

export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return refuse("Not signed in.", 401);
  const problem = storeProblem();
  if (problem) return refuse(problem, 503);
  const read = await readJsonObject(request, 4096);
  if ("error" in read) return refuse(read.error, read.status);
  const body = read.value;

  try {
    if (body.do === "undo") {
      const undone = typeof body.chat === "string" && (await undoDecision(body.chat));
      return undone ? NextResponse.json({ ok: true }) : refuse("That one was already undone.", 404);
    }

    const chat = await readChat(body.chat);
    if (!chat) return refuse("That conversation is no longer kept.", 404);

    if (body.do === "set-aside") {
      const as = NOT_LEAD_KINDS.find((kind) => kind === body.as);
      if (!as) return refuse(`as must be one of ${NOT_LEAD_KINDS.join(", ")}.`);
      await decide(chat, as, session.who);
      return NextResponse.json({ ok: true });
    }

    const recordId = typeof body.recordId === "string" ? body.recordId.trim() : "";
    if (![LEAD_ID, OWNER_ID, PARTNER_ID].some((shape) => shape.test(recordId))) return refuse("Pick a lead or a partner.");
    const { items, problems } = await readWorkItems();
    if (!items.some((item) => item.id === recordId)) {
      return refuse(problems[0] ?? `${recordId} is not in the CRM.`, problems.length > 0 ? 503 : 404);
    }

    if (body.do === "join") {
      await decide(chat, "lead", session.who, recordId);
      return NextResponse.json({ ok: true });
    }

    if (body.do === "answered") {
      const on = [...ANSWERED_ON, "none"].find((channel) => channel === body.on);
      if (!on) return refuse(`on must be none or one of ${ANSWERED_ON.join(", ")}.`);
      const until = body.until;
      if (typeof until !== "number" || !Number.isInteger(until) || until > chat.lastInboundTs) return refuse("until must be the time of their message.");
      const before = await answeredBefore(chat.key);
      // Two people, or one twice: the first press wrote the line.
      if (before !== null && Number(before) >= until) return NextResponse.json({ ok: true });
      await markAnswered(chat.key, until);
      if (on !== "none") {
        try {
          await writeAnswered(recordId, on, session.who);
        } catch (error) {
          await restoreAnswered(chat.key, before).catch(() => undefined);
          throw error;
        }
      }
      return NextResponse.json({ ok: true });
    }
    return refuse("do must be set-aside, join, answered or undo.");
  } catch (error) {
    console.error("[admin/enquiries]", error);
    return refuse(`Not saved: ${error instanceof Error ? error.message : "the store did not answer"}`, 503);
  }
}
