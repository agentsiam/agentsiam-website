import { createHmac, timingSafeEqual } from "node:crypto";
import type { PoolProperty } from "@/lib/admin/types";
import { sheetFileName } from "./sheet";

/**
 * The permanent address of a property's PDF: /pdf/<token>/<name>.pdf.
 *
 * Anyone holding the link can open it, so the token stands in for the CRM ID, which is never
 * public, and cannot be guessed from another house's link. It is an HMAC of the ID, so nothing is
 * stored; a new ADMIN_COOKIE_SECRET changes every link. The name is for the reader and is not
 * checked, so a link sent last month still opens after the property's details change.
 */
export const PDF_TOKEN = /^[0-9a-f]{24}$/;

function tokenOf(propertyId: string): string | null {
  const secret = process.env.ADMIN_COOKIE_SECRET ?? "";
  if (!secret) return null;
  return createHmac("sha256", secret).update(`property-pdf:${propertyId}`).digest("hex").slice(0, 24);
}

/** Null when no secret is set, which is also when nobody can sign in. */
export function pdfPath(row: PoolProperty): string | null {
  const token = tokenOf(row.property_id);
  return token ? `/pdf/${token}/${sheetFileName(row)}` : null;
}

export function rowOfToken(token: string, rows: PoolProperty[]): PoolProperty | null {
  if (!PDF_TOKEN.test(token)) return null;
  return (
    rows.find((row) => {
      const own = tokenOf(row.property_id);
      return own !== null && timingSafeEqual(Buffer.from(own), Buffer.from(token));
    }) ?? null
  );
}
