import Link from "next/link";
import { Suspense } from "react";
import { QueueSkip } from "@/components/admin/queue-skip";
import { ADMIN_OWNERS, ADMIN_ROOT, ADMIN_TODAY } from "@/lib/admin/routes";

/**
 * What a record or page that is not there shows, inside the admin's own layout, so the header,
 * the sections and Find are still on screen. It is drawn when an admin page calls `notFound()`:
 * an ID that is not in its file, or one that is not an ID at all. Before it, the framework's
 * bare "404" page had no header and no way back but the browser's.
 */
export default function AdminNotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p className="mt-2 text-sm text-muted">
        Nothing in the admin answers at this address. The record may have been removed or
        renumbered in its file, or the address may be mistyped.
      </p>
      <Suspense fallback={null}>
        <QueueSkip />
      </Suspense>
      <ul className="mt-6 flex flex-wrap gap-2 text-sm">
        {[
          { href: ADMIN_TODAY, label: "Today" },
          { href: ADMIN_ROOT, label: "Renter leads" },
          { href: ADMIN_OWNERS, label: "Owner leads" },
        ].map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="inline-block rounded-full border border-hairline bg-bg px-3.5 py-1.5 font-medium text-text transition-colors duration-150 hover:bg-surface-2"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">
        To look for a record by its name or ID, use Find in the header, or press Cmd+K, Ctrl+K
        or /.
      </p>
    </>
  );
}
