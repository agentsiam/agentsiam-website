import type { PropertyStatus, StatusLine } from "@/lib/admin/property-status";

const WASH: Record<StatusLine["state"], string> = {
  done: "bg-surface-2 text-muted",
  ready: "bg-wash-green text-deep-green",
  missing: "bg-wash-gold text-deep-gold",
};

const WORD: Record<StatusLine["state"], string> = { done: "Done", ready: "Ready", missing: "Missing" };

/** Nothing missing but something still to look at is neither ready nor done, and nor is a PDF that
 * opens only without its price. */
function badge(line: StatusLine): { word: string; wash: string } {
  if (line.state !== "missing" && line.toCheck.length > 0) return { word: "To check", wash: WASH.missing };
  if (line.priceNeeds) return { word: "Partly", wash: WASH.missing };
  return { word: WORD[line.state], wash: WASH[line.state] };
}

/** Where a property stands on its four outputs, as Sales Support Agent posts it in Buzz. */
export function PropertyStatusPanel({ status }: { status: PropertyStatus | null }) {
  return (
    <section className="mt-5 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <h2 className="text-base font-semibold text-text">Status</h2>
      {status ? (
        <ol className="mt-3 space-y-3">
          {status.lines.map((line) => (
            <li key={line.output} className="flex flex-col gap-1">
              <span className="flex shrink-0 items-start gap-2">
                <span className="w-20 shrink-0 whitespace-nowrap">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge(line).wash}`}>
                    {badge(line).word}
                  </span>
                </span>
                <span className="font-semibold text-text">{line.label}</span>
              </span>
              {line.says === "done" ? null : (
                <span className="text-muted">{line.says.charAt(0).toUpperCase() + line.says.slice(1)}</span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-muted">
          The status could not be worked out, because a file it reads did not load. Reload the page to try again.
        </p>
      )}
    </section>
  );
}
