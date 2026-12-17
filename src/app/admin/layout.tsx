import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import "../globals.css";
import "./admin.css";
import { Suspense } from "react";
import { AdminNav, PanelSwitch } from "@/components/admin/admin-nav";
import { CommandPalette, FindButton } from "@/components/admin/command-palette";
import { FocusRoom } from "@/components/admin/focus-room";
import { SavedNotice } from "@/components/admin/saved-notice";
import { SignOut } from "@/components/admin/sign-out";
import { Logo } from "@/components/logo";
import { currentSession } from "@/lib/admin/guard";
import { ADMIN_ROOT } from "@/lib/admin/routes";
import { storeDescription } from "@/lib/admin/store";

/**
 * The renter shortlist admin, and the second root layout in this app.
 *
 * The site's root layout sits at src/app/[locale]/layout.tsx because every public page is
 * localised. This subtree is a sibling of that one, so it is a root layout in its own
 * right and carries its own html and body. Navigating between the two is a full page load,
 * which is correct: they share no chrome, and nobody moves between them mid-task.
 *
 * Not localised, and no dictionary keys. Two people read this, both in English, so the
 * usual rule that anything a reader reads belongs in the three dictionaries does not buy
 * anything here: it would cost three translations of "Bedrooms" that nobody will read.
 *
 * Two of the six site faces, not all six. Poppins for headings and Plex Sans for
 * everything else, with the font family set explicitly rather than through the --font-body
 * token, because that token stacks Noto Thai and Noto SC behind the Latin faces and an
 * undefined custom property inside it would make the whole declaration invalid. A Thai
 * property name therefore renders in the system Thai face here. For an internal tool with
 * two readers that is the right trade against two more megabytes of webfont.
 */

// The same files the public layout loads, from src/fonts rather than from Google: see
// src/fonts/README.md. Two weights of Poppins here against the site's three, because this
// subtree has no hero headline to set in 800.
const poppins = localFont({
  variable: "--font-poppins",
  display: "swap",
  src: [
    { path: "../../fonts/poppins-latin-600.woff2", weight: "600", style: "normal" },
    { path: "../../fonts/poppins-latin-700.woff2", weight: "700", style: "normal" },
  ],
});

const plexSans = localFont({
  variable: "--font-plex-sans",
  display: "swap",
  src: [
    { path: "../../fonts/ibm-plex-sans-latin.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-latin.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-latin.woff2", weight: "600", style: "normal" },
  ],
});

/**
 * Not indexed, not followed, not cached by a search engine that asks.
 *
 * Deliberately not the shared NOINDEX constant in src/lib/site.ts: that one allows
 * following, which is right for a placeholder page and wrong here. Nothing about this
 * subtree should be crawled, and no link out of it should be either.
 */
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await currentSession();

  return (
    <html lang="en" className={`${poppins.variable} ${plexSans.variable}`}>
      <body
        className="admin-shell min-h-dvh bg-surface text-body antialiased"
        style={{ fontFamily: "var(--font-plex-sans), system-ui, sans-serif" }}
      >
        <header className="sticky top-0 z-30 border-b border-hairline bg-bg/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
            <Link href={ADMIN_ROOT} className="flex shrink-0 items-center gap-2.5 text-text">
              <Logo className="h-[15px] w-auto" />
              <span className="rounded-full bg-wash-gold px-2 py-0.5 text-[0.76rem] font-semibold tracking-wide text-deep-gold">
                Admin
              </span>
            </Link>
            {session ? (
              <>
                <PanelSwitch className="hidden sm:block" />
                <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
                  <FindButton />
                  {/* The initial is the first thing to go on a phone, where Find and Sign out
                      need the width more than a reminder of who is signed in. */}
                  <span className="hidden items-center gap-2 text-sm text-text sm:flex">
                    <span
                      aria-hidden
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold uppercase text-text"
                    >
                      {session.who.charAt(0)}
                    </span>
                    <span className="hidden capitalize sm:inline">{session.who}</span>
                  </span>
                  <SignOut />
                </div>
              </>
            ) : null}
          </div>
          {/* On a phone the switch between the two panels has its own row: the logo, Find and
              Sign out leave no room for it. */}
          {session ? (
            <div className="px-4 pb-2 sm:hidden">
              <PanelSwitch />
            </div>
          ) : null}
          {/* The tabs have a row of their own at every width, one panel's at a time. The row is
              `relative` so a count's hidden words for a screen reader scroll with it: without
              that they escape the row and widen the whole page on a phone. */}
          {session ? (
            <div className="border-t border-hairline">
              <AdminNav className="relative mx-auto max-w-[1240px] overflow-x-auto overscroll-x-contain px-4 py-2 sm:px-6" />
            </div>
          ) : null}
        </header>

        <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 sm:py-10">{children}</main>

        {/* Reads the address, so it waits in its own boundary rather than holding up the page. */}
        {session ? (
          <>
            <Suspense fallback={null}>
              <SavedNotice />
            </Suspense>
            <CommandPalette />
            <FocusRoom />
          </>
        ) : null}

        {session ? (
          <footer className="mx-auto max-w-[1240px] px-4 pb-10 sm:px-6">
            <p className="border-t border-hairline pt-5 text-xs text-muted">
              Changes land in {storeDescription()}. Nothing here is public, indexed or in the
              sitemap.
            </p>
          </footer>
        ) : null}
      </body>
    </html>
  );
}
