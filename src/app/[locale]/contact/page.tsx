import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { AREAS } from "@/lib/areas";
import { pickPhoto } from "@/lib/photos";
import { PROPERTIES, propertyArea, unitKey } from "@/lib/property";
import {
  CONTACT_EMAIL,
  CONTACT_TELEPHONE,
  CONTACT_TELEPHONE_HREF,
  WHATSAPP_CHAT_URL,
  pageMeta,
} from "@/lib/site";
import { stayRequestLabels } from "@/lib/stay-request-copy";
import { ContactFork, ForkChoices, type ForkHouse } from "./contact-fork";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  return pageMeta({
    title: t.metaContactTitle,
    description: t.metaContactDesc,
    path: "/contact",
    locale,
  });
}

/** Every house by slug, so a request that names one is recorded against it. */
const HOUSES: Record<string, ForkHouse> = Object.fromEntries(
  PROPERTIES.map((property) => [
    property.slug,
    {
      key: unitKey(property),
      name: property.title,
      bedrooms: property.bedrooms,
      area: propertyArea(property)?.name ?? "",
    },
  ]),
);

/**
 * One page for renters and owners. It asks which they are and opens that side's own form,
 * the same two components the rest of the site uses. The choice is in the address, so the
 * page stays static; see contact-fork.tsx.
 */
export default async function ContactPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);

  const asidePhoto = pickPhoto("maerimhouse", "01-exterior");
  const inline = "font-semibold underline underline-offset-4 hover:text-primary";

  return (
    <div className="mx-auto w-full max-w-(--container-prose) px-5 pb-20 pt-14">
      {/* shape: page-header -- The question itself. */}
      <h1 className="max-w-[640px] font-headline text-[clamp(26px,4.5vw,36px)] font-extrabold leading-[1.12] tracking-[-0.03em]">
        {t.contactAsk}
      </h1>
      <p className="mt-3.5 max-w-[560px] text-[15.5px] leading-relaxed text-body">
        {t.contactAskSub}
      </p>

      {/* The fallback is what the static HTML holds: the question, unanswered. */}
      <Suspense fallback={<ForkChoices t={t} basePath={href("/contact")} side={null} />}>
        <ContactFork
          t={t}
          locale={locale}
          basePath={href("/contact")}
          homeHref={href("/")}
          privacyHref={href("/privacy-policy")}
          stayLabels={stayRequestLabels(t)}
          areas={AREAS.map((area) => area.name)}
          houses={HOUSES}
          photo={
            // Mae Rim House from outside, unnamed, so the page speaks for no single house
            // (Paul, 13/12/2026). Scaled a touch because the file has rounded corners.
            asidePhoto ? (
              <div className="relative aspect-4/3">
                <Image
                  src={asidePhoto.src}
                  alt={asidePhoto.alt}
                  lang="en"
                  placeholder="blur"
                  fill
                  sizes="(min-width: 900px) 340px, 100vw"
                  className="scale-105 object-cover"
                />
              </div>
            ) : null
          }
        />
      </Suspense>

      {/* Neither side's form fits these two, so they are plain text under both. */}
      <div className="mt-10 space-y-2.5 border-t border-hairline pt-6 text-[14.5px] leading-relaxed text-body">
        <p>
          {t.contactBookingNote}{" "}
          <a className={inline} href={WHATSAPP_CHAT_URL} target="_blank" rel="noreferrer">
            {t.footWhatsApp}
          </a>
        </p>
        <p>
          {t.businessNote}{" "}
          <a className={inline} href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
        </p>
        <p>
          {t.contactPhoneLabel}{" "}
          <a className={inline} href={CONTACT_TELEPHONE_HREF}>
            {CONTACT_TELEPHONE}
          </a>
        </p>
      </div>
    </div>
  );
}
