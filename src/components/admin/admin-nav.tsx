"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ADMIN_BLOCKED,
  ADMIN_CLIENTS,
  ADMIN_DRAFTS,
  ADMIN_ENQUIRIES,
  ADMIN_OWNERS,
  ADMIN_CONTACTS,
  ADMIN_MATCHING,
  ADMIN_PARTNERS,
  ADMIN_REGISTRATIONS,
  ADMIN_PROPERTIES,
  ADMIN_REVIEWS,
  ADMIN_ROOT,
  ADMIN_TODAY,
} from "@/lib/admin/routes";
import { ADMIN_BOOKINGS, ADMIN_GUESTS_TODAY, ADMIN_ISSUES } from "@/lib/issues/routes";
import { ADMIN_CLEANING, ADMIN_CLEANING_TEAM, ADMIN_CLEANING_TRANSFERS } from "@/lib/cleaning/routes";

/**
 * The admin's sections, as pill tabs with the current one filled in ink.
 *
 * **Two panels, and a page belongs to one of them.** Paul, 16/12/2026: the Lead CRM and the
 * Guest Service panel are separate, so each has the row to itself. The CRM has five tabs, the ones people
 * open most first, and a new
 * page gets none of its own: README, "Keeping the CRM small". Guest Service is everything from the confirmed booking on, and has a Today of its own. The
 * address decides the panel, so no URL changed and a link lands in the right one.
 *
 * A number beside a tab is work waiting there: on the CRM's Today, the new leads and what is overdue or due today, red
 * while anything is new or overdue; on Guest Service's, what its agent asks; on the others, what is waiting to be decided. The counts are read
 * from /api/admin/counts after the page has loaded, so a slow store never holds the page up,
 * and read again on moving between sections at most once every thirty seconds.
 *
 * The tabs sit in a row of their own under the logo at every width. On a phone that row
 * scrolls sideways rather than folding into a menu: one swipe shows every label, where a menu
 * would hide them behind a tap.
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
  /** People to sort. Optional, like `fresh`. */
  enquiries?: number | null;
  /** Open issues. Optional, like `fresh`. */
  issues?: number | null;
  /** What Guest Service Agent is waiting for, and whether any of it is urgent. Optional, like `fresh`. */
  guests?: number | null;
  guestsUrgent?: boolean;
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

type Panel = { key: "crm" | "guests"; label: string; home: string; sections: Section[] };

const CRM: Panel = {
  key: "crm",
  label: "Lead CRM",
  home: ADMIN_TODAY,
  sections: [
    {
      href: ADMIN_TODAY,
      label: "Today",
      // Enquiries and drafts have no tab: Today shows them while something waits there.
      match: (path) => [ADMIN_TODAY, ADMIN_ENQUIRIES, ADMIN_DRAFTS].some((page) => startsWith(page)(path)),
      badge: (counts) => {
        const parts = [
          { value: counts.enquiries ?? 0, says: "to sort", red: true },
          { value: counts.fresh ?? 0, says: "new", red: true },
          { value: counts.overdue ?? 0, says: "overdue", red: true },
          { value: counts.today ?? 0, says: "due today", red: false },
          { value: counts.drafts ?? 0, says: "drafts to send", red: false },
        ].filter((part) => part.value > 0);
        if (counts.overdue === null || counts.today === null || parts.length === 0) return null;
        return {
          value: parts.reduce((sum, part) => sum + part.value, 0),
          tone: parts.some((part) => part.red) ? "red" : "gold",
          says: parts.map((part) => `${part.value} ${part.says}`).join(", "),
        };
      },
    },
    {
      href: ADMIN_PROPERTIES,
      label: "Property pool",
      // The blocked operators are a link on the pool list.
      match: (path) => startsWith(ADMIN_PROPERTIES)(path) || startsWith(ADMIN_BLOCKED)(path),
    },
    {
      href: ADMIN_ROOT,
      label: "Guest leads",
      match: (path) => path === ADMIN_ROOT || path.startsWith(`${ADMIN_ROOT}/leads`),
    },
    { href: ADMIN_MATCHING, label: "Which house for whom", match: startsWith(ADMIN_MATCHING) },
    {
      href: ADMIN_OWNERS,
      label: "Owners and partners",
      // Partners, contacts and clients are the tabs at the top of the owners list, see PeopleTabs.
      match: (path) =>
        [ADMIN_OWNERS, ADMIN_PARTNERS, ADMIN_REGISTRATIONS, ADMIN_CONTACTS, ADMIN_CLIENTS].some((page) =>
          startsWith(page)(path),
        ),
      badge: (counts) => waitingBadge(counts.registrations, "registrations to pre-check"),
    },
  ],
};

const GUESTS: Panel = {
  key: "guests",
  label: "Guest Service",
  home: ADMIN_GUESTS_TODAY,
  sections: [
    {
      href: ADMIN_GUESTS_TODAY,
      label: "Today",
      match: startsWith(ADMIN_GUESTS_TODAY),
      badge: (counts) =>
        counts.guests
          ? { value: counts.guests, tone: counts.guestsUrgent ? "red" : "gold", says: `${counts.guests} for a guest` }
          : null,
    },
    {
      href: ADMIN_CLEANING,
      label: "Cleaning",
      // Everything under the board except the two screens with a tab of their own, so a person's
      // messages and a single job keep this tab marked.
      match: (path) =>
        startsWith(ADMIN_CLEANING)(path) &&
        !startsWith(ADMIN_CLEANING_TRANSFERS)(path) &&
        !startsWith(ADMIN_CLEANING_TEAM)(path),
    },
    {
      href: ADMIN_CLEANING_TRANSFERS,
      label: "Airport transfers",
      match: startsWith(ADMIN_CLEANING_TRANSFERS),
    },
    { href: ADMIN_BOOKINGS, label: "Bookings", match: startsWith(ADMIN_BOOKINGS) },
    {
      href: ADMIN_ISSUES,
      label: "Issues",
      match: startsWith(ADMIN_ISSUES),
      badge: (counts) => waitingBadge(counts.issues ?? null, "open issues"),
    },
    {
      href: ADMIN_REVIEWS,
      label: "Guest reviews",
      match: startsWith(ADMIN_REVIEWS),
      badge: (counts) => waitingBadge(counts.reviews, "reviews to decide"),
    },
    { href: ADMIN_CLEANING_TEAM, label: "Cleaning team", match: startsWith(ADMIN_CLEANING_TEAM) },
  ],
};

const PANELS = [CRM, GUESTS];

const panelOf = (path: string): Panel =>
  GUESTS.sections.some((section) => section.match(path)) ? GUESTS : CRM;

/** What is waiting in a whole panel, for the switch to it. Null when nothing is. */
function panelBadge(panel: Panel, counts: Counts): Badge | null {
  const badges = panel.sections
    .map((section) => section.badge?.(counts) ?? null)
    .filter((badge): badge is Badge => badge !== null);
  if (badges.length === 0) return null;
  return {
    value: badges.reduce((sum, badge) => sum + badge.value, 0),
    tone: badges.some((badge) => badge.tone === "red") ? "red" : "gold",
    says: badges.map((badge) => badge.says).join(", "),
  };
}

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

function useCounts(path: string): Counts | null {
  const [counts, setCounts] = useState<Counts | null>(lastCounts);
  useEffect(() => {
    listeners.add(setCounts);
    void readCounts();
    return () => {
      listeners.delete(setCounts);
    };
  }, [path]);
  return counts;
}

function Count({ badge }: { badge: Badge }) {
  return (
    <span
      className={`min-w-5 rounded-full px-1.5 text-center text-[0.76rem] font-semibold leading-5 ${BADGE_TONE[badge.tone]}`}
    >
      {badge.value}
      <span className="sr-only">, {badge.says}</span>
    </span>
  );
}

/** The switch between the two panels. The other panel carries its own count, so work waiting
 * there is not hidden by being on this side. */
export function PanelSwitch({ className = "" }: { className?: string }) {
  const path = usePathname() ?? "";
  const counts = useCounts(path);
  const current = panelOf(path);
  return (
    <nav aria-label="Admin panels" className={className}>
      <ul className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
        {PANELS.map((panel) => {
          const active = panel === current;
          const badge = !active && counts ? panelBadge(panel, counts) : null;
          return (
            <li key={panel.key} className="flex-1">
              <Link
                href={panel.home}
                aria-current={active ? "true" : undefined}
                title={badge ? badge.says : undefined}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-sm font-semibold transition-colors duration-150 ${
                  active ? "bg-bg text-text" : "text-muted hover:text-text"
                }`}
              >
                {panel.label}
                {badge ? <Count badge={badge} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AdminNav({ className = "" }: { className?: string }) {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLElement>(null);
  const counts = useCounts(path);
  const panel = panelOf(path);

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
    <nav ref={ref} aria-label={`${panel.label} sections`} className={className}>
      <ul className="flex items-center gap-1">
        {panel.sections.map((section) => {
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
                {badge ? <Count badge={badge} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
