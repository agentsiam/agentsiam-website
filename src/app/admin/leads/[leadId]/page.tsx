import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { EraseLead } from "@/components/admin/erase-lead";
import { eraseRefusal, isErased } from "@/lib/admin/erase-rules";
import { eraserRefusal } from "@/lib/drafts";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { LineLink } from "@/components/admin/line-link";
import { GapsPanel } from "@/components/admin/readiness";
import { renterGaps } from "@/lib/admin/readiness";
import { ADMIN_TODAY, adminCandidatePath, adminLeadPath, NEW_CANDIDATE } from "@/lib/admin/routes";
import { Highlights } from "@/components/admin/highlights";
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
import { RENTER } from "@/lib/admin/records";
import { agoWords, proseDate, proseDates } from "@/lib/admin/dates";
import { SharedIdNotice } from "@/components/admin/shared-id-notice";
import { OwnerDeliveryRow, type DeliveryRow } from "@/components/admin/owner-delivery";
import { otaCheckLinks } from "@/lib/admin/ota-links";
import { AddPoolHouse } from "@/components/admin/add-pool-house";
import { findBlockedPoolRow, unmatchableOutlets } from "@/lib/admin/blocked";
import { linkedHandles, messageChannel, personLine, personTitle, personOfProperty, type People } from "@/lib/admin/property-person";
import { historyEntries, isReadyToSend, missingForReady, today, type Candidate } from "@/lib/admin/types";
import { verdictFor, type AvailabilityEntry, type AvailabilityVerdict } from "@/lib/admin/availability";

/**
 * One guest lead and the houses offered to it.
 *
 * Laid out as an owner lead is: the facts that decide the next call in one row under the name,
 * main channel first, then the gaps, then the row itself as a form in its sections, Next step
 * with its history box, Contact, What they need and Source. Below that come the houses offered and where the lead
 * came from. The row used to be edited on a page of its own, which left the lead page with no
 * contact details and no main channel (Paul, 07/12/2026).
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
  const availability: AvailabilityEntry[] = await readAvailability().catch((error) => {
    poolProblem.push(
      `The availability answers could not be read, so no house is marked booked or free for these dates: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    return [];
  });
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
  // makes, so a blocked operator's house cannot sit in the five with its owner message ready
  // to copy while adding it is refused. When the list cannot be read nothing in the pool can
  // be checked, so no pool house is suggested at all, the way no candidate can be saved.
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
  const history = historyEntries(lead.history ?? "");
  const sent = shortlist.candidates.filter((candidate) => candidate.status === "sent to guest").length;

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
      ]
    : [];

  return (
    <>
      {queue ? <QueueBar queue={queue} /> : null}
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        {lead.lead_id} {lead.name}
      </h1>
      <SharedIdNotice id={leadId} file={RENTER.file} lines={sharedLines} />
      <LineLink userId={lead.line_user_id} />
      <Highlights
        items={[
          { label: "Main channel", value: <ChannelTag channel={channel} /> },
          {
            label: "Reach them at",
            value: reachAt ? (
              <span className="wrap-anywhere">{reachAt}</span>
            ) : (
              <span className="text-muted">{channel ? "not on the row" : "set the main channel first"}</span>
            ),
          },
          {
            label: "Received",
            value:
              receivedDay && receivedAgo ? (
                <>
                  {receivedAgo} <span className="text-xs text-muted">{proseDate(receivedDay)}</span>
                </>
              ) : (
                <span className="text-muted">not recorded</span>
              ),
          },
          {
            label: "Houses offered",
            value:
              shortlist.candidates.length === 0 ? (
                <span className="text-muted">none yet</span>
              ) : (
                `${shortlist.candidates.length}, ${sent} sent`
              ),
          },
        ]}
      />
      <GapsPanel gaps={renterGaps(lead)} row={lead} />

      <RowForm
        spec={RENTER}
        values={lead as unknown as Record<string, string>}
        isNew={false}
        backTo={queue ? ADMIN_TODAY : adminLeadPath(leadId)}
        newRowBase="/admin/leads"
        afterSave={queue ? nextInQueue(queue) : undefined}
        stageGuide={stageGuide}
        afterNext={
          history.length > 0 ? (
            <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
              <h2 className="text-base font-semibold text-text">Recent history</h2>
              <ol className="mt-3 space-y-2">
                {history.slice(-3).map((entry, index) => (
                  <li key={`${index}-${entry.slice(0, 24)}`} className="text-text wrap-anywhere">
                    {proseDates(entry)}
                  </li>
                ))}
              </ol>
              {history.length > 3 ? (
                <a href="#history" className="mt-2 inline-block text-xs text-primary hover:underline">
                  All {history.length} lines
                </a>
              ) : null}
            </section>
          ) : undefined
        }
      />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2
          className="text-lg font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          Houses offered
        </h2>
        <Link
          href={adminCandidatePath(leadId, NEW_CANDIDATE)}
          className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-4 py-2 text-sm font-semibold text-bg"
        >
          Add a house not in the pool
        </Link>
      </div>

      <p className="mt-2 text-sm text-muted">
        Every house put to this renter, from the pool or found for them, goes here: that is
        what records it on the house&apos;s pool row as offered to {leadId}. Ready to send needs
        all four: available yes, a total price, a short-stay licence status, and at least one
        photo link.
      </p>

      <AddPoolHouse leadId={leadId} houses={addable} />

      {poolProblem.map((line) => (
        <p
          key={line}
          className="mt-3 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red"
        >
          {line}
        </p>
      ))}

      {shortlist.candidates.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          No house offered yet.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {shortlist.candidates.map((candidate) => {
            const missing = missingForReady(candidate);
            const owner = candidate.property_id ? rowById.get(candidate.property_id) : undefined;
            const verdict = candidate.property_id ? verdictOf(candidate.property_id) : null;
            return (
              <li
                key={candidate.id}
                className="rounded-panel border border-hairline bg-bg p-5 text-sm"
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Link
                    href={adminCandidatePath(leadId, candidate.id)}
                    className="font-semibold text-primary hover:underline"
                  >
                    {candidate.property_name || candidate.id}
                  </Link>
                  <span
                    className={`rounded-box px-2 py-0.5 text-xs font-semibold ${statusTone(candidate)}`}
                  >
                    {candidate.status}
                  </span>
                  {missing.length === 0 ? (
                    <span className="text-xs font-semibold text-deep-green">
                      complete enough to send
                    </span>
                  ) : (
                    <span className="text-xs text-muted">still missing: {missing.join(", ")}</span>
                  )}
                </div>

                <div className="mt-2 grid gap-x-8 gap-y-1 text-xs text-muted sm:grid-cols-3">
                  <div>
                    {candidate.area || "area not recorded"}
                    {candidate.bedrooms ? `, ${candidate.bedrooms} bed` : ""}
                    {candidate.bed_set_up ? `, ${candidate.bed_set_up}` : ""}
                  </div>
                  <div>
                    {candidate.pool ? `pool: ${candidate.pool}` : "pool not recorded"}
                    {candidate.walkable ? `, walkable: ${candidate.walkable}` : ""}
                  </div>
                  <div>
                    {candidate.total_price_thb === null
                      ? "no total price yet"
                      : `${candidate.total_price_thb.toLocaleString("en-GB")} THB total`}
                    {candidate.available ? `, available: ${candidate.available}` : ""}
                  </div>
                </div>

                {verdict && verdict.state !== "unknown" ? (
                  <p className={`mt-2 rounded-[10px] px-3 py-2 text-xs ${VERDICT_TONE[verdict.state]}`}>
                    {verdict.state === "booked" ? "Not free for these dates: " : "On the house's record: "}
                    {verdict.says}
                  </p>
                ) : null}

                {owner?.checkLinks && owner.checkLinks.length > 0 ? (
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span className="text-muted">
                      {!owner.checkLinksDated
                        ? "No dates on this lead yet. Open the listing on"
                        : linksApproximate
                          ? "Check this lead's rough dates on"
                          : "Check this lead's dates on"}
                    </span>
                    {owner.checkLinks.map((link) => (
                      <a key={link.site} href={link.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                        {link.site}
                      </a>
                    ))}
                  </p>
                ) : null}

                {candidate.rejected_reason ? (
                  <p className="mt-2 text-xs text-deep-red">
                    Rejected: {candidate.rejected_reason}
                  </p>
                ) : null}

                {owner ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-primary">
                      Owner messages: ask if it is free, the terms, the renter&apos;s details
                    </summary>
                    <ul className="mt-2">
                      <OwnerDeliveryRow leadId={leadId} consent={requirement.consent} row={owner} />
                    </ul>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {unmatchable.length > 0 ? (
        <div className="mt-8 rounded-panel border border-hairline bg-wash-gold p-5 text-sm text-deep-gold">
          <p className="font-semibold">What the blocked check cannot catch</p>
          <ul className="mt-2 space-y-1">
            {unmatchable.map(({ operator, outlet }) => (
              <li key={`${operator}-${outlet.value}`}>
                {operator}
                {outlet.channel ? `, ${outlet.channel}` : ""}: {outlet.note ?? outlet.value}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {origin.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-text">Where this lead came from</h2>
          <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 rounded-panel border border-hairline bg-bg p-5 text-sm">
            {origin.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="min-w-0 text-text wrap-anywhere">{value || <span className="text-muted">none</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-muted">
            From the enquiry as it arrived, kept in inquiries/ beside the lead file.
          </p>
        </section>
      ) : null}

      {history.length > 0 ? (
        <section id="history" className="mt-8 scroll-mt-32">
          <h2 className="text-sm font-semibold text-text">History</h2>
          <ol className="mt-3 space-y-2 rounded-panel border border-hairline bg-bg p-5 text-sm">
            {history.map((entry, index) => (
              <li key={`${index}-${entry.slice(0, 24)}`} className="text-text wrap-anywhere">
                {proseDates(entry)}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">
            Newest last, as the CRM keeps it. Added to by the box in Next step, never edited away.
          </p>
        </section>
      ) : null}

      {/* The change log quotes what each save changed, so an erased lead does not show it. */}
      {isErased(lead) ? null : (
        <>
          <ActivityPanel id={leadId} entries={activity.entries} problem={activity.problem} more={activity.more} />
          <EraseLead id={leadId} refusal={eraserRefusal(session.who) ?? eraseRefusal("renter", lead as unknown as Record<string, string>)} />
        </>
      )}

      <p className="mt-8 text-xs text-muted">
        <Link href={adminLeadPath(leadId)} className="text-primary hover:underline">
          Reload this lead
        </Link>{" "}
        to pick up a change someone else saved.
      </p>
    </>
  );
}
