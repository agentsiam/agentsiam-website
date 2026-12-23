"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StayRequestForm, type StayRequestLabels } from "@/components/stay-request-form";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { trackEvent } from "@/lib/analytics";
import { chosenSide, type ContactSide } from "@/lib/contact-route";
import { ContactForm } from "./contact-form";

/** What the request form needs to know about a house named in the address. */
export type ForkHouse = { key: string; name: string; bedrooms: number; area: string };

/**
 * The one question /contact asks, and the form that answers it.
 *
 * The choice lives in the address (`?for=guest`, `?for=owner`), not in state, so a page can
 * link straight to either form, Back returns to the question, and the header's Contact, a
 * link to the bare path, reopens it. Anything else the address carries is kept when the
 * reader changes sides. src/lib/contact-route.ts writes these addresses.
 *
 * A form stays mounted once opened and is only hidden, so changing sides loses nothing
 * already typed.
 */

export function ForkChoices({
  t,
  basePath,
  side,
  query = "",
  onPick,
}: {
  t: Dictionary;
  basePath: string;
  side: ContactSide | null;
  query?: string;
  onPick?: (side: ContactSide) => void;
}) {
  const choices = [
    { id: "guest" as const, title: t.contactPickGuest, body: t.contactPickGuestSub },
    { id: "owner" as const, title: t.contactPickOwner, body: t.contactPickOwnerSub },
  ];
  return (
    <ul className="mt-7 grid gap-3.5 sm:grid-cols-2">
      {choices.map((choice) => {
        const params = new URLSearchParams(query);
        params.set("for", choice.id);
        const chosen = side === choice.id;
        return (
          <li key={choice.id} className="grid">
            <Link
              href={`${basePath}?${params}`}
              scroll={false}
              aria-current={chosen ? "true" : undefined}
              onClick={() => onPick?.(choice.id)}
              className={`flex items-center justify-between gap-4 rounded-panel border-[1.5px] px-6 ${
                side ? "py-4" : "py-7"
              } ${chosen ? "border-ink bg-sand" : "border-hairline bg-bg hover:border-ink"}`}
            >
              <span>
                <span className="block font-display text-[18px] font-bold leading-snug tracking-[-0.015em]">
                  {choice.title}
                </span>
                {side ? null : (
                  <span className="mt-1.5 block text-[14.5px] leading-relaxed text-body">
                    {choice.body}
                  </span>
                )}
              </span>
              <span aria-hidden="true" className="text-lg">
                {chosen ? "✓" : "→"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ContactFork({
  t,
  locale,
  basePath,
  homeHref,
  privacyHref,
  stayLabels,
  areas,
  houses,
  photo,
}: {
  t: Dictionary;
  locale: Locale;
  /** /contact in this locale. */
  basePath: string;
  homeHref: string;
  privacyHref: string;
  stayLabels: StayRequestLabels;
  areas: string[];
  houses: Record<string, ForkHouse>;
  /** The aside's photograph, rendered on the server. */
  photo: ReactNode;
}) {
  const params = useSearchParams();
  const side = chosenSide(params);
  const houseSlug = params.get("house") ?? "";
  const house = Object.hasOwn(houses, houseSlug) ? houses[houseSlug] : undefined;

  // Each form is mounted the first time its side is chosen. Derived during render, so the
  // form is there on the same paint as the choice.
  const [opened, setOpened] = useState<ContactSide[]>(side ? [side] : []);
  if (side && !opened.includes(side)) setOpened([...opened, side]);

  // Only a choice made here moves the reader. Arriving from a link lands at the top.
  const picked = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!side || !picked.current) return;
    picked.current = false;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [side]);

  function onPick(next: ContactSide) {
    if (next === side) return;
    picked.current = true;
    trackEvent(next === "guest" ? "contact_choose_guest" : "contact_choose_owner");
  }

  // A house we run is not found for the renter and not asked of an owner, so the finding
  // steps are left out when the request is about one.
  const steps =
    side === "owner"
      ? [t.nextStep1, t.nextStep2, t.nextStep3]
      : house
        ? [t.srFormIntro]
        : [t.srFormIntro, t.hfrHow2, t.hfrHow3, t.hfrHow4];

  return (
    <>
      {/* shape: audience-fork -- The question: renting or owning. */}
      <ForkChoices t={t} basePath={basePath} side={side} query={params.toString()} onPick={onPick} />

      {/* shape: contact-form -- The chosen side's own form, and what happens after it. */}
      {side ? (
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-10 scroll-anchor font-display text-[26px] font-bold tracking-[-0.02em] outline-none"
        >
          {side === "owner" ? t.contactTitle : t.hfrFormTitle}
        </h2>
      ) : null}
      <div
        hidden={!side}
        className={side ? "mt-5 grid items-start gap-10 min-[900px]:grid-cols-[1fr_340px]" : undefined}
      >
        <div className="min-w-0">
          {opened.includes("guest") ? (
            <div hidden={side !== "guest"}>
              <StayRequestForm
                key={house?.key ?? ""}
                labels={stayLabels}
                areas={areas}
                defaultArea={house?.area}
                defaultBedrooms={house?.bedrooms}
                page="/contact"
                locale={locale}
                property={house?.key}
                propertyName={house?.name}
                privacyHref={privacyHref}
              />
            </div>
          ) : null}
          {opened.includes("owner") ? (
            <div hidden={side !== "owner"}>
              <ContactForm t={t} locale={locale} homeHref={homeHref} privacyHref={privacyHref} />
            </div>
          ) : null}
        </div>

        {side ? (
          <aside className="overflow-hidden rounded-panel bg-black text-white">
            {photo}
            <div className="p-6">
              <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-gold-on-ink">
                {t.whatHappensNext}
              </h3>
              <ol className="mt-3.5 flex flex-col gap-3.5">
                {steps.map((step, index) => (
                  <li key={step} className="flex gap-3">
                    {steps.length > 1 ? (
                      <span className="font-mono font-semibold text-gold-on-ink">{index + 1}</span>
                    ) : null}
                    <span className="text-sm leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
