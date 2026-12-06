"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ADMIN_BLOCKED,
  ADMIN_CLIENTS,
  ADMIN_DRAFTS,
  ADMIN_OWNERS,
  ADMIN_CONTACTS,
  ADMIN_PARTNERS,
  ADMIN_REGISTRATIONS,
  ADMIN_PROPERTIES,
  ADMIN_REVIEWS,
  ADMIN_ROOT,
  ADMIN_TODAY,
} from "@/lib/admin/routes";
import { ADMIN_CLEANING } from "@/lib/cleaning/routes";

/**
 * The admin's sections, as pill tabs with the current one filled in ink.
 *
 * Two groups with a hairline between them: the sales records first, opening with Today, then
 * in the order a lead moves through them (renter, owner, the houses we can offer, signed
 * clients) and the follow-ups the agent has drafted for them, then the day-to-day operations.
 * The page you are on is marked, which the old row of identical blue links never did.
 *
 * A number beside a tab is work waiting there: on Today, the new leads and what is overdue or due today, red
 * while anything is new or overdue; on the others, what is waiting to be decided. The counts are read
 * from /api/admin/counts after the page has loaded, so a slow store never holds the page up,
 * and read again on moving between sections at most once every thirty seconds.
 *
 * The tabs sit in a row of their own under the logo at every width. On a phone that row
 * scrolls sideways rather than folding into a menu: ten short labels, and one swipe shows them
 * all, where a menu would hide them behind a tap.
 */

type Counts = {
  /** Null when a lead file could not be read, so no number is shown rather than a wrong one. */
  /** New leads nobody has answered. Optional: a page served before the deploy may not send it. */
  fresh?: number | null;
  overdue: number | null;
  today: number | null;
  noStep: number | null;
  reviews: number | null;
  registrations: number | null;
  drafts: number | null;
};

type Badge = { value: number; tone: "red" | "gold"; says: string };

type Section = {
  href: string;
  label: string;
  match: (path: string) => boolean;
  badge?: (counts: Counts) => Badge | null;
};

const startsWith = (prefix: string) => (path: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

const waitingBadge = (value: number | null, says: string): Badge | null =>
  value ? { value, tone: "gold", says } : null;

const GROUPS: Section[][] = [
  [
    {
      href: ADMIN_TODAY,
      label: "Today",
      match: startsWith(ADMIN_TODAY),
      badge: (counts) => {
        if (counts.overdue === null || counts.today === null) return null;
        const fresh = counts.fresh ?? 0;
        const value = fresh + counts.overdue + counts.today;
        if (!value) return null;
        return {
          value,
          tone: fresh || counts.overdue ? "red" : "gold",
          says: `${fresh ? `${fresh} new, ` : ""}${counts.overdue} overdue, ${counts.today} due today`,
        };
      },
    },
    {
      href: ADMIN_ROOT,
      label: "Renter leads",
      match: (path) => path === ADMIN_ROOT || path.startsWith(`${ADMIN_ROOT}/leads`),
    },
    { href: ADMIN_OWNERS, label: "Owner leads", match: startsWith(ADMIN_OWNERS) },
    { href: ADMIN_CONTACTS, label: "Contacts", match: startsWith(ADMIN_CONTACTS) },
    { href: ADMIN_PROPERTIES, label: "Property pool", match: startsWith(ADMIN_PROPERTIES) },
    { href: ADMIN_CLIENTS, label: "Clients", match: startsWith(ADMIN_CLIENTS) },
    {
      href: ADMIN_PARTNERS,
      label: "Partners",
      match: (path) => startsWith(ADMIN_PARTNERS)(path) || startsWith(ADMIN_REGISTRATIONS)(path),
      badge: (counts) => waitingBadge(counts.registrations, "registrations to pre-check"),
    },
    {
      href: ADMIN_DRAFTS,
      label: "Follow-ups",
      match: startsWith(ADMIN_DRAFTS),
      badge: (counts) => waitingBadge(counts.drafts, "drafts waiting"),
    },
  ],
  [
    {
      href: ADMIN_REVIEWS,
      label: "Guest reviews",
      match: startsWith(ADMIN_REVIEWS),
      badge: (counts) => waitingBadge(counts.reviews, "reviews to decide"),
    },
    { href: ADMIN_CLEANING, label: "Cleaning", match: startsWith(ADMIN_CLEANING) },
    { href: ADMIN_BLOCKED, label: "Blocked operators", match: startsWith(ADMIN_BLOCKED) },
  ],
];

const BADGE_TONE: Record<Badge["tone"], string> = {
  red: "bg-wash-red text-deep-red",
  gold: "bg-wash-gold text-deep-gold",
};

/** Kept outside the component, so moving between sections does not ask again within 30 seconds. */
let lastRead = 0;
let lastCounts: Counts | null = null;
const listeners = new Set<(counts: Counts) => void>();

async function readCounts(): Promise<void> {
  if (Date.now() - lastRead < 30_000) {
    if (lastCounts) listeners.forEach((listener) => listener(lastCounts as Counts));
    return;
  }
  lastRead = Date.now();
  try {
    const response = await fetch("/api/admin/counts", { cache: "no-store" });
    if (!response.ok) return;
    lastCounts = (await response.json()) as Counts;
    listeners.forEach((listener) => listener(lastCounts as Counts));
  } catch {
    // A count that cannot be read is left off. The pages themselves say what is due.
  }
}

/**
 * Reads the counts again now, for a change saved without leaving the page. A quick reschedule
 * or a move on the board draws the page again where it stands, so the address does not change
 * and the badges, Today's among them, kept the old numbers until a section was opened more
 * than 30 seconds after they were last read.
 */
export function recount(): void {
  lastRead = 0;
  void readCounts();
}

export function AdminNav({ className = "" }: { className?: string }) {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLElement>(null);
  const [counts, setCounts] = useState<Counts | null>(lastCounts);

  useEffect(() => {
    listeners.add(setCounts);
    void readCounts();
    return () => {
      listeners.delete(setCounts);
    };
  }, [path]);

  // On a phone the row scrolls sideways, so the current tab can start off-screen. Bring it
  // into view without moving the page vertically.
  useEffect(() => {
    const nav = ref.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect();
    const tabBox = current.getBoundingClientRect();
    nav.scrollLeft += tabBox.left - navBox.left - (navBox.width - tabBox.width) / 2;
  }, [path]);

  return (
    <nav ref={ref} aria-label="Admin sections" className={className}>
      <ul className="flex items-center gap-1">
        {GROUPS.map((group, index) => (
          <li key={index} className="flex items-center gap-1">
            {index > 0 ? <span aria-hidden className="mx-2 h-5 w-px shrink-0 bg-hairline" /> : null}
            <ul className="flex items-center gap-1">
              {group.map((section) => {
                const active = section.match(path);
                const badge = counts && section.badge ? section.badge(counts) : null;
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      aria-current={active ? "page" : undefined}
                      title={badge ? badge.says : undefined}
                      className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                        active ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-text"
                      }`}
                    >
                      {section.label}
                      {badge ? (
                        <span
                          className={`min-w-5 rounded-full px-1.5 text-center text-[0.76rem] font-semibold leading-5 ${BADGE_TONE[badge.tone]}`}
                        >
                          {badge.value}
                          <span className="sr-only">, {badge.says}</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}
