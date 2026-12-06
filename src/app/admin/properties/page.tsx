import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RecordList } from "@/components/admin/record-list";
import { areaBySlug } from "@/lib/areas";
import { proseDates } from "@/lib/admin/dates";
import { ownerFacingName } from "@/lib/admin/owner-delivery";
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

  return (
    <RecordList
      spec={PROPERTY}
      rows={properties as unknown as Record<string, string>[]}
      pathFor={adminPropertyPath}
      active={active}
      blurb="Kept after a lead closes, so the next renter lead starts from what we already know. Each row is the short version: the house page holds the full name, address, licence and notes."
      optionLabel={(key, value) => (key === "area_key" ? (areaBySlug(value)?.name ?? value) : value)}
      cellFor={{
        // The name its owner knows it by: what the pool adds in brackets stays on the house page.
        name: (row) => <Clamp text={ownerFacingName(row.name) || row.name} />,
        area: (row) => <Clamp text={areaBySlug(row.area_key)?.name ?? row.area} />,
        property_type: (row) => <Clamp text={row.property_type} />,
        bedrooms: (row) => <Clamp text={row.bedrooms} />,
        status: (row) => <Clamp text={proseDates(row.status)} />,
      }}
    />
  );
}
