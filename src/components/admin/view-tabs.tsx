import Link from "next/link";
import { LEAD_VIEWS, VIEW_PARAM, type LeadView } from "@/lib/admin/views";

/**
 * The views over a lead list, as a row of tabs with their counts. Each is a link, so a view
 * can be bookmarked or sent, and any filter already in the address is kept when the view
 * changes. A view with nothing in it is left out.
 */
export function ViewTabs({
  current,
  counts,
  params,
  opensOn = "all",
}: {
  current: LeadView;
  counts: Record<LeadView, number>;
  /** The page's other query parameters, kept on every tab. */
  params: Record<string, string>;
  /** The view the list opens on, which needs no place in the address. */
  opensOn?: LeadView;
}) {
  const hrefFor = (view: LeadView) => {
    const query = new URLSearchParams(params);
    if (view === opensOn) query.delete(VIEW_PARAM);
    else query.set(VIEW_PARAM, view);
    const text = query.toString();
    return text ? `?${text}` : "?";
  };
  return (
    <nav aria-label="Views" className="mt-3 max-w-full overflow-x-auto overscroll-x-contain">
      <ul className="flex items-center gap-1.5">
        {LEAD_VIEWS.filter((view) => counts[view.key] > 0 || view.key === current || view.key === opensOn).map((view) => {
          const active = view.key === current;
          return (
            <li key={view.key}>
              <Link
                href={hrefFor(view.key)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-150 ${
                  active ? "border-ink bg-ink text-bg" : "border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text"
                }`}
              >
                {view.label}
                <span className={active ? "text-bg" : "text-muted"}>{counts[view.key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
