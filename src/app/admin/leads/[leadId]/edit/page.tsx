import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/admin/guard";
import { adminLeadPath } from "@/lib/admin/routes";
import { LEAD_ID } from "@/lib/admin/store";

/**
 * Where a renter lead's row used to be edited. The lead page holds the form now, as an owner
 * lead's page does, so this address only forwards there, carrying a queue with it, for links
 * made before the move.
 */

export const dynamic = "force-dynamic";

export default async function EditLeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ leadId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();
  const { leadId } = await params;
  if (!LEAD_ID.test(leadId)) notFound();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const one of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, one);
  }
  const rest = query.toString();
  redirect(rest ? `${adminLeadPath(leadId)}?${rest}` : adminLeadPath(leadId));
}
