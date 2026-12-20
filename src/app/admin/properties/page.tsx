import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { areaBySlug } from "@/lib/areas";
import { proseDates } from "@/lib/admin/dates";
import { ownerFacingName, ownerNameOf } from "@/lib/admin/owner-delivery";
import { adminPropertyPath } from "@/lib/admin/routes";
import { PROPERTY } from "@/lib/admin/records";
import { readProperties, storeProblem } from "@/lib/admin/store";
import type { PoolProperty } from "@/lib/admin/types";

/**
 * The property pool: every row of property-pool.csv.
 *
 * These are properties AgentSiam does not manage, found while sourcing for renter leads and
 * kept after a lead closes, so the next renter starts from what is already known.
 */

export const dynamic = "force-dynamic";

/** The query parameter that brings eliminated houses back into the list. */
const ELIMINATED_PARAM = "eliminated";

/** A house ruled out for good: its status starts with "eliminated". The row stays in the file,
 * because renter leads and shortlists point at it, but the list leaves it out unless asked. */
function isEliminated(row: Record<string, string>): boolean {
  return (row.status ?? "").trim().toLowerCase().startsWith("eliminated");
}

/** Long text in a cell, held to two lines with the whole of it on hover and on the house page. */
function Clamp({ text }: { text: string }) {
  if (!text.trim()) return <span className="text-muted">not set</span>;
  return (
    <span className="line-clamp-2" title={text}>
      {text}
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
  const showEliminated = params[ELIMINATED_PARAM] === "show";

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

  const all = properties as unknown as Record<string, string>[];
  const eliminated = all.filter(isEliminated).length;
  const rows = showEliminated ? all : all.filter((row) => !isEliminated(row));
  const keep: Record<string, string> = showEliminated ? { [ELIMINATED_PARAM]: "show" } : {};
  const switchQuery = new URLSearchParams(active);
  if (!showEliminated) switchQuery.set(ELIMINATED_PARAM, "show");

  return (
    <RecordList
      spec={PROPERTY}
      rows={rows}
      total={all.length}
      keep={keep}
      tabs={
        eliminated > 0 ? (
          <p className="mt-3 text-xs text-muted">
            {showEliminated
              ? `Showing the ${eliminated} eliminated ${eliminated === 1 ? "house" : "houses"}. `
              : `${eliminated} eliminated ${eliminated === 1 ? "house is" : "houses are"} hidden. `}
            <Link href={`?${switchQuery.toString()}`} className="font-semibold text-primary hover:underline">
              {showEliminated ? "Hide eliminated" : "Show eliminated"}
            </Link>
          </p>
        ) : null
      }
      pathFor={adminPropertyPath}
      active={active}
      blurb="Kept after a lead closes, so the next renter lead starts from what we already know. Each row is the short version: the house page holds the full name, address, licence and notes."
      optionLabel={(key, value) => (key === "area_key" ? (areaBySlug(value)?.name ?? value) : value)}
      cellFor={{
        // AgentSiam's name, and under it the owner's name for the house when that is a different
        // one. What the pool adds in brackets stays on the house page.
        name: (row) => {
          const ours = ownerFacingName(row.name) || row.name;
          const theirs = ownerNameOf(row as unknown as { name: string; owner_property_name?: string });
          return (
            <>
              <Clamp text={ours} />
              {theirs && theirs !== ours ? (
                <span className="block text-xs text-muted">Owner calls it {theirs}</span>
              ) : null}
            </>
          );
        },
        area: (row) => <Clamp text={areaBySlug(row.area_key)?.name ?? row.area} />,
        property_type: (row) => <Clamp text={row.property_type} />,
        bedrooms: (row) => <Clamp text={row.bedrooms} />,
        status: (row) => <Clamp text={proseDates(row.status)} />,
      }}
    />
  );
}
