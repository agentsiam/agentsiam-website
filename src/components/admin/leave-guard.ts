import { useEffect, type RefObject } from "react";
import { isCommand } from "@/components/admin/keys";

/**
 * Asking before changes that are not saved are lost, for the admin's record forms.
 *
 * There are four ways off a page with a form on it, and each asks. Closing or reloading the tab
 * gets the browser's own question. A link inside the admin gets this one, because moving between
 * pages here does not unload the document and the browser would let the changes go without a
 * word. The browser's Back and Forward buttons get it too: once a record has been opened from a
 * link, Back stays inside the same document, so it unloads nothing and only fires `popstate`,
 * which Next.js answers by drawing the previous page. Signing out asks through
 * `hasUnsavedChanges`, before the session is ended rather than after.
 *
 * Every form passes its own `leaving` flag, set once it is leaving on purpose: after a save,
 * or after the person said to leave without saving. The guard stands down for that one exit.
 */

export const LEAVE_QUESTION = "This record has changes that are not saved. Leave without saving them?";

/** A form with changes not saved, and where in the history its page sits. */
type Guard = { leaving: RefObject<boolean>; at: number | undefined };

const guards = new Set<Guard>();
/** Set when the person has already said to leave everything unsaved, by signing out. */
let released = false;
/** Set while going back to the page after "stay", so that return is not asked about too. */
let returning = false;

/** The first form on the page still holding changes it is not leaving on purpose. */
function holding(): Guard | undefined {
  if (released) return undefined;
  for (const guard of guards) if (!guard.leaving.current) return guard;
  return undefined;
}

export function hasUnsavedChanges(): boolean {
  return holding() !== undefined;
}

/** Sign out has asked and been told to go on: no form asks a second time on the way out. */
export function releaseLeaveGuards(): void {
  released = true;
}

/** The index of the current history entry, where the browser has the Navigation API. */
function historyIndex(): number | undefined {
  const navigation = (window as { navigation?: { currentEntry?: { index: number } | null } }).navigation;
  return navigation?.currentEntry?.index;
}

function onPopState(event: PopStateEvent) {
  if (returning) {
    returning = false;
    event.stopImmediatePropagation();
    return;
  }
  const guard = holding();
  if (!guard) return;
  // Kept from the router until the person has answered, so it does not draw the other page.
  event.stopImmediatePropagation();
  if (window.confirm(LEAVE_QUESTION)) {
    for (const each of guards) each.leaving.current = true;
    // Hand the same step to the router, which never saw it.
    window.dispatchEvent(new PopStateEvent("popstate", { state: event.state }));
    return;
  }
  // Undo the step. The address already shows the page it went to; the page on screen is still
  // this one, because the router never heard about it.
  const now = historyIndex();
  returning = true;
  window.history.go(guard.at !== undefined && now !== undefined && now !== guard.at ? guard.at - now : 1);
}

// The Back listener has to run before the router's, and on the window two listeners for one
// event run in the order they were added: React draws a Back synchronously inside the router's
// listener, so one added after it would find the form already gone. So it is added once, when
// this module is first run. The sign-out button in the admin header imports this module, so on
// every signed-in page that is during the first load, before the router adds its own listener
// as it mounts.
if (typeof window !== "undefined") {
  const flag = window as { adminLeaveGuard?: boolean };
  if (!flag.adminLeaveGuard) {
    flag.adminLeaveGuard = true;
    window.addEventListener("popstate", onPopState, true);
  }
}

export function useLeaveGuard(dirty: boolean, leaving: RefObject<boolean>): void {
  useEffect(() => {
    if (!dirty) return;
    const guard: Guard = { leaving, at: historyIndex() };
    guards.add(guard);
    const free = () => leaving.current || released;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (free()) return;
      event.preventDefault();
      event.returnValue = "";
    }

    function onClick(event: MouseEvent) {
      if (free() || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const to = new URL(link.href, window.location.href);
      if (to.origin !== window.location.origin) return;
      if (to.pathname === window.location.pathname && to.search === window.location.search) return;
      if (window.confirm(LEAVE_QUESTION)) {
        leaving.current = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      guards.delete(guard);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, leaving]);
}

/** Cmd+S or Ctrl+S submits the form, as in every editor, rather than saving the page as HTML. */
export function useSaveShortcut(form: RefObject<HTMLFormElement | null>): void {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!isCommand(event, "s")) return;
      event.preventDefault();
      form.current?.requestSubmit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [form]);
}
