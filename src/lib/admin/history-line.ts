import { proseDates } from "./dates";

/**
 * One history entry split for reading: its date, what happened, and who wrote it. An entry added
 * through the agent API or by hand can open with its own date again and name its writer twice;
 * both are shown once. The file is never changed, and an entry with no date is shown whole.
 */
export function historyLine(entry: string): { date: string; text: string; by: string } {
  const whole = proseDates(entry).trim();
  const dated = /^(\d{2}\/\d{2}\/\d{4})\s*:?\s*/.exec(whole);
  const date = dated ? dated[1] : "";
  let text = dated ? whole.slice(dated[0].length) : whole;
  if (date) text = text.replace(new RegExp(`^${date}\\s*:?\\s+`), "");
  const writers: string[] = [];
  let tail: RegExpExecArray | null;
  while ((tail = /\s*\(([^()]{1,60}) through the agent API\)\s*$/.exec(text))) {
    writers.unshift(tail[1].trim());
    text = text.slice(0, tail.index);
  }
  return { date, text: text || whole, by: [...new Set(writers)].join(", ") };
}
