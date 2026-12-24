/**
 * Finding a record by what you remember of it: its ID or part of its name.
 *
 * The admin's records number in the dozens, not the thousands, so the palette asks the server
 * for every record's ID, name and one line about it once, and filters in the browser as you
 * type. No contact details travel: the index carries what a list page already shows and
 * nothing a list page hides. Pure, so the ranking can be checked without a server.
 */

export type SearchKind = "renter" | "owner" | "contact" | "property" | "client" | "partner" | "registration" | "action";

export type SearchEntry = {
  kind: SearchKind;
  /** The record's ID, or empty for an action. */
  id: string;
  label: string;
  /** One line under the label: the stage, the area, whatever tells two Somchais apart. */
  sub: string;
  href: string;
};

export const KIND_WORD: Record<SearchKind, string> = {
  renter: "Guest lead",
  owner: "Owner lead",
  contact: "Contact",
  property: "Pool property",
  client: "Owner client",
  partner: "Partner",
  registration: "Registration",
  action: "Go to",
};

/** Lower case, accents off and spacing squeezed, so "Sómchai  " finds "somchai". Thai has no
 * case and its marks are part of the word, so it is left as it is written. */
export function foldForSearch(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** An ID without its hyphen, the way it is often typed: "L0003" for L-0003. */
const unhyphened = (text: string) => text.replace(/-/g, "");

/**
 * The entries that match, best first: an exact ID, then an ID or a name that starts with what
 * was typed, then a word in the name that does, then anything containing it. Every word typed
 * has to match somewhere, so "pun eng" finds "Tanat Pun, engaged". An ID matches with or
 * without its hyphen, so "L0003" finds L-0003. Ties keep the index's order.
 */
export function rankEntries(entries: SearchEntry[], query: string, limit = 12): SearchEntry[] {
  const q = foldForSearch(query);
  if (!q) return [];
  const words = q.split(" ");
  const scored: { entry: SearchEntry; score: number; index: number }[] = [];
  entries.forEach((entry, index) => {
    const id = entry.id.toLowerCase();
    const label = foldForSearch(entry.label);
    const haystack = `${id} ${unhyphened(id)} ${label} ${foldForSearch(entry.sub)} ${foldForSearch(KIND_WORD[entry.kind])}`;
    if (!words.every((word) => haystack.includes(word))) return;
    let score = 0;
    if (id && (id === q || unhyphened(id) === unhyphened(q))) score = 100;
    else if (id && (id.startsWith(q) || unhyphened(id).startsWith(unhyphened(q)))) score = 80;
    else if (label.startsWith(q)) score = 60;
    else if (label.split(" ").some((word) => word.startsWith(words[0]))) score = 40;
    else if (label.includes(words[0])) score = 20;
    if (entry.kind === "action") score -= 5;
    scored.push({ entry, score, index });
  });
  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.entry);
}
