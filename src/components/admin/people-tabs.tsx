import Link from "next/link";
import { ADMIN_CLIENTS, ADMIN_CONTACTS, ADMIN_OWNERS, ADMIN_PARTNERS } from "@/lib/admin/routes";
import { readClientFiles } from "@/lib/admin/store";

/**
 * The lists of people behind the one Owners and partners tab. Owner clients appears with the first
 * signed owner, and also when a client file cannot be read, so the problem is seen.
 */
const PEOPLE = [
  { href: ADMIN_OWNERS, label: "Owner leads" },
  { href: ADMIN_PARTNERS, label: "Partners" },
  { href: ADMIN_CONTACTS, label: "Contacts" },
  { href: ADMIN_CLIENTS, label: "Owner clients" },
];

export async function PeopleTabs({ current }: { current: string }) {
  const anyClient =
    current === ADMIN_CLIENTS ||
    (await readClientFiles().then(
      (read) => read.clients.length + read.unreadable.length > 0,
      () => true,
    ));
  return (
    <nav aria-label="People" className="mb-6 flex flex-wrap gap-x-5 gap-y-1 border-b border-hairline text-sm">
      {PEOPLE.filter((page) => page.href !== ADMIN_CLIENTS || anyClient).map((page) => {
        const active = page.href === current;
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px inline-flex min-h-9 items-center border-b-2 font-semibold ${
              active ? "border-ink text-text" : "border-transparent text-muted hover:text-text"
            }`}
          >
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
