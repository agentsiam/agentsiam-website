"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { carrySearch, contactTarget, type HouseSlugs } from "@/lib/contact-route";
import { LOCALES, LOCALE_LABEL, localePath, stripLocale, type Locale } from "@/i18n/config";

export type NavMenu = { label: string; href?: string; items?: { href: string; label: string }[] };

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={`size-3 transition-transform ${open ? "rotate-180" : ""}`}
    >
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Design system v1 header: menus on the left, the wordmark centred, language, icons and the
 * one call to action on the right. Dropdowns open on click and close on a click outside, on
 * Escape and on navigation. Below 900px the menus fold into one panel behind a menu button
 * on the left, so the wordmark stays centred on a phone too. Contact stays in the bar down
 * to 360px; on anything narrower it is in the panel.
 */
export function NavBar({
  locale,
  homeHref,
  homeLabel,
  mainNavLabel,
  languageLabel,
  closeLabel,
  menus,
  search,
  owners,
  contactLabel,
  houses,
}: {
  locale: Locale;
  homeHref: string;
  homeLabel: string;
  mainNavLabel: string;
  languageLabel: string;
  closeLabel: string;
  menus: NavMenu[];
  search: { href: string; label: string };
  owners: { href: string; label: string };
  contactLabel: string;
  houses: HouseSlugs;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const route = stripLocale(pathname ?? "/");
  const contactHref = localePath(locale, contactTarget(route, houses));
  const [open, setOpen] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  // Close everything when the page changes. Derived during render rather than in an
  // effect, so the menus never paint open on the page a click just led to.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(null);
    setPanel(false);
  }

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(null);
        setPanel(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // The search a visitor has made is in the address, which this component does not read while
  // rendering: useSearchParams here would take every page's header out of its static HTML.
  function onContact(event: ReactMouseEvent<HTMLAnchorElement>) {
    // A link to a form on this same page changes no path, so the menus are closed by hand.
    setOpen(null);
    setPanel(false);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const [path, hash] = contactHref.split("#");
    // Already at this page's form: the router does nothing for an address it is on, so a
    // reader who has scrolled away is brought back by hand.
    if (hash && window.location.hash === `#${hash}` && window.location.pathname === path) {
      const form = document.getElementById(hash);
      if (!form) return;
      event.preventDefault();
      form.scrollIntoView({ block: "start" });
      return;
    }
    // On /contact, reopen the question. The router drops a move that only removes the query
    // from a static page loaded with one; pushState is the documented way to do it, and
    // useSearchParams follows it.
    if (path === window.location.pathname && !hash) {
      event.preventDefault();
      if (window.location.search) window.history.pushState(null, "", path);
      window.scrollTo({ top: 0 });
      return;
    }
    const carried = carrySearch(contactHref, window.location.search);
    if (carried === contactHref) return;
    event.preventDefault();
    router.push(carried);
  }

  // On /contact the side they chose is in the address, so a change of language keeps it.
  function onLanguage(event: ReactMouseEvent<HTMLAnchorElement>, href: string) {
    if (route !== "/contact" || !window.location.search) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    router.push(href + window.location.search);
  }

  const iconLink = "hit inline-flex size-10 items-center justify-center rounded-full hover:bg-surface";

  // Drawn twice and shown once: beside the menu button on a phone, so the wordmark stays
  // centred between it and Contact, and on the right from 760px.
  const languageMenu = (side: "left-0" | "right-0") => (
    <div className="relative">
      <button
        type="button"
        aria-label={languageLabel}
        aria-expanded={open === "lang"}
        onClick={() => setOpen((v) => (v === "lang" ? null : "lang"))}
        className="hit inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold hover:bg-surface"
      >
        {LOCALE_LABEL[locale]}
        <Chevron open={open === "lang"} />
      </button>
      {open === "lang" ? (
        <ul className={`absolute ${side} top-full z-50 mt-2 min-w-[120px] rounded-[18px] bg-bg p-1.5 shadow-[0_12px_32px_rgba(49,33,10,0.14),0_1px_2px_rgba(49,33,10,0.08)]`}>
          {LOCALES.map((code) => (
            <li key={code}>
              <Link
                href={localePath(code, route)}
                onClick={(event) => onLanguage(event, localePath(code, route))}
                hrefLang={code}
                aria-current={code === locale ? "page" : undefined}
                className={`block rounded-[12px] px-3.5 py-2 text-[13px] font-semibold ${
                  code === locale ? "bg-sand" : "hover:bg-surface"
                }`}
              >
                {LOCALE_LABEL[code]}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );

  return (
    <nav
      ref={rootRef}
      aria-label={mainNavLabel}
      className="mx-auto grid min-h-[66px] max-w-(--container-chrome) grid-cols-[1fr_auto_1fr] items-center gap-2 px-5 min-[560px]:gap-4"
    >
      {/* Left: the menus, or the menu button below 900px. */}
      <div className="flex items-center">
        <button
          type="button"
          className={`${iconLink} min-[900px]:hidden`}
          aria-expanded={panel}
          aria-controls="nav-panel"
          aria-label={panel ? closeLabel : mainNavLabel}
          onClick={() => setPanel((v) => !v)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
            {panel ? (
              <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            )}
          </svg>
        </button>

        <div className="min-[760px]:hidden">{languageMenu("left-0")}</div>

        <ul className="hidden items-center gap-6 text-[14px] font-medium min-[900px]:flex">
          {menus.map((menu) =>
            menu.items ? (
              <li key={menu.label} className="relative">
                <button
                  type="button"
                  aria-expanded={open === menu.label}
                  onClick={() => setOpen((v) => (v === menu.label ? null : menu.label))}
                  className="hit inline-flex items-center gap-1.5 hover:text-text"
                >
                  {menu.label}
                  <Chevron open={open === menu.label} />
                </button>
                {open === menu.label ? (
                  <ul className="absolute left-0 top-full z-50 mt-3 min-w-[230px] rounded-[20px] bg-bg p-2 shadow-[0_12px_32px_rgba(49,33,10,0.14),0_1px_2px_rgba(49,33,10,0.08)]">
                    {menu.items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="block rounded-[14px] px-4 py-2.5 text-[14px] hover:bg-sand"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ) : (
              <li key={menu.label}>
                <Link href={menu.href ?? "#"} className="hit hover:underline hover:decoration-teal hover:underline-offset-4">
                  {menu.label}
                </Link>
              </li>
            ),
          )}
        </ul>
      </div>

      {/* Centre: the wordmark. */}
      <Link href={homeHref} aria-label={homeLabel} className="hit justify-self-center text-text">
        <Logo className="h-[17px] w-auto min-[560px]:h-[21px]" />
      </Link>

      {/* Right: language, icons, the one call to action. */}
      <div className="flex items-center justify-end gap-1">
        <div className="hidden min-[760px]:block">{languageMenu("right-0")}</div>
        <Link href={search.href} aria-label={search.label} className={`${iconLink} max-[759px]:hidden`}>
          <Icon name="search" className="size-5" />
        </Link>
        <Link href={owners.href} aria-label={owners.label} className={`${iconLink} max-[759px]:hidden`}>
          <Icon name="key" className="size-5" />
        </Link>
        <Link href={contactHref} onClick={onContact} className="pill-compact ml-1.5 whitespace-nowrap max-[359px]:hidden">
          {contactLabel}
        </Link>
      </div>

      {/* The phone panel: every menu, flattened. */}
      {panel ? (
        <div id="nav-panel" className="col-span-3 border-t border-hairline pb-5 pt-3 min-[900px]:hidden">
          {menus.map((menu) => (
            <div key={menu.label} className="py-2">
              {menu.items ? (
                <>
                  <p className="eyebrow px-1 py-1.5">{menu.label}</p>
                  <ul>
                    {menu.items.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} className="block rounded-[14px] px-3 py-2.5 text-[15px] hover:bg-sand">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <Link href={menu.href ?? "#"} className="block rounded-[14px] px-3 py-2.5 text-[15px] font-medium hover:bg-sand">
                  {menu.label}
                </Link>
              )}
            </div>
          ))}
          <div className="mt-2 flex flex-wrap gap-2.5 px-1">
            <Link href={contactHref} onClick={onContact} className="pill-compact">
              {contactLabel}
            </Link>
            <Link href={owners.href} className="pill-compact pill-compact-outline">
              {owners.label}
            </Link>
          </div>
        </div>
      ) : null}
    </nav>
  );
}
