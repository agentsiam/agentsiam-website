import type { Issue } from "./issues";

/**
 * Last month's issues as one line of text, for the monthly KPI count in #general.
 *
 * Only what the count needs: house, day logged, what, where, open or closed. Never the cost, the
 * photos, who logged it or the booking (Paul, 01/01/2027). Months and days are Chiang Mai's.
 */
const MAX_WHAT = 200;
const MAX_LINES = 30;

const chiangMaiDay = (at: Date) => new Date(at.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

/** One line, with nothing Buzz could read as a tag or a template. */
const plain = (value: string) => value.replace(/[@{}]/g, " ").replace(/\s+/g, " ").trim();

export function lastMonthsIssues(issues: Issue[], now: Date, houseName: (property: number) => string): string {
  const [year, month] = chiangMaiDay(now).split("-").map(Number);
  const wanted = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
  const label = `${wanted.slice(5)}/${wanted.slice(0, 4)}`;
  const found = issues
    .map((issue) => ({ issue, day: chiangMaiDay(new Date(issue.at)) }))
    .filter(({ day }) => day.startsWith(wanted))
    .sort((a, b) => a.day.localeCompare(b.day));
  if (!found.length) return `Issues page, ${label}: nothing logged.`;

  const lines = found.slice(0, MAX_LINES).map(({ issue, day }, index) => {
    const what = plain(issue.what);
    const where = plain(issue.where);
    return [
      `(${index + 1}) ${plain(houseName(issue.property))}`,
      `logged ${day.split("-").reverse().join("/")}`,
      what.length > MAX_WHAT ? `${what.slice(0, MAX_WHAT)}...` : what,
      ...(where ? [where] : []),
      issue.closedAt ? "closed" : "open",
    ].join(", ");
  });
  const more = found.length > MAX_LINES ? ` And ${found.length - MAX_LINES} more, not shown.` : "";
  return `Issues page, ${label}, ${found.length} logged: ${lines.join("; ")}.${more}`;
}
