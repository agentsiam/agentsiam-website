/**
 * The query parameters a save leaves on the page it lands on, so that page can say the save
 * happened: the form navigates away on success, and without a word the person is left to
 * assume. The ID is the whole message; nothing else travels.
 */
export const SAVED_PARAM = "saved";
export const ADDED_PARAM = "added";

/** Only an ID of one of the admin's own records is said back, never free text from the URL.
 * Four digits or more: after 9999 an ID grows a digit rather than wrapping. */
export const SAVED_ID = /^(G|L|P|C|PT|RG)-\d{4,}$/;
