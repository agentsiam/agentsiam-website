import { NavBar, type NavMenu } from "./nav-bar";
import { getDictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";

/**
 * Sticky header, design system v1: white with a hairline, the menus on the left, the
 * AgentSiam wordmark centred in the text brown (no coloured badge), and on the right the
 * language, two icons and the one solid call to action. The interactive parts live in
 * NavBar, a client component, because the dropdowns hold state.
 *
 * Items stay labelled by audience, not by content -- Guests, Destinations, Property Owners --
 * so a visitor sorts themselves before reading anything. Contact stays the renter route, the
 * monthly request; owners have the Property Owners menu and the key icon.
 */
export function Nav({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale, path);

  const menus: NavMenu[] = [
    {
      label: t.navGuests,
      items: [
        { href: href("/properties"), label: t.allProperties },
        { href: href("/house-for-rent-chiang-mai"), label: t.areaFaqMonthLink },
        { href: href("/journal"), label: t.footJournal },
      ],
    },
    { label: t.navDestinations, href: href("/destinations") },
    {
      label: t.navOwners,
      items: [
        { href: href("/how-it-works"), label: t.footHow },
        { href: href("/contact"), label: t.navListProperty },
        { href: href("/business-services"), label: t.businessServices },
        { href: href("/host-newsletter"), label: t.footHostNews },
      ],
    },
  ];

  return (
    // data-nav-root is what src/components/nav-height.tsx measures to publish --nav-h.
    <header data-nav-root className="sticky top-0 z-40 border-b border-hairline bg-bg print:hidden">
      <NavBar
        locale={locale}
        homeHref={href("/")}
        homeLabel={t.homeLink}
        mainNavLabel={t.mainNav}
        languageLabel={t.languageLabel}
        closeLabel={t.close}
        menus={menus}
        search={{ href: href("/properties"), label: t.search }}
        owners={{ href: href("/contact"), label: t.navListProperty }}
        contact={{ href: href("/house-for-rent-chiang-mai#request"), label: t.navContact }}
      />
    </header>
  );
}
