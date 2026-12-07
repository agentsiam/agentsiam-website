import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

import nightHouse from "@/photos/_panels/long-stay-house-at-dusk.webp";

/**
 * The dark-photo band from the design system's "How to use black": a warm photograph after
 * dark under a black fade, a yellow caps headline, white copy and the white A-circle pill.
 * Black appears only in this shape and the other three the design system names, at most
 * once a page. The photograph is the house at dusk by default, because it is a low-light
 * frame: a daylight one turns grey under the fade.
 */
export function BlackPhotoBand({
  eyebrow,
  title,
  body,
  cta,
  photo = nightHouse,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  cta: { href: string; label: string };
  photo?: StaticImageData;
}) {
  return (
    <section className="mx-auto max-w-(--container-chrome) px-5 pt-15">
      <div className="relative overflow-hidden rounded-[28px] bg-black px-7 py-12 sm:px-11 sm:py-14">
        <Image
          src={photo}
          alt=""
          aria-hidden="true"
          fill
          sizes="(min-width: 1440px) 1400px, 100vw"
          className="object-cover"
          placeholder="blur"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,10,0.9)_0%,rgba(10,10,10,0.74)_50%,rgba(10,10,10,0.3)_100%)]"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-7">
          <div className="max-w-[620px]">
            {eyebrow ? <span className="glass-pill">{eyebrow}</span> : null}
            <h2 className="mt-4 font-headline text-[clamp(24px,3.6vw,34px)] font-extrabold uppercase leading-[1.05] tracking-[-0.01em] text-gold-on-ink">
              {title}
            </h2>
            {body ? (
              <p className="mt-3.5 text-[15px] leading-relaxed text-white/86">{body}</p>
            ) : null}
          </div>
          <Link href={cta.href} className="pill-arrow white shrink-0">
            <span className="pill-body">{cta.label}</span>
            <span className="pill-tip" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
