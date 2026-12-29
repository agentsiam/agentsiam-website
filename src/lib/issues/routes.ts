/** The booking pages and the issue log. Paths only, so a client component can import them. */
export const ADMIN_BOOKINGS = "/admin/bookings";
export const ADMIN_ISSUES = "/admin/issues";
/** Guest Service's Today: what waits for a colleague about guests who have booked. */
export const ADMIN_GUESTS_TODAY = "/admin/guests";
export const ADMIN_API_ISSUES = "/api/admin/issues";
export const ADMIN_API_ISSUE_PHOTO = "/api/admin/issues/photo";

/** Where an issue's photographs live in the private store. **Not under `cleaning/`**, which is
 * swept after a month: an issue is kept for good. */
export const ISSUE_PHOTO_PREFIX = "issues/";

export function adminBookingPath(id: number): string {
  return `${ADMIN_BOOKINGS}/${id}`;
}

export function issuePhotoSrc(path: string): string {
  const inside = path.slice(ISSUE_PHOTO_PREFIX.length).split("/").map(encodeURIComponent).join("/");
  return `${ADMIN_API_ISSUE_PHOTO}/${inside}`;
}

export const MAX_ISSUE_TEXT = 1000;
export const MAX_ISSUE_PHOTOS = 6;
