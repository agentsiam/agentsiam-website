/**
 * The admin's own URLs, written once.
 *
 * Separate from src/proxy.ts on purpose: the proxy is bundled for the edge and is not a
 * module anything else should import from, and separate from src/lib/site.ts because these
 * routes are deliberately not in ROUTES. That list feeds the sitemap, so an admin URL that
 * appeared in it would be advertised to crawlers.
 */

export const ADMIN_ROOT = "/admin";
export const ADMIN_SIGN_IN = "/admin/sign-in";
export const ADMIN_BLOCKED = "/admin/blocked";
export const ADMIN_OWNERS = "/admin/owners";
export const ADMIN_PROPERTIES = "/admin/properties";
export const ADMIN_CLIENTS = "/admin/clients";
export const ADMIN_PARTNERS = "/admin/partners";
export const ADMIN_CONTACTS = "/admin/contacts";
export const ADMIN_REGISTRATIONS = "/admin/registrations";
export const ADMIN_REVIEWS = "/admin/reviews";
export const ADMIN_DRAFTS = "/admin/drafts";

/** The emails the site sends by itself: how each looks, and a test send to our own mailbox. */
export const ADMIN_EMAILS = "/admin/emails";

/** Who wrote on LINE or WhatsApp and is in no CRM record, to make a lead or set aside. */
export const ADMIN_ENQUIRIES = "/admin/enquiries";

/** Every open guest lead against every pool house: propose, check, or a few days later. */
export const ADMIN_MATCHING = "/admin/matching";

/** Everything due across the lead files, in the order to work it. */
export const ADMIN_TODAY = "/admin/today";

/** The owner pipeline as columns, one per stage. A static segment beside `[ownerId]`, which
 * no lead can collide with: an owner lead ID is always `L-` and four digits. */
export const ADMIN_OWNER_BOARD = "/admin/owners/board";

export function adminLeadPath(leadId: string): string {
  return `/admin/leads/${leadId}`;
}

export function adminCandidatePath(leadId: string, candidateId: string): string {
  return `/admin/leads/${leadId}/candidates/${candidateId}`;
}

/** The form for a candidate that does not exist yet. `new` is not a valid candidate id,
 * because ids come from a property name slug and this one is reserved. */
export const NEW_CANDIDATE = "new";

export function adminOwnerPath(ownerId: string): string {
  return `${ADMIN_OWNERS}/${ownerId}`;
}

export function adminPropertyPath(propertyId: string): string {
  return `${ADMIN_PROPERTIES}/${propertyId}`;
}

/** A pool photo through the admin's own route, at one of its three widths. */
export function poolPhotoUrl(propertyId: string, name: string, width: 240 | 640 | 1600): string {
  const query = new URLSearchParams({ property: propertyId, name, w: String(width) });
  return `/api/admin/pool-photo?${query.toString()}`;
}

export function adminContactPath(contactId: string): string {
  return `${ADMIN_CONTACTS}/${contactId}`;
}

export function adminPartnerPath(partnerId: string): string {
  return `${ADMIN_PARTNERS}/${partnerId}`;
}

export function adminRegistrationPath(registrationId: string): string {
  return `${ADMIN_REGISTRATIONS}/${registrationId}`;
}

export function adminClientPath(clientId: string): string {
  return `${ADMIN_CLIENTS}/${clientId}`;
}

/** The form for a row that does not exist yet. Shares the value of NEW_CANDIDATE because
 * both reserve the same word in a path, and neither `L-0001` nor a property-name slug can
 * ever be "new". */
export const NEW_RECORD = "new";
