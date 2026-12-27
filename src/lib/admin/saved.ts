/**
 * The query parameters a save leaves on the page it lands on, so that page can say the save
 * happened: without a word the person is left to assume. A saved record stays on its own page,
 * a new one opens it, and a queue goes on to the next. The ID is the whole message; nothing else travels.
 */
export const SAVED_PARAM = "saved";
export const ADDED_PARAM = "added";

/** Only an ID of one of the admin's own records is said back, never free text from the URL.
 * Four digits or more: after 9999 an ID grows a digit rather than wrapping. */
export const SAVED_ID = /^(G|L|P|C|CT|PT|RG|AV)-\d{4,}$/;

/**
 * What the rows route answers, with 400, to a save that would write only what the file already
 * holds. A screen that can send one, a board drawn before a colleague made the same move or a
 * form sent twice, takes it to mean there was nothing to save, not that the save failed. The
 * route says the same words, so keep the two together.
 */
export const NOTHING_CHANGED = "Nothing was changed, so nothing was saved.";

export function nothingChanged(status: number, body: { error?: string }): boolean {
  return status === 400 && body.error === NOTHING_CHANGED;
}
