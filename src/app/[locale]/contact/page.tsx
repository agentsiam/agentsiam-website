import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { pickPhoto } from "@/lib/photos";
import {
  CONTACT_EMAIL,
  CONTACT_TELEPHONE,
  CONTACT_TELEPHONE_HREF,
  pageMeta,
} from "@/lib/site";
import { ContactForm } from "./contact-form";
import { Hl } from "@/components/hl";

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

export default async function ContactPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const href = (path: string) => localePath(locale as Locale, path);

  const asidePhoto = pickPhoto("maerimhouse", "01-exterior");
  const steps = [t.nextStep1, t.nextStep2, t.nextStep3];

  return (
    <div className="mx-auto w-full max-w-(--container-prose) px-5 pb-20 pt-14">
      {/* shape: page-header -- Eyebrow, title and the four-things line. */}
      <span className="eyebrow">{t.contactEyebrow}</span>
      <h1 className="mt-3.5 max-w-[640px] font-headline text-[clamp(26px,4.5vw,36px)] font-extrabold leading-[1.12] tracking-[-0.03em]">
        <Hl text={t.contactTitle} />
      </h1>
      <p className="mt-3.5 max-w-[560px] text-[15.5px] leading-relaxed text-body">
        {t.c2FormSub}
      </p>
      {/* This form is for owners. A guest who lands here is sent to the monthly request
          form rather than left to describe a stay in an owner's form. */}
      <div className="pair pair-pink mt-5 max-w-[640px] !py-5">
        <p className="!mb-3">{t.contactGuestNote}</p>
        <Link href={href("/house-for-rent-chiang-mai")} className="pair-link">
          {t.areaFaqMonthLink}
        </Link>
      </div>

      {/* shape: contact-form -- The form and the sidebar beside it. */}
      <div className="mt-8.5 grid items-start gap-10 min-[900px]:grid-cols-[1fr_340px]">
        <ContactForm
          t={t}
          locale={locale}
          homeHref={href("/")}
          privacyHref={href("/privacy-policy")}
        />

        <aside className="overflow-hidden rounded-panel bg-black text-white">
          {/* Design system v1: a photograph on black, the one black shape on this page. */}
          {/* An owner filling in this form is deciding whether we are real. One photograph
              of a property we actually run answers that faster than the copy does: Mae Rim
              House from outside, unnamed, so the page speaks for no single house (Paul,
              13/12/2026). Scaled a touch because the file has rounded corners. */}
          {asidePhoto ? (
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
          ) : null}

          <div className="p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-gold-on-ink">
              {t.whatHappensNext}
            </h2>
            <ol className="mt-3.5 flex flex-col gap-3.5">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="font-mono font-semibold text-gold-on-ink">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            <div className="mt-5 space-y-3 border-t border-white/20 pt-4 text-[13.5px] leading-relaxed text-white/80">
              {/* Two redirections the design asks for: guests do not belong in an owner
                intake, and neither do business-services enquiries. Both are plain text
                links -- cross-audience never gets button styling. */}
              <p>
                {t.guestQnNote}{" "}
                <Link
                  href={href("/properties")}
                  className="font-semibold text-white underline decoration-sand underline-offset-4"
                >
                  {t.viewProperty} →
                </Link>
              </p>
              <p>
                {t.businessNote}{" "}
                <a
                  className="text-white underline decoration-sand underline-offset-4"
                  href={`mailto:${CONTACT_EMAIL}`}
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
              <p>
                {t.contactPhoneLabel}{" "}
                <a
                  className="text-white underline decoration-sand underline-offset-4"
                  href={CONTACT_TELEPHONE_HREF}
                >
                  {CONTACT_TELEPHONE}
                </a>
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
