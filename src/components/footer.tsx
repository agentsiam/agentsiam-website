import Link from "next/link";
import { ContactIcons } from "./contact-icons";
import { Logo } from "./logo";
import { getDictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { AREAS } from "@/lib/areas";
import { areaName } from "@/lib/area-content";
import { MANAGEMENT_CITIES } from "@/lib/management-cities";
import { FEATURED_PROPERTY } from "@/lib/property";
import {
  CONTACT_EMAIL,
  CONTACT_TELEPHONE,
  CONTACT_TELEPHONE_HREF,
  POSTAL_ADDRESS,
} from "@/lib/site";

/**
 * Ink footer from the handoff. Two rules from the design carried over:
 *
 * - Footer labels are *descriptive*, not the audience labels the header uses. "How it
 *   works" reads wrong under a heading called "Property Owners".
 * - Business Services appears here and nowhere else. It must never be promoted to the
 *   primary nav while there are no active clients in it.
 *
 * The handoff's "Areas we manage" column is here now that the destination pages exist.
 * It was deliberately omitted while they did not: eight neighbourhood names linking at
 * nothing would have been the kind of empty SEO the rest of this site argues against.
 * With the pages built, this is one of the three routes into them the handoff names --
 * the nav, this footer, and organic search.
 *
 * The city column follows the same reasoning and exists for the same reason. Without it the
 * two `/management/*` pages were orphans -- reachable from the sitemap and from nothing on
 * the site, which earns them a crawl and no internal link equity at all.
 *
 * It is headed "Cities we cover" rather than "Cities we manage" on purpose. Phuket and
 * Bangkok are opportunistic markets under decision #29 and there is nothing under management
 * in either. "Manage" would be a claim; "cover" is what is actually true, which is that the
 * service is sold there and delivered from Chiang Mai.
 */
export function Footer({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale, path);

  const columns = [
    {
      heading: t.footStay,
      links: [
        { href: href("/properties"), label: t.allProperties },
        // Named, not "See the houses". The row above it is the collection; a second link
        // whose label also promises a selection, sitting directly under it and opening one
        // townhouse, reads as a broken link rather than as the one bookable house.
        {
          href: href(`/${FEATURED_PROPERTY.slug}`),
          label: t.seeHouse.replace("{name}", FEATURED_PROPERTY.title),
        },
        // The guest outlet. Linked from every locale although it is English-only: an
        // English article is more use to a Thai reader than one they cannot find, and the
        // Thai and Chinese labels say which language it is in before they click.
        { href: href("/journal"), label: t.footJournal },
      ],
    },
    {
      heading: t.footAreas,
      links: AREAS.map((area) => ({
        href: href(`/destinations/${area.slug}`),
        // areas.ts carries one English name per area. areaName resolves the dictionary
        // label for the locale and falls back to that English name, so the footer stops
        // printing "Nimman" and "Old City" on /th and /zh beside a translated heading.
        label: areaName(t, area.slug),
      })),
    },
    {
      heading: t.footCities,
      links: [
        // Chiang Mai has no /management page and must not get one: the homepage already
        // targets that head term, and a second page would compete with it for the same
        // query. Its owner-side destination is /how-it-works, which brief-01 of the
        // 24/08 keyword research names as the Chiang Mai owner conversion page.
        //
        // It is listed first and it is not optional. Omitting the home market from a
        // column headed "Cities we cover" reads as not working here, which is worse than
        // the orphan problem this column was added to solve.
        { href: href("/how-it-works"), label: t.homeCity },
        ...MANAGEMENT_CITIES.map((city) => ({
          href: href(`/management/${city.slug}`),
          label: t[city.nameKey],
        })),
      ],
    },
    {
      heading: t.footOwners,
      links: [
        { href: href("/how-it-works"), label: t.footHow },
        { href: href("/contact"), label: t.navContact },
        { href: href("/business-services"), label: t.businessServices },
        { href: href("/host-newsletter"), label: t.footHostNews },
      ],
    },
    {
      heading: t.footLegal,
      links: [
        { href: href("/terms-and-conditions"), label: t.terms },
        { href: href("/privacy-policy"), label: t.privacy },
      ],
    },
  ];

  return (
    <footer className="mt-auto print:hidden bg-ink px-5 pb-8 pt-13 text-white">
      <div className="mx-auto max-w-(--container-chrome)">
        <div className="grid gap-7 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
          {columns.map((column) => (
            <div key={column.heading} className="flex flex-col gap-2.5">
              <h2 className="font-display text-[17px] font-bold leading-snug text-gold-on-ink">
                {column.heading}
              </h2>
              {column.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="hit text-[15px] text-white/80 hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}

          <div className="flex flex-col gap-3">
            <h2 className="font-display text-[17px] font-bold leading-snug text-gold-on-ink">
              {t.footContact}
            </h2>
            <ContactIcons
              labels={{
                facebook: t.footFacebook,
                line: t.lineFooterLink,
                whatsapp: t.footWhatsApp,
                email: t.footEmail,
              }}
            />
            {/* District level only, never the street: see POSTAL_ADDRESS. A Google Business
                Profile, once made, is a service-area business showing the same. */}
            <address className="text-[15px] not-italic leading-relaxed text-white/80">
              {POSTAL_ADDRESS.legalName}
              <br />
              {`${POSTAL_ADDRESS.district}, ${POSTAL_ADDRESS.locality}, ${POSTAL_ADDRESS.country}`}
            </address>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="hit text-[15px] text-white/80 hover:text-white"
            >
              {CONTACT_EMAIL}
            </a>
            <a
              href={CONTACT_TELEPHONE_HREF}
              className="hit text-[15px] text-white/80 hover:text-white"
            >
              {CONTACT_TELEPHONE}
            </a>
          </div>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-4.5">
          <Logo className="h-3.5 w-auto text-white/50" />
          <span className="text-xs text-white/50">{t.copyright}</span>
        </div>
      </div>
    </footer>
  );
}
