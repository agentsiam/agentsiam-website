"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  ADMIN_BLOCKED,
  ADMIN_CLIENTS,
  ADMIN_DRAFTS,
  ADMIN_OWNERS,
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
 * On a phone the same tabs scroll sideways under the logo rather than folding into a menu:
 * ten short labels, and one swipe shows them all, where a menu would hide them behind a tap.
 */

type Section = { href: string; label: string; match: (path: string) => boolean };

const startsWith = (prefix: string) => (path: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

const GROUPS: Section[][] = [
  [
    { href: ADMIN_TODAY, label: "Today", match: startsWith(ADMIN_TODAY) },
    {
      href: ADMIN_ROOT,
      label: "Renter leads",
      match: (path) => path === ADMIN_ROOT || path.startsWith(`${ADMIN_ROOT}/leads`),
    },
    { href: ADMIN_OWNERS, label: "Owner leads", match: startsWith(ADMIN_OWNERS) },
    { href: ADMIN_PROPERTIES, label: "Property pool", match: startsWith(ADMIN_PROPERTIES) },
    { href: ADMIN_CLIENTS, label: "Clients", match: startsWith(ADMIN_CLIENTS) },
    {
      href: ADMIN_PARTNERS,
      label: "Partners",
      match: (path) => startsWith(ADMIN_PARTNERS)(path) || startsWith(ADMIN_REGISTRATIONS)(path),
    },
    { href: ADMIN_DRAFTS, label: "Follow-ups", match: startsWith(ADMIN_DRAFTS) },
  ],
  [
    { href: ADMIN_REVIEWS, label: "Guest reviews", match: startsWith(ADMIN_REVIEWS) },
    { href: ADMIN_CLEANING, label: "Cleaning", match: startsWith(ADMIN_CLEANING) },
    { href: ADMIN_BLOCKED, label: "Blocked operators", match: startsWith(ADMIN_BLOCKED) },
  ],
];

export function AdminNav({ className = "" }: { className?: string }) {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLElement>(null);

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
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      aria-current={active ? "page" : undefined}
                      className={`block whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                        active ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-text"
                      }`}
                    >
                      {section.label}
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
