import { createHmac, timingSafeEqual } from "node:crypto";
import type { PoolProperty } from "@/lib/admin/types";
import { sheetFileName } from "./sheet";

/**
 * The permanent addresses of a property's PDF: /pdf/<token>/<name>.pdf, one with its price and one
 * without. The two tokens are unrelated and the names the same, so whoever is sent the one without
 * a price can neither work out the other nor tell that there is one.
 *
 * Anyone holding the link can open it, so the token stands in for the CRM ID, which is never
 * public, and cannot be guessed from another house's link. It is an HMAC of the ID, so nothing is
 * stored; a new ADMIN_COOKIE_SECRET changes every link. The name is for the reader and is not
 * checked, so a link sent last month still opens after the property's details change.
 */
export const PDF_TOKEN = /^[0-9a-f]{24}$/;

function tokenOf(propertyId: string, priced: boolean): string | null {
  const secret = process.env.ADMIN_COOKIE_SECRET ?? "";
  if (!secret) return null;
  return createHmac("sha256", secret).update(`${priced ? "property-pdf" : "property-pdf-no-price"}:${propertyId}`).digest("hex").slice(0, 24);
}

/** Null when no secret is set, which is also when nobody can sign in. */
export function pdfPath(row: PoolProperty, { priced }: { priced: boolean }): string | null {
  const token = tokenOf(row.property_id, priced);
  return token ? `/pdf/${token}/${sheetFileName(row)}` : null;
}

/** The property a link opens, and whether it is the one with the price. */
export function rowOfToken(token: string, rows: PoolProperty[]): { row: PoolProperty; priced: boolean } | null {
  if (!PDF_TOKEN.test(token)) return null;
  for (const row of rows) {
    for (const priced of [true, false]) {
      const own = tokenOf(row.property_id, priced);
      if (own !== null && timingSafeEqual(Buffer.from(own), Buffer.from(token))) return { row, priced };
    }
  }
  return null;
}
