import { proseDates } from "@/lib/admin/dates";

/** Past this many characters a next action shows its first line, with the rest a tap away: a
 * full one ran to six lines, and fourteen of them took two screens. */
const SHORT = 110;

/** A next action as a work list shows it: whole when short, else its first line and "more". */
export function NextAction({ text: raw }: { text: string }) {
  const text = proseDates(raw);
  if (text.length <= SHORT) return <p className="text-text">{text}</p>;
  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-text [&::-webkit-details-marker]:hidden">
        <span className="line-clamp-1 group-open:line-clamp-none">{text}</span>
        <span className="text-xs text-primary group-open:hidden">more</span>
      </summary>
    </details>
  );
}
