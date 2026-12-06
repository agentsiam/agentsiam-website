"use client";

import { useEffect } from "react";

/**
 * Keeps a field that takes focus clear of the sticky header and of a record form's save bar.
 *
 * admin.css keeps room for both with scroll-padding, and Chromium honours it when Tab scrolls
 * a field into view. WebKit, Safari's engine, ignores it there and scrolls the field only just
 * into view, so a field reached by Tab sat under the save bar. This moves the page on by what
 * is hidden, after the browser's own scroll, and only when something is.
 */
export function FocusRoom() {
  useEffect(() => {
    function onFocus(event: FocusEvent) {
      const field = event.target;
      if (!(field instanceof HTMLElement) || !field.closest("main") || field.closest("[data-save-bar]")) return;
      window.requestAnimationFrame(() => {
        if (document.activeElement !== field) return;
        const box = field.getBoundingClientRect();
        const top = document.querySelector("body > header")?.getBoundingClientRect().bottom ?? 0;
        const foot = document.querySelector("[data-save-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
        const gap = 16;
        if (box.top < top) {
          window.scrollBy(0, box.top - top - gap);
        } else if (box.bottom > foot) {
          // A field taller than the room left keeps its top in view rather than its foot.
          window.scrollBy(0, Math.min(box.bottom - foot + gap, box.top - top - gap));
        }
      });
    }
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  return null;
}
