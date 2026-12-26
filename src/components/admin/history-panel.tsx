import { historyLine } from "@/lib/admin/history-line";
import { historyEntries } from "@/lib/admin/types";

/** How many lines show before the rest are folded away. */
const SHOWN = 4;

/**
 * A lead's history, once on its page and newest first, because the last thing said is what the
 * next step follows from. The file keeps it newest last; only the reading order is turned round.
 */
export function HistoryPanel({ history }: { history: string }) {
  const lines = historyEntries(history).reverse().map(historyLine);
  const first = lines.slice(0, SHOWN);
  const rest = lines.slice(SHOWN);
  const list = (some: typeof lines) => (
    <ol className="divide-y divide-hairline">
      {some.map((line, index) => (
        <li key={`${index}-${line.text.slice(0, 24)}`} className="py-2.5 sm:flex sm:gap-4">
          <span className="block w-24 shrink-0 text-xs font-semibold text-muted sm:pt-0.5">{line.date}</span>
          {/* A line can carry a link with no space to break at, which would widen a phone's page. */}
          <span className="min-w-0 text-text wrap-anywhere">
            {line.text}
            {line.by ? <span className="text-xs text-muted"> ({line.by})</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
  return (
    <section id="history" className="scroll-mt-32 rounded-panel border border-hairline bg-bg p-5 text-sm">
      <h2>History</h2>
      {lines.length === 0 ? <p className="mt-2 text-muted">Nothing yet. Add the first line under Next step.</p> : null}
      <div className="mt-1">{list(first)}</div>
      {rest.length > 0 ? (
        <details className="border-t border-hairline pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-primary">
            {rest.length} older {rest.length === 1 ? "line" : "lines"}
          </summary>
          {list(rest)}
        </details>
      ) : null}
    </section>
  );
}
