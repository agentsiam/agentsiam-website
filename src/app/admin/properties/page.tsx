import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { AvailabilityBar, AvailabilityBarHead, AvailabilityBarKey } from "@/components/admin/availability-bar";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { areaBySlug } from "@/lib/areas";
import { periodsOf, type AvailabilityEntry } from "@/lib/admin/availability";
import { closedWords, isClosedHouse } from "@/lib/admin/pool-state";
import { proseDates } from "@/lib/admin/dates";
import { ownerFacingName, ownerNameOf } from "@/lib/admin/owner-delivery";
import { ADMIN_BLOCKED, adminPropertyPath } from "@/lib/admin/routes";
import { PROPERTY } from "@/lib/admin/records";
import { readAvailability, readProperties, storeProblem } from "@/lib/admin/store";
import { today, type PoolProperty } from "@/lib/admin/types";

/**
 * The property pool: every row of property-pool.csv.
 *
 * These are properties AgentSiam does not manage, found while sourcing for guest leads and
 * kept after a lead closes, so the next renter starts from what is already known.
 */

export const dynamic = "force-dynamic";

/** The query parameter that brings closed houses back into the list. */
const CLOSED_PARAM = "closed";

/** Long text in a cell, held to two lines with the whole of it on hover and on the house page. */
function Clamp({ text }: { text: string }) {
  if (!text.trim()) return <span className="text-muted">not set</span>;
  return (
    <span className="line-clamp-2" title={text}>
      {text}
    </span>
  );
}

/** The owner's own price, before our fee: by the month, by the night, or the advert's words where
 * nobody has asked the owner yet, marked so it is not taken for a quote. */
function Price({ row }: { row: Record<string, string> }) {
  const figure = (value: string) => (/^\d+$/.test(value) ? Number(value).toLocaleString("en-GB") : value);
  if (row.monthly_short_let_thb?.trim()) return <span>{figure(row.monthly_short_let_thb.trim())} a month</span>;
  if (row.nightly_from_thb?.trim()) return <span>{figure(row.nightly_from_thb.trim())} a night</span>;
  const advert = [row.monthly_rate_thb, row.nightly_rate_thb].map((value) => (value ?? "").trim()).find((value) => /\d/.test(value) && !/^unknown/i.test(value));
  if (!advert) return <span className="text-muted">ask the owner</span>;
  return (
    <span className="line-clamp-2 text-xs text-muted" title={advert}>
      Advert: {proseDates(advert)}
    </span>
  );
}

export default async function PropertiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const params = await searchParams;
  const active: Record<string, string> = {};
  for (const { key } of PROPERTY.filters ?? []) {
    const value = params[key];
    if (typeof value === "string" && value) active[key] = value;
  }
  const showClosed = params[CLOSED_PARAM] === "show";

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let properties: PoolProperty[];
  try {
    properties = await readProperties();
  } catch (error) {
    return (
      <Problem>
        {error instanceof Error ? error.message : `Could not read ${PROPERTY.file}.`}
      </Problem>
    );
  }

  // Soft: answers that cannot be read are said in the column, and the list still opens.
  const answers: AvailabilityEntry[] | null = await readAvailability().catch(() => null);
  const day = today();

  const all = properties as unknown as Record<string, string>[];
  const closed = all.filter(isClosedHouse).length;
  const rows = showClosed ? all : all.filter((row) => !isClosedHouse(row));
  const keep: Record<string, string> = showClosed ? { [CLOSED_PARAM]: "show" } : {};
  const switchQuery = new URLSearchParams(active);
  if (!showClosed) switchQuery.set(CLOSED_PARAM, "show");

  return (
    <RecordList
      spec={PROPERTY}
      title="Property pool"
      rows={rows}
      total={all.length}
      keep={keep}
      tabs={
        <div className="w-full">
          {closed > 0 ? (
            <p className="mt-3 text-xs text-muted">
              {showClosed
                ? `Showing the ${closed} closed ${closed === 1 ? "house" : "houses"}. `
                : `${closed} closed ${closed === 1 ? "house is" : "houses are"} hidden. `}
              <Link href={`?${switchQuery.toString()}`} className="font-semibold text-primary hover:underline">
                {showClosed ? "Hide closed" : "Show closed"}
              </Link>
            </p>
          ) : null}
          <AvailabilityBarKey />
        </div>
      }
      extraColumns={[
        {
          label: "Availability",
          head: <AvailabilityBarHead today={day} />,
          render: (row) =>
            isClosedHouse(row) ? (
              <span className="text-muted">closed</span>
            ) : answers ? (
              <AvailabilityBar periods={periodsOf(answers, row.property_id, day)} today={day} />
            ) : (
              <span className="text-deep-red">The availability answers could not be read.</span>
            ),
        },
      ]}
      pathFor={adminPropertyPath}
      headerLinks={
        <Link href={ADMIN_BLOCKED} className="text-sm text-primary hover:underline">
          Blocked operators
        </Link>
      }
      active={active}
      blurb="Start here for a new guest lead: area, size, price, then the dates."
      optionLabel={(key, value) => (key === "area_key" ? (areaBySlug(value)?.name ?? value) : value)}
      cellFor={{
        // AgentSiam's name, and under it the owner's name for the house when that is a different
        // one, then the latest note. What the pool adds in brackets stays on the house page.
        name: (row) => {
          const ours = ownerFacingName(row.name) || row.name;
          const note = proseDates(isClosedHouse(row) ? closedWords(row.status) : row.status).trim();
          const theirs = ownerNameOf(row as unknown as { name: string; owner_property_name?: string });
          return (
            <span className="block min-w-52">
              <Clamp text={ours} />
              {theirs && theirs !== ours ? (
                <span className="block text-xs text-muted">Owner calls it {theirs}</span>
              ) : null}
              {note ? (
                <span className="line-clamp-1 text-xs text-muted" title={note}>
                  {note}
                </span>
              ) : null}
            </span>
          );
        },
        area: (row) => <Clamp text={areaBySlug(row.area_key)?.name ?? row.area} />,
        bedrooms: (row) => (
          <>
            {row.bedrooms ? (/^\d+$/.test(row.bedrooms) ? `${row.bedrooms} bed` : row.bedrooms) : <span className="text-muted">beds not set</span>}
            <span className="block text-xs text-muted">{row.property_type}</span>
          </>
        ),
        monthly_short_let_thb: (row) => <Price row={row} />,
      }}
    />
  );
}
