"use client";

import { hasUnsavedChanges, releaseLeaveGuards } from "@/components/admin/leave-guard";
import { ADMIN_SIGN_IN } from "@/lib/admin/routes";

/** Clears the cookie, then a full page load back to sign-in so nothing of the session is
 * left rendered on screen.
 *
 * With changes not saved on the page it asks first, and only then ends the session. Asking
 * after, as the page's own leave question used to, offered to stay on a form whose session
 * was already gone, so the save that followed failed with "Not signed in". */
export function SignOut() {
  return (
    <button
      type="button"
      className="rounded-full border border-hairline px-3.5 py-1.5 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-2"
      onClick={async () => {
        if (
          hasUnsavedChanges() &&
          !window.confirm("This record has changes that are not saved. Sign out without saving them?")
        ) {
          return;
        }
        releaseLeaveGuards();
        await fetch("/api/admin/session", { method: "DELETE" });
        window.location.assign(ADMIN_SIGN_IN);
      }}
    >
      Sign out
    </button>
  );
}
