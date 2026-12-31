import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { TranslationNote } from "@/components/translation-note";
import { getDictionary } from "@/i18n";
import { localePath, resolvePublishedLocale, type Locale } from "@/i18n/config";
import { articleBody, articlePath, outletCopy, OUTLETS, type Article } from "@/lib/editorial";
import { pickPhoto } from "@/lib/photos";
import { localeDate } from "@/lib/site";
import {
  articleSchema,
  breadcrumbSchema,
  faqSchema,
  type Crumb,
} from "@/lib/structured-data";

/**
 * One article, in either outlet.
 *
 * Shared rather than written twice. The two outlets differ in who they address, what
 * language they are written in and what they link to, and not at all in how a piece is laid
 * out, so a second copy of this file would only be somewhere for the two to drift apart.
 *
 * **Chrome and editorial resolve separately, and that is the point.** The labels framing the
 * piece come from the dictionaries in the visitor's own language, because navigation is
 * always translated. The piece itself comes from `articleBody`, in whichever of its
 * published languages best matches the request. A Chinese-speaking visitor on the owner
 * outlet therefore gets Chinese chrome around English prose, with the banner saying so,
 * which is honest and is what the fallback actually is.
 *
 * The order of the page is the argument, in the same way the neighbourhood pages work.
 * First the four short answers, because a reader who wants only the answer should not have
 * to earn it and an answer engine should not have to infer it. Then the reasoning. Then the
 * questions people actually type. Then the sources, last. A caveat a reader needs
 * sits beside the fact it qualifies, in the section or the table note, never in a closing
 * block of its own.
 *
 * Three markup blocks are published and all three describe something a reader can see: the
 * breadcrumb is rendered above the headline, the FAQ block carries exactly the questions in
 * the accordion, and the Article block names the organisation as author because no bylined
 * author exists. Nothing is claimed in markup that is not on the page.
 */

/**
 * A frame inside a section, at the width of the prose column's media rather than the text
 * measure, so it reads as part of the argument and not as a second hero.
 */
function SectionImage({ image }: { image: { set: string; file: string } }) {
  const photo = pickPhoto(image.set, image.file);
  if (!photo) return null;
  return (
    <div className="relative mt-7 aspect-16/10 overflow-hidden rounded-panel sm:aspect-16/9">
      <Image
        src={photo.src}
        alt={photo.alt}
        lang="en"
        placeholder="blur"
        fill
        sizes="(min-width: 1120px) 1080px, 100vw"
        className="object-cover"
      />
    </div>
  );
}

/** ISO to DD/MM/YYYY, per C28. The ISO value stays in the time element for machines. */
export function ArticlePage({
  article,
  locale,
}: {
  article: Article;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const outlet = OUTLETS[article.outlet];
  const masthead = outletCopy(outlet, locale);
  const copy = articleBody(article, locale);
  const written = resolvePublishedLocale(locale, article.publishedIn);
  const href = (path: string) => localePath(locale, path);
  const path = articlePath(article);
  const photo = article.image ? pickPhoto(article.image.set, article.image.file) : undefined;

  const crumbs: Crumb[] = [
    { name: masthead.name, path: `/${outlet.slug}` },
    { name: copy.title },
  ];

  return (
    <div>
      <JsonLd data={breadcrumbSchema(locale, crumbs)} />
      <JsonLd
        data={articleSchema({
          headline: copy.title,
          description: copy.metaDesc,
          path,
          locale,
          inLanguage: written,
          datePublished: article.datePublished,
          dateModified: article.dateModified,
        })}
      />
      <JsonLd data={faqSchema(copy.faq)} />

      {/* Only where the prose is not in the language the visitor asked for. */}
      {written === locale ? null : (
        <TranslationNote locale={locale} note="editorialEnglishNote" />
      )}

      {/* The banner is a full-width strip and sits outside the prose column, as it does on
          the legal pages. The column carries an explicit lang wherever the prose is not in
          the page's own locale, so a screen reader does not read English with Thai or
          Chinese pronunciation. */}
      <div
        className="mx-auto max-w-(--container-prose) px-5 pb-18 pt-9"
        lang={written === locale ? undefined : written}
      >
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href={href(`/${outlet.slug}`)} className="underline hover:text-primary">
            {masthead.name}
          </Link>
        </nav>

        <h1 className="mt-3 font-headline text-[clamp(28px,5vw,40px)] font-extrabold leading-[1.1] tracking-[-0.03em]">
          {copy.title}
        </h1>

        <p className="mt-4 max-w-[65ch] text-[19px] leading-relaxed text-body">
          {copy.standfirst}
        </p>

        {/* The date alone, as a magazine prints it. A "checked on" stamp read as an audit
            trail rather than as a piece of writing; the sources at the foot do that job. */}
        <p className="mt-4 text-[13px] text-muted">
          <time dateTime={article.dateModified ?? article.datePublished}>
            {localeDate(locale, article.dateModified ?? article.datePublished)}
          </time>
        </p>

        {/* The hub card's frame, carried onto the piece so it does not open on bare text.
            The alt is the photograph's own and in English, as on the hub card. */}
        {photo ? (
          <div className="relative mt-7 aspect-16/10 overflow-hidden rounded-panel sm:aspect-[21/9]">
            <Image
              src={photo.src}
              alt={photo.alt}
              lang="en"
              placeholder="blur"
              fill
              priority
              sizes="(min-width: 1120px) 1080px, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}

        {/* shape: answer-grid -- the first-screen answers, as on /short-term-rental-licence-chiang-mai.
            The question is a readable label rather than small capitals, because in Thai and
            Chinese small capitals do nothing and the label is half the answer. */}
        <dl className="mt-7 grid gap-3 sm:grid-cols-2">
          {copy.answers.map((item) => (
            <div key={item.q} className="rounded-box bg-surface px-5 py-4.5">
              <dt className="text-[15px] font-semibold leading-snug text-text">{item.q}</dt>
              <dd className="mt-1.5 text-[15.5px] leading-relaxed text-body">{item.a}</dd>
            </div>
          ))}
        </dl>

        {/* shape: contents-and-text -- from 1000px the section list stands left of the running
            text and stays in view, so the text, the pictures and the tables share one column
            and end on the same edge. Text at the full page width left the right third empty
            beside every paragraph. Below 1000px the list is dropped and the text is the page. */}
        <div className="min-[1000px]:mt-4 min-[1000px]:grid min-[1000px]:grid-cols-[240px_minmax(0,1fr)] min-[1000px]:gap-[70px]">
        <nav
          aria-label={t.hubInsideTitle}
          className="hidden h-fit min-[1000px]:sticky min-[1000px]:top-[calc(var(--nav-h)+24px)] min-[1000px]:mt-14 min-[1000px]:block"
        >
          <p className="text-[14px] font-semibold text-text">{t.hubInsideTitle}</p>
          <ol className="mt-3 border-l border-hairline">
            {copy.sections.map((section, index) => (
              <li key={section.heading}>
                <a
                  href={`#section-${index + 1}`}
                  className="block py-2 pl-4 text-[14px] leading-snug text-body hover:text-primary"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div>
        {copy.sections.map((section, index) => (
          <section key={section.heading} id={`section-${index + 1}`} className="scroll-anchor mt-14">
            <h2 className="font-display text-[23px] font-bold leading-snug tracking-[-0.015em]">
              {section.heading}
            </h2>
            {section.body.map((paragraph) => (
              <p
                key={paragraph.slice(0, 40)}
                className="mt-4 max-w-[65ch] text-[17px] leading-[1.7] text-body"
              >
                {paragraph}
              </p>
            ))}

            {section.image ? <SectionImage image={section.image} /> : null}

            {section.pull ? (
              <p className="mt-8 max-w-[34ch] text-balance border-l-[3px] border-primary pl-5 font-display text-[clamp(21px,3vw,26px)] font-bold leading-snug tracking-[-0.015em] text-text">
                {section.pull}
              </p>
            ) : null}

            {section.table ? (
              <figure className="mt-6">
                <figcaption className="text-[14px] font-semibold text-text">
                  {section.table.title}
                </figcaption>
                {/* Below 640 each row is a card: three columns of prose do not fit a phone,
                    and a table pushed sideways hides two thirds of every row. The first cell is
                    the card's title and the rest carry their column heading as a label. Only
                    one of the two renders at a time, so a screen reader meets the data once. */}
                <ul className="mt-3 space-y-3 sm:hidden">
                  {section.table.rows.map((row) => (
                    <li key={row[0]} className="rounded-box border border-hairline px-4.5 py-4">
                      <p className="text-[16px] font-semibold text-text">{row[0]}</p>
                      <dl className="mt-2 space-y-2">
                        {row.slice(1).map((cell, index) => (
                          <div key={cell}>
                            <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                              {section.table?.head[index + 1]}
                            </dt>
                            <dd className="mt-0.5 text-[15px] leading-relaxed text-body">{cell}</dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 hidden overflow-x-auto overscroll-x-contain sm:block">
                  <table className="w-full min-w-[520px] border-collapse text-left">
                    <thead>
                      <tr className="border-y border-hairline">
                        {section.table.head.map((cell) => (
                          <th
                            key={cell}
                            scope="col"
                            className="py-2.5 pr-4 text-[13px] font-semibold uppercase tracking-[0.05em] text-muted"
                          >
                            {cell}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {section.table.rows.map((row) => (
                        <tr key={row[0]}>
                          {row.map((cell, index) => (
                            <td
                              key={cell}
                              className={
                                index === 0
                                  ? "py-3 pr-4 align-top text-[14px] font-semibold text-text"
                                  : "py-3 pr-4 align-top text-[15px] leading-relaxed text-body"
                              }
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 max-w-[640px] text-[13.5px] leading-relaxed text-muted">
                  {section.table.note}
                </p>
              </figure>
            ) : null}
          </section>
        ))}

        <section className="mt-12">
          <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
            {t.articleFaqTitle}
          </h2>
          <Faq items={copy.faq} />
        </section>

        <section className="mt-12">
          <h2 className="font-display text-xl font-bold tracking-[-0.015em]">
            {t.articleReadNext}
          </h2>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={href(copy.related[0].path)} className="pill-primary inline-block">
              {copy.related[0].label}
            </Link>
            {copy.related.slice(1).map((link) => (
              <Link
                key={link.path}
                href={href(link.path)}
                className="inline-block rounded-full border-[1.5px] border-hairline px-5 py-2.5 text-[14px] font-semibold hover:border-ink"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>

        {/* The sources, at the foot and nothing else. A caveat a reader needs is written
            beside the fact it qualifies (Paul, 08/12/2026). */}
        {article.sources.length > 0 && (
          <section className="mt-14 border-t border-hairline pt-8">
            <h2 className="font-display text-lg font-bold tracking-[-0.015em]">
              {t.articleSourcesTitle}
            </h2>
            <ul className="mt-4 space-y-1.5 text-[14px] leading-relaxed text-muted">
              {article.sources.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    rel="noopener"
                    target="_blank"
                    className="underline hover:text-primary"
                    lang="en"
                  >
                    {source.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>
        </div>
      </div>
    </div>
  );
}
