"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  ADMIN_BLOCKED,
  ADMIN_CLIENTS,
  ADMIN_CONTACTS,
  ADMIN_DRAFTS,
  ADMIN_EMAILS,
  ADMIN_ENQUIRIES,
  ADMIN_OWNER_BOARD,
  ADMIN_OWNERS,
  ADMIN_PARTNERS,
  ADMIN_MATCHING,
  ADMIN_PROPERTIES,
  ADMIN_REGISTRATIONS,
  ADMIN_REVIEWS,
  ADMIN_ROOT,
  ADMIN_TODAY,
  NEW_RECORD,
} from "@/lib/admin/routes";
import { ADMIN_BOOKINGS, ADMIN_GUESTS_TODAY, ADMIN_ISSUES } from "@/lib/issues/routes";
import { ADMIN_CLEANING, ADMIN_CLEANING_TEAM, ADMIN_CLEANING_TRANSFERS } from "@/lib/cleaning/routes";
import { isCommand, isSlash } from "@/components/admin/keys";
import { KIND_WORD, rankEntries, type SearchEntry } from "@/lib/admin/search";

/**
 * Find anything in the admin from anywhere in it: Cmd+K or Ctrl+K, or "/" when you are not
 * typing in a field, or the Find button in the header.
 *
 * Type part of a name or an ID and the matching records come up, guest leads, owner leads,
 * pool houses, clients, partners and registrations together; the admin's own pages and "add"
 * forms come up the same way. Up and down move, Enter opens, Escape closes. With nothing
 * typed, it lists the pages.
 *
 * Every result is a real link, so a record with changes not saved still asks before it is
 * left, exactly as it does for a link on the page.
 */

export const OPEN_FIND_EVENT = "admin:find";

const page = (label: string, href: string, sub = ""): SearchEntry => ({ kind: "action", id: "", label, sub, href });

const PAGES: SearchEntry[] = [
  page("Today, leads", ADMIN_TODAY, "Every lead and partner due, in the order to work it"),
  page("Today, guests", ADMIN_GUESTS_TODAY, "What waits for a colleague about guests who have booked"),
  page("Enquiries to sort", ADMIN_ENQUIRIES, "Who wrote on LINE or WhatsApp and is not in the CRM"),
  page("Guest leads", ADMIN_ROOT),
  page("Owner leads", ADMIN_OWNERS),
  page("Owner pipeline board", ADMIN_OWNER_BOARD, "Owner leads in columns, one per stage"),
  page("Property pool", ADMIN_PROPERTIES),
  page("Which house for whom", ADMIN_MATCHING),
  page("Contacts", ADMIN_CONTACTS),
  page("Owner clients", ADMIN_CLIENTS),
  page("Partners", ADMIN_PARTNERS),
  page("Partner registrations", ADMIN_REGISTRATIONS),
  page("Drafts to send", ADMIN_DRAFTS, "Follow-ups the sales agent drafted"),
  page("Automatic emails", ADMIN_EMAILS, "How each one looks, a test send, and what did not go"),
  page("Guest reviews", ADMIN_REVIEWS),
  page("Cleaning", ADMIN_CLEANING),
  page("Airport transfers", ADMIN_CLEANING_TRANSFERS, "Flight, car and driver for each pickup and drop-off"),
  page("Bookings", ADMIN_BOOKINGS, "One page per stay: extras, cleans, transfers and issues"),
  page("Issues", ADMIN_ISSUES, "What went wrong, who is fixing it and what it cost"),
  page("Cleaning team", ADMIN_CLEANING_TEAM, "PINs, phones and links for the cleaning team"),
  page("Blocked operators", ADMIN_BLOCKED),
  page("Add a guest lead", `${ADMIN_ROOT}/leads/${NEW_RECORD}`),
  page("Add an owner lead", `${ADMIN_OWNERS}/${NEW_RECORD}`),
  page("Add a pool property", `${ADMIN_PROPERTIES}/${NEW_RECORD}`),
  page("Add a partner", `${ADMIN_PARTNERS}/${NEW_RECORD}`),
];

/** The records, read on the first opening and again when a minute old. Kept outside the
 * component so the palette opens on what it already has while a fresh copy is read. */
let cached: { entries: SearchEntry[]; problems: string[]; at: number } | null = null;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState(cached);
  const [failed, setFailed] = useState(false);
  const isOpen = useRef(false);
  const returnTo = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const listId = useId();

  function read() {
    if (cached && Date.now() - cached.at < 60_000) return;
    fetch("/api/admin/search", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body: { entries: SearchEntry[]; problems: string[] }) => {
        cached = { entries: body.entries, problems: body.problems, at: Date.now() };
        setRecords(cached);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }

  function show() {
    if (isOpen.current) return;
    isOpen.current = true;
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setActive(0);
    setOpen(true);
    read();
  }

  function hide(refocus = true) {
    if (!isOpen.current) return;
    isOpen.current = false;
    setOpen(false);
    const back = returnTo.current;
    if (refocus && back) window.requestAnimationFrame(() => back.focus());
  }

  // The shortcuts and the header button. Registered once; `show` and `hide` read the ref, not
  // the state, so the listener never acts on a stale idea of whether the palette is open.
  const handlers = useRef({ show, hide });
  useEffect(() => {
    handlers.current = { show, hide };
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // While Find is open the page behind it is out of reach. Tab stays in the box, the one
      // control the dialog has, and Escape closes it wherever focus has got to. Tab used to
      // walk out into the page behind, and Escape, heard only by the box, then did nothing.
      if (isOpen.current && event.key === "Escape") {
        event.preventDefault();
        handlers.current.hide();
        return;
      }
      if (isOpen.current && event.key === "Tab") {
        event.preventDefault();
        box.current?.focus();
        return;
      }
      if (isCommand(event, "k")) {
        event.preventDefault();
        if (isOpen.current) handlers.current.hide();
        else handlers.current.show();
        return;
      }
      if (isSlash(event) && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target)) {
        event.preventDefault();
        handlers.current.show();
      }
    }
    function onOpen() {
      handlers.current.show();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_FIND_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_FIND_EVENT, onOpen);
    };
  }, []);

  if (!open) return null;

  const typed = query.trim();
  const results = typed ? rankEntries([...(records?.entries ?? []), ...PAGES], typed) : PAGES;
  const current = Math.min(active, Math.max(results.length - 1, 0));
  const optionId = (index: number) => `${listId}-option-${index}`;

  function moveTo(index: number) {
    setActive(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  }

  function onInputKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(Math.min(current + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      document.getElementById(optionId(current))?.click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      hide();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) hide();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Find a record or a page"
        className="w-full max-w-xl overflow-hidden rounded-panel border border-hairline bg-bg shadow-lg"
      >
        <input
          ref={box}
          // The dialog is drawn only while open, so this focuses it as it opens.
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={results.length > 0 ? optionId(current) : undefined}
          aria-label="Find a record or a page"
          placeholder="A name, an ID such as L-0003, or a page"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKey}
          className="w-full border-b border-hairline bg-bg px-4 py-3.5 text-base text-text outline-none placeholder:text-muted"
        />
        <div id={listId} role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto py-1.5">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">
              {records ? `Nothing matches "${typed}".` : "Reading the records."}
            </p>
          ) : (
            results.map((entry, index) => (
              <Link
                key={`${entry.kind}-${entry.id || entry.href}`}
                id={optionId(index)}
                href={entry.href}
                role="option"
                aria-selected={index === current}
                tabIndex={-1}
                onClick={() => hide(false)}
                onMouseMove={() => {
                  if (index !== current) setActive(index);
                }}
                className={`flex items-baseline gap-3 px-4 py-2 text-sm ${index === current ? "bg-surface-2" : ""}`}
              >
                <span className="w-24 shrink-0 text-[0.76rem] font-semibold text-muted">{KIND_WORD[entry.kind]}</span>
                <span className="min-w-0 flex-1">
                  {entry.id ? <span className="font-semibold text-primary">{entry.id} </span> : null}
                  <span className="text-text">{entry.label || <span className="text-muted">no name</span>}</span>
                  {entry.sub ? <span className="block truncate text-xs text-muted">{entry.sub}</span> : null}
                </span>
              </Link>
            ))
          )}
        </div>
        <p className="border-t border-hairline px-4 py-2 text-xs text-muted">
          Up and down to move, Enter to open, Esc to close.
          {failed ? " The records could not be read, so only the pages are listed." : ""}
          {records && records.problems.length > 0 ? ` ${records.problems.join(" ")}` : ""}
        </p>
      </div>
    </div>
  );
}

/** The header's way in, for anyone who does not know the shortcut. */
export function FindButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_FIND_EVENT))}
      title="Find a record or a page: Cmd+K, Ctrl+K or /"
      className="flex items-center gap-2 rounded-full border border-hairline bg-bg px-3 py-1.5 text-sm text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-text"
    >
      Find
      <span className="hidden rounded-box bg-surface-2 px-1.5 text-[0.76rem] font-semibold text-muted sm:inline">/</span>
    </button>
  );
}
