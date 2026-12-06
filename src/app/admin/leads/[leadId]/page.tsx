import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { LineLink } from "@/components/admin/line-link";
import { GapsPanel } from "@/components/admin/readiness";
import { renterGaps } from "@/lib/admin/readiness";
import {
  adminCandidatePath,
  adminLeadEditPath,
  adminLeadPath,
  NEW_CANDIDATE,
  poolPhotoUrl,
} from "@/lib/admin/routes";
import {
  coverPhoto,
  LEAD_ID,
  LEADS_FILE,
  linesWithId,
  listPoolPhotos,
  readActivity,
  readBlocked,
  readInquiry,
  readLead,
  readPriceBook,
  readProperties,
  readShortlist,
  storeProblem,
} from "@/lib/admin/store";
import {
  askOwnerMessage,
  introductionFee,
  matchPool,
  ownerFacingName,
  renterDetailsMessage,
  requirementOf,
  termsMessage,
} from "@/lib/admin/owner-delivery";
import { CONTACT_SLOT } from "@/lib/admin/owner-delivery-slot";
import { RENTER } from "@/lib/admin/records";
import { NextStepEditor } from "@/components/admin/next-step-editor";
import { SharedIdNotice } from "@/components/admin/shared-id-notice";
import {
  OwnerDeliveryRow,
  StepChips,
  type DeliveryRow,
  type StepChip,
} from "@/components/admin/owner-delivery";
import {
  budgetAsked,
  missReasons,
  portfolio,
  rankPortfolio,
  type LiveCalendar,
  type Pick,
} from "@/lib/admin/top-picks";
import { addDays, BEDS24_READY, getCalendar, nightsBetween } from "@/lib/beds24";
import { areaBySlug } from "@/lib/areas";
import { LOTUS_HOUSE, type Property } from "@/lib/property";
import { findBlockedPoolRow, unmatchableOutlets } from "@/lib/admin/blocked";
import { isReadyToSend, missingForReady, type Candidate } from "@/lib/admin/types";

/**
 * One renter lead and its shortlist.
 *
 * The lead's own facts are read from renter-leads.csv and shown as they are written there,
 * including the requirements cell, because that cell is what the candidates have to answer
 * and reading it beside them is the point of the page.
 */

export const dynamic = "force-dynamic";

/**
 * Lotus House's nights for the lead's exact dates, the one house whose calendar the site can
 * read: `getCalendar` is wired to its room. Fails soft to "could not be read", which the
 * ranking shows as a check rather than a verdict.
 */
async function liveCalendars(checkIn: string, checkOut: string): Promise<Record<string, LiveCalendar>> {
  if (!BEDS24_READY || !checkIn || !checkOut || checkOut <= checkIn) return {};
  try {
    const expected = nightsBetween(checkIn, checkOut);
    const nights = await getCalendar(checkIn, addDays(checkOut, -1));
    const allFree = nights.length === expected && nights.every((night) => night.available);
    const priced = nights.length === expected && nights.every((night) => night.price !== null);
    return {
      [LOTUS_HOUSE.slug]: {
        allFree,
        total:
          priced && LOTUS_HOUSE.currency === "THB"
            ? nights.reduce((sum, night) => sum + (night.price ?? 0), 0)
            : null,
      },
    };
  } catch (error) {
    console.error("[admin/lead] Beds24 calendar", error);
    return { [LOTUS_HOUSE.slug]: { allFree: null, total: null } };
  }
}

const STEP_LABELS: Array<[keyof Pick["steps"], string]> = [
  ["availability", "1 Availability"],
  ["price", "2 Price"],
  ["bedrooms", "3 Bedrooms"],
  ["location", "4 Location"],
];

function chipsOf(pick: Pick): StepChip[] {
  return STEP_LABELS.map(([step, label]) => ({ label, ...pick.steps[step] }));
}

/** A house on agentsiam.com that is not a pool row: no owner message to write here, so the
 * card says what it is and what to do instead. */
function SiteHouseCard({ house, pick, rank }: { house: Property; pick: Pick; rank: number }) {
  const area = areaBySlug(house.areaSlug);
  return (
    <li className="rounded-panel border border-hairline bg-bg p-5 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-semibold text-text">{rank}.</span>
        <a
          href={`/${house.slug}`}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-primary hover:underline"
        >
          {house.title}
        </a>
        <span className="rounded-box bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">
          {house.beds24 ? "ours, bookable on agentsiam.com" : "on agentsiam.com, enquiry only"}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">
        {[
          area?.name ?? house.areaSlug,
          `${house.bedrooms} bed`,
          house.monthlyPrice !== undefined
            ? `${house.monthlyPrice.toLocaleString("en-GB")} THB a month`
            : house.fromPrice !== null
              ? `from ${house.fromPrice.toLocaleString("en-GB")} THB a night`
              : "",
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      {pick.nearMiss ? (
        <p className="mt-2 text-xs font-semibold text-deep-red">
          Near miss: {missReasons(pick).join("; ")}
        </p>
      ) : null}
      <StepChips steps={chipsOf(pick)} />
      <p className="mt-2 text-xs text-muted">
        {house.beds24
          ? "Not in the pool, so there is no owner to ask: send the renter its page for their dates, or add it with Add a candidate."
          : "Not in the pool, so no owner message is written here: ask its owner yourself, then add it with Add a candidate."}
      </p>
    </li>
  );
}

function statusTone(candidate: Candidate): string {
  if (candidate.status === "rejected") return "bg-wash-red text-deep-red";
  if (candidate.status === "booked") return "bg-wash-green text-deep-green";
  if (candidate.status === "sent to guest") return "bg-wash-green text-deep-green";
  if (isReadyToSend(candidate)) return "bg-wash-gold text-deep-gold";
  return "bg-surface-2 text-muted";
}

export default async function LeadPage({ params }: { params: Promise<{ leadId: string }> }) {
  await requireSession();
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
  const priceBook = await readPriceBook().catch(() => null);
  const fee = priceBook ? introductionFee(priceBook) : null;
  // A pool house the blocked check refuses is never suggested, with the check a save of it
  // makes, so a blocked operator's house cannot sit in the five with its owner message ready
  // to copy while adding it is refused. When the list cannot be read nothing in the pool can
  // be checked, so no pool house is suggested at all, the way no candidate can be saved.
  const refused = new Map<string, string>();
  if (blocked) {
    const named: string[] = [];
    for (const property of properties) {
      const match = findBlockedPoolRow(blocked, property);
      if (!match) continue;
      refused.set(property.property_id, `refused by the blocked check: ${match.operator}`);
      named.push(`${property.property_id} (${match.operator})`);
    }
    if (named.length > 0) {
      poolProblem.push(
        `Not suggested, because the blocked check refuses ${
          named.length === 1 ? "this pool house" : "these pool houses"
        }: ${named.join(", ")}.`,
      );
    }
  } else if (properties.length > 0) {
    for (const property of properties) {
      refused.set(property.property_id, "the blocked list could not be read");
    }
    poolProblem.push(
      "The blocked operators list could not be read, so no pool house can be checked against it and none is suggested. Reload the page to try again.",
    );
  }
  const earlierIds = [...requirement.repeatOf.matchAll(/G-\d{4,}/g)].map((hit) => hit[0]);
  const earlier = await Promise.all(
    earlierIds.map(async (id) => ({
      leadId: id,
      candidates: (await readShortlist(id).catch(() => null))?.candidates ?? [],
    })),
  );
  const ranking = rankPortfolio({
    requirement,
    budget: budgetAsked(lead, inquiry),
    houses: portfolio(properties),
    shortlist: shortlist.candidates,
    earlier,
    live: await liveCalendars(requirement.checkIn, requirement.checkOut),
    refused,
  });
  // The first photo of each pool house in the five, as a thumbnail to choose by eye. At most
  // five folder reads, each failing soft to no picture.
  const firstPhoto = new Map(
    await Promise.all(
      ranking.top
        .filter((pick) => pick.house.source === "pool")
        .map(async (pick) => {
          const names = await listPoolPhotos(pick.house.key).catch(() => []);
          return [pick.house.key, coverPhoto(names)] as const;
        }),
    ),
  );
  const deliveryRows: DeliveryRow[] = matchPool(
    requirement,
    properties,
    shortlist.candidates,
    earlier,
  ).map((match) => ({
    propertyId: match.property.property_id,
    name: match.property.name,
    area: match.property.area,
    bedrooms: match.property.bedrooms,
    channel: match.property.contact_channel,
    handle: match.property.contact_handle,
    status: match.property.status,
    fits: match.fits,
    misses: match.misses,
    termsAgreed: match.termsAgreed,
    candidateId: match.candidate?.id ?? null,
    askedOn: match.candidate?.asked_on ?? "",
    askedForEarlier: match.askedForEarlier,
    // A name that is all notes in brackets leaves the owner nothing to read once the notes go,
    // and the message would ask about a house it never names.
    ask: ownerFacingName(match.property.name)
      ? {
          th: askOwnerMessage(requirement, match.property.name, match.property.contact_channel, "th"),
          en: askOwnerMessage(requirement, match.property.name, match.property.contact_channel, "en"),
        }
      : null,
    terms: (() => {
      if (match.termsAgreed) return null;
      const th = termsMessage(fee, match.property.contact_channel, "th", match.feePaidBy);
      const en = termsMessage(fee, match.property.contact_channel, "en", match.feePaidBy);
      return th && en ? { th, en } : null;
    })(),
    details: {
      th: renterDetailsMessage(requirement, lead.name, CONTACT_SLOT, match.property.contact_channel, "th"),
      en: renterDetailsMessage(requirement, lead.name, CONTACT_SLOT, match.property.contact_channel, "en"),
    },
  }));
  const rowById = new Map(deliveryRows.map((row) => [row.propertyId, row]));
  const pickById = new Map(ranking.all.map((pick) => [pick.house.key, pick]));
  const withSteps = (row: DeliveryRow): DeliveryRow => {
    const pick = pickById.get(row.propertyId);
    return pick ? { ...row, steps: chipsOf(pick) } : row;
  };
  const alreadyShortlisted = ranking.all.filter((pick) => pick.onShortlist !== null);
  if (!fee) {
    poolProblem.push(
      "The introduction fee could not be read from the price book (renter_introduction, status agreed), so no terms message is written. Do not pass a renter's details to an owner who has not accepted the terms until this is fixed.",
    );
  } else if (fee.cap !== "one month's rent") {
    poolProblem.push(
      `The price book's cap now reads "${fee.cap}", which the Thai message has no wording for, so it is shown in English there.`,
    );
  }

  const optionsOf = (key: string) => RENTER.fields.find((field) => field.key === key)?.options ?? [];
  const need: Array<[string, string]> = [
    ["Dates", lead.dates_requested],
    ["Nights", lead.nights],
    ["Guests", lead.guests],
    ["Area wanted", lead.area_wanted],
    ["Budget", lead.budget_thb || "not stated"],
  ];

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h1
          className="text-xl font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          {lead.lead_id} {lead.name}
        </h1>
        <Link
          href={adminLeadEditPath(leadId)}
          className="text-xs text-primary hover:underline"
        >
          Edit this lead
        </Link>
      </div>
      <SharedIdNotice id={leadId} file={RENTER.file} lines={sharedLines} />
      <LineLink userId={lead.line_user_id} />
      <GapsPanel gaps={renterGaps(lead)} row={lead} />

      <section className="mt-5 rounded-panel border border-sand bg-bg p-5 text-sm shadow-[inset_4px_0_0_var(--color-sand)]">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text">
          Next step
          <span className="rounded-full bg-wash-gold px-2 py-0.5 text-[11px] font-semibold text-deep-gold">
            Do this next
          </span>
        </h2>
        <NextStepEditor
          // Drawn again from the file when the page refreshes with a change saved elsewhere.
          key={[lead.stage, lead.owner, lead.next_action, lead.next_action_date, lead.lost_reason].join("\u0001")}
          id={lead.lead_id}
          saved={{
            stage: lead.stage ?? "",
            owner: lead.owner ?? "",
            next_action: lead.next_action ?? "",
            next_action_date: lead.next_action_date ?? "",
            lost_reason: lead.lost_reason ?? "",
          }}
          stages={optionsOf("stage")}
          people={optionsOf("owner")}
        />
      </section>

      <section className="mt-4 rounded-panel border border-hairline bg-bg p-5 text-sm">
        <h2 className="text-base font-semibold text-text">What they need</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-3">
          {need.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold text-muted">{label}</dt>
              <dd className="text-text">{value}</dd>
            </div>
          ))}
          <div className="sm:col-span-3">
            <dt className="text-xs font-semibold text-muted">Requirements, in their words</dt>
            <dd className="whitespace-pre-line text-text">{lead.requirements}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2
          className="text-lg font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          Shortlist
        </h2>
        <Link
          href={adminCandidatePath(leadId, NEW_CANDIDATE)}
          className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-4 py-2 text-sm font-semibold text-bg"
        >
          Add a candidate
        </Link>
      </div>

      <p className="mt-2 text-sm text-muted">
        Ready to send needs all four: available yes, a total price, a short-stay licence
        status, and at least one photo link.
      </p>

      {shortlist.candidates.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          Nothing on the shortlist yet.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {shortlist.candidates.map((candidate) => {
            const missing = missingForReady(candidate);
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

                {candidate.rejected_reason ? (
                  <p className="mt-2 text-xs text-deep-red">
                    Rejected: {candidate.rejected_reason}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-10">
        <h2
          className="text-lg font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          Top five to ask about
        </h2>
        <p className="mt-2 text-sm text-muted">
          Suggested from the whole portfolio, the pool and the houses on agentsiam.com, in four
          steps: availability, price, bedrooms, location. Green fits, gold is allowed but ranked
          lower, red keeps a house out. These are suggestions; the shortlist above is the
          decision, and a house already on it does not take a place here. Nothing here sends
          anything: copy the message, send it from your own LINE, Facebook or email, then record
          it.
          {requirement.fromForm
            ? ""
            : " This lead was entered by hand, so the message is built from the lead row alone."}
        </p>
        {ranking.budget.total === null ? (
          <p className="mt-3 rounded-panel border border-hairline bg-wash-gold p-4 text-sm text-deep-gold">
            Price is not ranked for this lead: {ranking.budget.reason}.
          </p>
        ) : null}
        {requirement.repeatOf ? (
          <p className="mt-3 rounded-panel border border-hairline bg-wash-gold p-4 text-sm text-deep-gold">
            Repeat of {requirement.repeatOf}. An owner already asked for the earlier lead is
            marked below; ask them only once.
          </p>
        ) : null}
        {poolProblem.map((line) => (
          <p
            key={line}
            className="mt-3 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red"
          >
            {line}
          </p>
        ))}
        {ranking.top.length === 0 ? (
          <p className="mt-4 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
            Nothing left to suggest: every house in the portfolio is on the shortlist already
            {refused.size > 0 ? ", or kept out by the blocked check above" : ""}.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {ranking.top.map((pick, index) => {
              if (pick.house.source === "site") {
                return (
                  <SiteHouseCard
                    key={pick.house.key}
                    house={pick.house.site}
                    pick={pick}
                    rank={index + 1}
                  />
                );
              }
              const row = rowById.get(pick.house.key);
              if (!row) return null;
              return (
                <OwnerDeliveryRow
                  key={pick.house.key}
                  leadId={leadId}
                  consent={requirement.consent}
                  row={{
                    ...withSteps(row),
                    rank: index + 1,
                    photo: firstPhoto.get(pick.house.key)
                      ? poolPhotoUrl(pick.house.key, firstPhoto.get(pick.house.key) as string, 240)
                      : null,
                    nearMiss: pick.nearMiss ? missReasons(pick).join("; ") : undefined,
                  }}
                />
              );
            })}
          </ol>
        )}
        {alreadyShortlisted.length > 0 ? (
          <p className="mt-3 text-xs text-muted">
            On the shortlist already, so not counted in the five:{" "}
            {alreadyShortlisted.map((pick) => pick.house.name).join(", ")}.
          </p>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          Looking for a house that is not here? Open it from{" "}
          <Link href="/admin/properties" className="text-primary hover:underline">
            Property pool
          </Link>{" "}
          and add it with Add a candidate.
        </p>
      </div>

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

      <ActivityPanel id={leadId} entries={activity.entries} problem={activity.problem} more={activity.more} />

      <p className="mt-8 text-xs text-muted">
        <Link href={adminLeadPath(leadId)} className="text-primary hover:underline">
          Reload this lead
        </Link>{" "}
        to pick up a change someone else saved.
      </p>
    </>
  );
}
