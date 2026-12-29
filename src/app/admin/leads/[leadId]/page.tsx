import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { EraseLead } from "@/components/admin/erase-lead";
import { eraseRefusal, isErased } from "@/lib/admin/erase-rules";
import { eraserRefusal } from "@/lib/drafts";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { LineLink } from "@/components/admin/line-link";
import { GapsPanel } from "@/components/admin/readiness";
import { isWorked, renterGaps } from "@/lib/admin/readiness";
import { ADMIN_TODAY, adminCandidatePath, adminLeadPath, adminPropertyPath, NEW_CANDIDATE } from "@/lib/admin/routes";
import { FactRows, Fold } from "@/components/admin/fold";
import { attributionRows } from "@/lib/attribution";
import { NameHeading } from "@/components/admin/name-heading";
import { Highlights } from "@/components/admin/highlights";
import { HistoryPanel } from "@/components/admin/history-panel";
import { ChannelTag } from "@/components/admin/mine-switch";
import { QueueBar } from "@/components/admin/queue-bar";
import { RowForm } from "@/components/admin/row-form";
import { nextInQueue, readQueue } from "@/lib/admin/queue";
import { isoDay } from "@/lib/admin/readiness";
import { todayInBangkok } from "@/lib/cleaning/document";
import {
  LEAD_ID,
  LEADS_FILE,
  linesWithId,
  readActivity,
  readBlocked,
  readInquiry,
  readLead,
  readPeople,
  readAvailability,
  readPriceBook,
  readProperties,
  readShortlist,
  readStageGuide,
  storeProblem,
} from "@/lib/admin/store";
import {
  askOwnerMessage,
  introductionFee,
  matchPool,
  ownerNameOf,
  renterDetailsMessage,
  requirementOf,
  termsMessage,
} from "@/lib/admin/owner-delivery";
import { CONTACT_SLOT } from "@/lib/admin/owner-delivery-slot";
import { isClosedHouse } from "@/lib/admin/pool-state";
import { ownerAnswer, s7StepFor, type S7Step } from "@/lib/admin/s7-steps";
import { RENTER } from "@/lib/admin/records";
import { agoWords, proseDates } from "@/lib/admin/dates";
import { SharedIdNotice } from "@/components/admin/shared-id-notice";
import { OwnerDeliveryRow, type DeliveryRow } from "@/components/admin/owner-delivery";
import { otaCheckLinks } from "@/lib/admin/ota-links";
import { AddPoolHouse } from "@/components/admin/add-pool-house";
import { HouseMatchList } from "@/components/admin/house-matches";
import { budgetAsked, matchHouses, needOf } from "@/lib/admin/house-match";
import { findBlockedPoolRow, unmatchableOutlets } from "@/lib/admin/blocked";
import { linkedHandles, messageChannel, personLine, personTitle, personOfProperty, type People } from "@/lib/admin/property-person";
import { isReadyToSend, missingForReady, today, type Candidate } from "@/lib/admin/types";
import { verdictFor, type AvailabilityEntry, type AvailabilityVerdict } from "@/lib/admin/availability";

/**
 * One guest lead and the houses offered to it.
 *
 * Read from the top: the stay, the party, the budget and how to reach them in one row under the
 * name, then what is missing. The wide column is the work, in the order it is done: the next step,
 * the houses offered with what each owner is asked next, the history. Beside it, what they need
 * and their contact, as text until Edit. What is needed now and then is folded at the foot.
 *
 * The lead's own facts are read from renter-leads.csv and shown as they are written there,
 * including the requirements cell, because that cell is what the candidates have to answer
 * and reading it beside them is the point of the page.
 */

export const dynamic = "force-dynamic";

/** How a house's availability for this renter's dates reads in the pool picker. */
function pickerWords(verdict: AvailabilityVerdict | null): string {
  if (!verdict || verdict.state === "unknown") return "";
  if (verdict.state === "booked") return `BOOKED for these dates: ${verdict.says}`;
  return verdict.says;
}

const VERDICT_TONE: Record<Exclude<AvailabilityVerdict["state"], "unknown">, string> = {
  booked: "bg-wash-red text-deep-red",
  free: "bg-wash-green text-deep-green",
  recheck: "bg-wash-gold text-deep-gold",
};

function statusTone(candidate: Candidate): string {
  if (candidate.status === "rejected") return "bg-wash-red text-deep-red";
  if (candidate.status === "booked") return "bg-wash-green text-deep-green";
  if (candidate.status === "sent to guest") return "bg-wash-green text-deep-green";
  if (isReadyToSend(candidate)) return "bg-wash-gold text-deep-gold";
  return "bg-surface-2 text-muted";
}

/** What they need sits at the top of the narrow column: it is read beside the houses. */
const NEEDS_FIRST = {
  ...RENTER,
  sections: [...(RENTER.sections ?? [])].sort(
    (a, b) => Number(b.keys.includes("requirements")) - Number(a.keys.includes("requirements")),
  ),
};

/** Whether nothing more is to be done about a house for this renter. */
function isOver({ candidate, step }: { candidate: Candidate; step: S7Step | null }): boolean {
  return step ? !step.open : candidate.status === "rejected" || candidate.status === "booked";
}

export default async function LeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ leadId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const { leadId } = await params;
  if (!LEAD_ID.test(leadId)) notFound();

  const problem = storeProblem();
  if (problem) {
    return (
      <div className="rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">
        {problem}
      </div>
    );
  }

  const lead = await readLead(leadId);
  if (!lead) notFound();
  // A hand edit can give two rows one ID. The page shows the first row, so it says so.
  const sharedLines = await linesWithId(RENTER, leadId).catch(() => [] as number[]);

  const shortlist = await readShortlist(leadId);
  const activity = await readActivity(LEADS_FILE, leadId);
  const blocked = await readBlocked().catch(() => null);
  const unmatchable = blocked ? unmatchableOutlets(blocked) : [];

  // Putting the requirement to pool owners. Each read fails soft: a pool or price book that
  // cannot be read is reported on the screen rather than taking the lead page down with it.
  const poolProblem: string[] = [];
  const inquiry = await readInquiry(leadId).catch((error) => {
    poolProblem.push(
      `The enquiry record could not be read, so what is put to pool owners comes from the lead's row alone: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    return null;
  });
  const requirement = requirementOf(lead, inquiry);
  const properties = await readProperties().catch((error) => {
    poolProblem.push(`The property pool could not be read: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  });
  // What each pool house's owner has said about these dates, read from the house rather than
  // from this renter's shortlist, so an answer given for another renter counts here too.
  const availabilityRead: AvailabilityEntry[] | null = await readAvailability().catch((error) => {
    poolProblem.push(
      `The availability answers could not be read, so no house is marked booked or free for these dates and none is matched: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    return null;
  });
  const availability = availabilityRead ?? [];
  const day = today();
  const verdictOf = (propertyId: string): AvailabilityVerdict | null =>
    requirement.checkIn && requirement.checkOut
      ? verdictFor(availability, propertyId, requirement.checkIn, requirement.checkOut, day)
      : null;
  // Each house's contact details are its owner lead's, partner's or Contact's, read live. The
  // blocked check needs every one of them, so a failed read refuses every pool house below.
  const people: People | null = await readPeople().catch((error) => {
    poolProblem.push(
      `The owner leads, partners or contacts could not be read, so no owner's details are shown and no pool house can be checked against the blocked list: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    return null;
  });
  const priceBook = await readPriceBook().catch(() => null);
  const fee = priceBook ? introductionFee(priceBook) : null;
  // A pool house the blocked check refuses is never suggested, with the check a save of it
  // makes, so a blocked operator's house cannot sit in the list of those that fit, ready to
  // add, while adding it is refused. When the list cannot be read nothing in the pool can be checked, so no pool house is suggested at all, the way no candidate can be saved.
  const refused = new Map<string, string>();
  if (blocked && people) {
    const named: string[] = [];
    for (const property of properties) {
      const match = findBlockedPoolRow(blocked, property, linkedHandles(property, people));
      if (!match) continue;
      refused.set(property.property_id, `refused by the blocked check: ${match.operator}`);
      named.push(`${property.property_id} (${match.operator})`);
    }
    if (named.length > 0) {
      poolProblem.push(
        `Cannot be offered from the pool, because the blocked check refuses ${
          named.length === 1 ? "this pool house" : "these pool houses"
        }: ${named.join(", ")}.`,
      );
    }
  } else if (properties.length > 0) {
    const why = blocked ? "the people linked to it could not be read" : "the blocked list could not be read";
    for (const property of properties) {
      refused.set(property.property_id, why);
    }
    if (!blocked) {
      poolProblem.push(
        "The blocked operators list could not be read, so no pool house can be checked against it and none can be added. Reload the page to try again.",
      );
    }
  }
  const earlierIds = [...requirement.repeatOf.matchAll(/G-\d{4,}/g)].map((hit) => hit[0]);
  const earlier = await Promise.all(
    earlierIds.map(async (id) => ({
      leadId: id,
      candidates: (await readShortlist(id).catch(() => null))?.candidates ?? [],
    })),
  );
  // The lead's stay, for the links that open each house's OTA listing with it filled in.
  // Exact dates when the lead has them; otherwise the two dates typed on the row, such as
  // "about 2027-02-01 to 2027-02-21", which are good enough for a person to look at a listing,
  // though never for an owner message.
  const typedDates = requirement.checkIn ? [] : (requirement.datesAsTyped.match(/\d{4}-\d{2}-\d{2}/g) ?? []);
  const linkIn = requirement.checkIn || (typedDates.length === 2 ? typedDates[0] : "");
  const linkOut = requirement.checkOut || (typedDates.length === 2 ? typedDates[1] : "");
  const linksApproximate = !requirement.checkIn && Boolean(linkIn);
  const stayForLinks =
    linkIn && linkOut && linkIn < linkOut
      ? { checkIn: linkIn, checkOut: linkOut, adults: requirement.adults, children: requirement.children }
      : null;
  const deliveryRows: DeliveryRow[] = matchPool(
    requirement,
    properties,
    shortlist.candidates,
    earlier,
  ).map((match) => {
    const person = people ? personOfProperty(match.property, people) : null;
    const channel = messageChannel(person);
    return {
      propertyId: match.property.property_id,
      name: match.property.name,
      area: match.property.area,
      bedrooms: match.property.bedrooms,
      channel: person ? person.mainChannel || person.channels : "",
      handle: person
        ? [personTitle(person).label, personLine(person)].filter(Boolean).join(": ")
        : people
          ? "no owner or partner linked"
          : "",
      ownerLabel: person ? personTitle(person).label : "",
      handleHref: person ? personTitle(person).href : undefined,
      status: match.property.status,
      checkLinks: otaCheckLinks(match.property, stayForLinks),
      checkLinksDated: stayForLinks !== null,
      fits: match.fits,
      misses: match.misses,
      termsAgreed: match.termsAgreed,
      candidateId: match.candidate?.id ?? null,
      askedOn: match.candidate?.asked_on ?? "",
      askedForEarlier: match.askedForEarlier,
      // A name that is all notes in brackets leaves the owner nothing to read once the notes go,
      // and the message would ask about a house it never names.
      ask: ownerNameOf(match.property)
        ? {
            th: askOwnerMessage(requirement, ownerNameOf(match.property), channel, "th"),
            en: askOwnerMessage(requirement, ownerNameOf(match.property), channel, "en"),
          }
        : null,
      terms: (() => {
        if (match.termsAgreed) return null;
        const th = termsMessage(fee, channel, "th", match.feePaidBy);
        const en = termsMessage(fee, channel, "en", match.feePaidBy);
        return th && en ? { th, en } : null;
      })(),
      details: {
        th: renterDetailsMessage(requirement, lead.name, CONTACT_SLOT, channel, "th"),
        en: renterDetailsMessage(requirement, lead.name, CONTACT_SLOT, channel, "en"),
      },
    };
  });
  const rowById = new Map(deliveryRows.map((row) => [row.propertyId, row]));
  const onList = new Set(shortlist.candidates.map((candidate) => candidate.property_id).filter(Boolean));
  const addable = properties
    .filter(
      (property) =>
        !isClosedHouse(property) && !onList.has(property.property_id) && !refused.has(property.property_id),
    )
    .map((property) => ({
      id: property.property_id,
      label: [
        `${property.property_id} ${property.name}`,
        property.area,
        property.bedrooms ? `${property.bedrooms} bed` : "",
        pickerWords(verdictOf(property.property_id)),
      ]
        .filter(Boolean)
        .join(", "),
    }));
  if (!fee) {
    poolProblem.push(
      "The introduction fee could not be read from the price book (renter_introduction, status agreed), so no terms message is written. Do not pass a renter's details to an owner who has not accepted the terms until this is fixed.",
    );
  } else if (fee.cap !== "one month's rent") {
    poolProblem.push(
      `The price book's cap now reads "${fee.cap}", which the Thai message has no wording for, so it is shown in English there.`,
    );
  }

  // Not worked out without the bookings: a house taken for these nights would read as one to ask.
  const need = needOf(requirement, budgetAsked(lead, inquiry), inquiry);
  const matches =
    availabilityRead && properties.length > 0 && isWorked(lead)
      ? matchHouses({
          need,
          houses: properties,
          shortlist: shortlist.candidates,
          availability,
          ratePct: fee?.ratePct ?? null,
          refused,
          today: day,
        })
      : null;
  const outside = new Map((matches?.left_out ?? []).map((house) => [house.property_id, house.reasons]));

  const stageGuide = await readStageGuide();
  const queue = readQueue(await searchParams);

  // The one channel we use with them, and the handle to use on it where the row holds one.
  // Phone and WhatsApp numbers are never on the row: they stay in the mailbox the enquiry
  // came to, so that is where the page points.
  const channel = (lead.main_channel ?? "").trim();
  const reachAt = (() => {
    const email = (lead.email ?? "").trim();
    const lineId = (lead.line_id ?? "").trim();
    if (channel === "Email (hi@agentsiam.com)") return email || null;
    if (channel.startsWith("LINE")) return lineId ? `LINE ID ${lineId}` : lead.line_user_id ? "LINE user ID on the row" : null;
    if (channel === "WhatsApp Official" || channel === "phone") return "the number in the mailbox the enquiry came to";
    return email || (lineId ? `LINE ID ${lineId}` : null);
  })();
  const todayHere = todayInBangkok();
  const receivedDay = isoDay(lead.received_date);
  const receivedAgo = receivedDay ? agoWords(receivedDay, todayHere) : "";

  const origin: Array<[string, string]> = inquiry
    ? [
        ["Received", proseDates(inquiry.received_on ?? "")],
        ["Form page", inquiry.from_page ?? ""],
        ["House enquired about", inquiry.property_name || "none, an open requirement"],
        ["Routing", inquiry.routing ?? ""],
        ["Found us via", inquiry.found_via ?? ""],
        ["Channels they offered", (inquiry.contact_channels ?? []).join(", ")],
        ["Reply in", inquiry.reply_language ?? ""],
        ["Wrote in", inquiry.wrote_in ?? ""],
        ["May pass to an owner", inquiry.consent_to_pass_to_owner ?? ""],
        ["Earlier enquiries", inquiry.repeat_of ?? ""],
        ...(inquiry.attribution ? attributionRows(inquiry.attribution) : []),
      ]
    : [];

  // What the owner is asked next for each house, worked out as the owner lead's page does it.
  const stepOf = (candidate: Candidate): S7Step | null => {
    const house = properties.find((property) => property.property_id === candidate.property_id);
    if (!house) return null;
    const dates = requirement.checkIn && requirement.checkOut ? `${requirement.checkIn} to ${requirement.checkOut}` : "";
    return s7StepFor(house, lead, leadId, candidate, ownerAnswer(availability, house.property_id, dates, day));
  };
  // Still to do first, in the order they were added.
  const offers = shortlist.candidates
    .map((candidate) => ({ candidate, step: stepOf(candidate) }))
    .sort((a, b) => Number(isOver(a)) - Number(isOver(b)));
  const none = (words: string) => <span className="text-muted">{words}</span>;

  const houses = (
    <section id="houses" className="scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Houses offered{offers.length > 0 ? ` (${offers.length})` : ""}</h2>
        <Link href={adminCandidatePath(leadId, NEW_CANDIDATE)} className="text-xs font-semibold text-primary hover:underline">
          Add a house not in the pool
        </Link>
      </div>
      {matches ? <HouseMatchList leadId={leadId} need={need} matches={matches} open={offers.length === 0} /> : null}
      <AddPoolHouse leadId={leadId} houses={addable} />

      {poolProblem.map((line) => (
        <p key={line} className="mt-3 rounded-box bg-wash-red p-3 text-xs text-deep-red">
          {line}
        </p>
      ))}

      {offers.length === 0 ? (
        <p className="mt-4 text-muted">No house offered yet. Add one before asking its owner.</p>
      ) : (
        <ul className="mt-4 divide-y divide-hairline border-t border-hairline">
          {offers.map(({ candidate, step }) => {
            const missing = missingForReady(candidate);
            const owner = candidate.property_id ? rowById.get(candidate.property_id) : undefined;
            const verdict = candidate.property_id ? verdictOf(candidate.property_id) : null;
            const over = isOver({ candidate, step });
            return (
              <li key={candidate.id} className="py-4 last:pb-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Link
                    href={adminCandidatePath(leadId, candidate.id)}
                    className="font-semibold text-primary hover:underline"
                  >
                    {candidate.property_name || candidate.id}
                  </Link>
                  {candidate.property_id ? (
                    <Link href={adminPropertyPath(candidate.property_id)} className="text-xs text-muted hover:underline">
                      {candidate.property_id}
                    </Link>
                  ) : null}
                  <span className={`rounded-box px-2 py-0.5 text-xs font-semibold ${statusTone(candidate)}`}>
                    {candidate.status}
                  </span>
                  <span className="text-xs text-text sm:ml-auto">
                    {candidate.total_price_thb === null
                      ? "no total rent yet"
                      : `THB ${candidate.total_price_thb.toLocaleString("en-GB")} total`}
                  </span>
                </div>

                <p className="mt-1 line-clamp-2 text-xs text-muted" title={candidate.area}>
                  {[candidate.bedrooms ? `${candidate.bedrooms} bed` : "", candidate.pool ? `pool: ${candidate.pool}` : "", candidate.area || "area not recorded"]
                    .filter(Boolean)
                    .join(", ")}
                </p>

                {step ? (
                  <p className={`mt-2 ${over ? "text-muted" : "font-semibold text-text"}`}>{step.says}</p>
                ) : null}
                {/* Said once: an owner's booking is already in the step above. */}
                {verdict && verdict.state !== "unknown" && step?.kind !== "not available" ? (
                  <p className={`mt-2 rounded-box px-3 py-1.5 text-xs ${VERDICT_TONE[verdict.state]}`}>
                    {verdict.state === "booked" ? "Not free for these dates: " : "On the house's record: "}
                    {verdict.says}
                  </p>
                ) : null}
                {!over && outside.has(candidate.property_id) ? (
                  <p className="mt-2 text-xs text-deep-gold">
                    Outside the limits for this guest: {outside.get(candidate.property_id)?.join("; ")}
                  </p>
                ) : null}
                {candidate.rejected_reason ? (
                  <p className="mt-2 text-xs text-deep-red">Rejected: {candidate.rejected_reason}</p>
                ) : null}

                {over ? null : (
                  <p className="mt-2 text-xs text-muted">
                    {missing.length === 0 ? (
                      <span className="font-semibold text-deep-green">Complete enough to send to the renter</span>
                    ) : (
                      <>Before it goes to the renter: {missing.join(", ")}</>
                    )}
                  </p>
                )}

                {owner ? (
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs wrap-anywhere">
                    <span className="text-muted">
                      Owner:{" "}
                      {owner.handleHref ? (
                        <Link href={owner.handleHref} className="text-primary hover:underline">
                          {owner.ownerLabel}
                        </Link>
                      ) : (
                        owner.handle || "not known"
                      )}
                      {owner.channel ? ` via ${owner.channel}` : ""}
                    </span>
                    {over || !owner.checkLinks || owner.checkLinks.length === 0 ? null : (
                      <span className="text-muted">
                        {!owner.checkLinksDated ? "Open on" : linksApproximate ? "Check the rough dates on" : "Check the dates on"}{" "}
                        {owner.checkLinks.map((link) => (
                          <a key={link.site} href={link.url} target="_blank" rel="noreferrer" className="mr-2 font-semibold text-primary hover:underline">
                            {link.site}
                          </a>
                        ))}
                      </span>
                    )}
                  </p>
                ) : null}

                {owner && step ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-primary">Messages to the owner</summary>
                    <OwnerDeliveryRow leadId={leadId} consent={requirement.consent} row={owner} at={step.kind} />
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {unmatchable.length > 0 ? (
        <details className="mt-4 border-t border-hairline pt-3 text-xs text-muted">
          <summary className="cursor-pointer font-semibold">What the blocked check cannot catch</summary>
          <ul className="mt-2 space-y-1">
            {unmatchable.map(({ operator, outlet }) => (
              <li key={`${operator}-${outlet.value}`}>
                {operator}
                {outlet.channel ? `, ${outlet.channel}` : ""}: {outlet.note ?? outlet.value}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );

  return (
    <>
      {queue ? <QueueBar queue={queue} /> : null}
      <NameHeading kind="renter" id={leadId} name={lead.name ?? ""} nickname={lead.nickname} />
      <SharedIdNotice id={leadId} file={RENTER.file} lines={sharedLines} />
      <Highlights
        items={[
          {
            label: "Stay",
            value: lead.dates_requested ? (
              <>
                {proseDates(lead.dates_requested)}
                {lead.nights ? <span className="text-xs text-muted"> {lead.nights} nights</span> : null}
              </>
            ) : (
              none("no dates yet")
            ),
          },
          { label: "Guests", value: lead.guests || none("not recorded") },
          { label: "Budget, THB", value: lead.budget_thb || none("not recorded") },
          {
            label: "Reach them",
            value: (
              <>
                <ChannelTag channel={channel} />
                <span className="block text-xs text-muted wrap-anywhere">
                  {reachAt ?? (channel ? "not on the row" : "set the main channel first")}
                </span>
              </>
            ),
          },
        ]}
      />
      <GapsPanel gaps={renterGaps(lead)} row={lead} />

      <RowForm
        spec={NEEDS_FIRST}
        values={lead as unknown as Record<string, string>}
        isNew={false}
        backTo={queue ? ADMIN_TODAY : adminLeadPath(leadId)}
        newRowBase="/admin/leads"
        afterSave={queue ? nextInQueue(queue) : undefined}
        stageGuide={stageGuide}
        layout={{ work: houses, end: <HistoryPanel history={lead.history ?? ""} />, side: <LineLink userId={lead.line_user_id} /> }}
      />

      <div className="mt-8 space-y-3">
        {origin.length > 0 ? (
          <Fold title={`Where this lead came from${receivedDay && receivedAgo ? `, ${receivedAgo}` : ""}`}>
            <FactRows rows={origin} />
            <p className="mt-2 text-xs text-muted">
              From the enquiry as it arrived, kept in inquiries/ beside the lead file.
            </p>
          </Fold>
        ) : null}
        {/* The change log quotes what each save changed, so an erased lead does not show it. */}
        {isErased(lead) ? null : (
          <>
            <ActivityPanel folded id={leadId} entries={activity.entries} problem={activity.problem} more={activity.more} />
            <EraseLead id={leadId} refusal={eraserRefusal(session.who) ?? eraseRefusal("renter", lead as unknown as Record<string, string>)} />
          </>
        )}
      </div>

      <p className="mt-8 text-xs text-muted">
        <Link href={adminLeadPath(leadId)} className="text-primary hover:underline">
          Reload this lead
        </Link>{" "}
        to pick up a change someone else saved.
      </p>
    </>
  );
}
