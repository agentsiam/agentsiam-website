import Link from "next/link";
import { ADMIN_CLEANING, ADMIN_CLEANING_TEAM } from "@/lib/cleaning/routes";

/**
 * The two halves of the cleaning admin: the board, which is the work, and the team, which is
 * phones and PINs. Split because the daily screen was a device list with the urgent work
 * stacked above it, and the two are read at different times for different reasons.
 */
export function CleaningTabs({ current }: { current: "board" | "team" }) {
  const tabs = [
    { key: "board", href: ADMIN_CLEANING, label: "Board" },
    { key: "team", href: ADMIN_CLEANING_TEAM, label: "Team and phones" },
  ] as const;
  return (
    <nav aria-label="Cleaning" className="mt-3 flex gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
            tab.key === current
              ? "bg-ink text-bg"
              : "border border-hairline text-text hover:bg-surface"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function CleaningHeading() {
  // No size, weight or family here. src/app/admin/admin.css sets every h1 in the admin,
  // which is why it exists: eighteen pages each carried their own and had drifted apart.
  return <h1>Cleaning</h1>;
}
