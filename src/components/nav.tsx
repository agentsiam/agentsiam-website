import { NavBar, type NavMenu } from "./nav-bar";
import { getDictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { contactPath, type HouseSlugs } from "@/lib/contact-route";
import { PROPERTIES } from "@/lib/property";

/** A house with a Beds24 id is booked on its own page; every other carries the request form. */
const HOUSES: HouseSlugs = {
  withForm: PROPERTIES.filter((property) => !property.beds24).map((property) => property.slug),
  bookable: PROPERTIES.filter((property) => property.beds24).map((property) => property.slug),
};

/**
 * Sticky header, design system v1: white with a hairline, the menus on the left, the
 * AgentSiam wordmark centred in the text brown (no coloured badge), and on the right the
 * language, two icons and the one solid call to action. The interactive parts live in
 * NavBar, a client component, because the dropdowns hold state.
 *
 * Items stay labelled by audience, not by content -- Guests, Destinations, Property Owners --
 * so a visitor sorts themselves before reading anything. Contact serves both sides: it goes
 * where the page they are on says it should, and asks when the page does not say. The rules
 * are in src/lib/contact-route.ts.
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
        { href: href(contactPath("owner")), label: t.navListProperty },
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
        owners={{ href: href(contactPath("owner")), label: t.navListProperty }}
        contactLabel={t.navContact}
        houses={HOUSES}
      />
    </header>
  );
}
