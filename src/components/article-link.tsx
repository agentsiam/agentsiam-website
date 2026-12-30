import Link from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import { articleBody, articleBySlug, articlePath, type OutletSlug } from "@/lib/editorial";

/**
 * One line that sends a reader from a page to the article answering their next question.
 *
 * The words are the article's own headline in the reader's language, so the link cannot
 * promise something the article is not called, and no dictionary carries a second copy of it.
 * A slug that is not published renders nothing rather than a link to a 404.
 */
export function ArticleLink({
  outlet,
  slug,
  locale,
}: {
  outlet: OutletSlug;
  slug: string;
  locale: Locale;
}) {
  const article = articleBySlug(outlet, slug);
  if (!article) return null;
  return (
    <Link
      href={localePath(locale, articlePath(article))}
      className="hit mt-5 inline-block text-[15px] font-semibold text-text underline underline-offset-4 hover:text-primary"
    >
      {articleBody(article, locale).title}
    </Link>
  );
}
