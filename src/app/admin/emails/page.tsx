import Link from "next/link";
import { EmailTest } from "@/components/admin/email-test";
import { Problem } from "@/components/admin/problem";
import { isLocale, LOCALE_LABEL, LOCALES, type Locale } from "@/i18n/config";
import { requireSession } from "@/lib/admin/guard";
import { ADMIN_EMAILS } from "@/lib/admin/routes";
import { renderEmail, type EmailReader } from "@/lib/email/render";
import { sampleEmails } from "@/lib/email/samples";
import { AUTOMATIC_READY, readRefused, type RefusedSend } from "@/lib/email/send";
import { CONTACT_EMAIL } from "@/lib/site";

/**
 * The emails the site can send by itself, as they will look, with a test send to our own
 * mailbox and the sends that did not go. No button on this screen reaches a customer.
 */

export const dynamic = "force-dynamic";

const HEAD: Record<EmailReader, string> = {
  renter: "Renter: the form arrived",
  owner: "Owner: the form arrived",
  team: "Our team: an example list",
};

const LANGUAGE: Record<Locale, string> = { en: "English", th: "Thai", zh: "Chinese" };

function when(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function EmailsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  await requireSession(ADMIN_EMAILS);
  const { lang } = await searchParams;
  const locale: Locale = typeof lang === "string" && isLocale(lang) ? lang : "en";

  let refused: RefusedSend[] = [];
  let readError: string | null = null;
  try {
    refused = await readRefused();
  } catch (error) {
    readError = error instanceof Error ? error.message : "no answer";
  }

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        Automatic emails
      </h1>
      <p className="mt-2 text-sm text-muted">
        How each one looks on a phone. The first two go out by themselves when somebody sends a form and gives an email address, at most one a day to each address.
      </p>

      <nav aria-label="Language" className="mt-5 flex gap-2 text-sm">
        {LOCALES.map((one) => (
          <Link
            key={one}
            href={`${ADMIN_EMAILS}?lang=${one}`}
            aria-current={one === locale ? "page" : undefined}
            className={`rounded-full border border-hairline px-4 py-2 text-[13px] font-semibold ${one === locale ? "bg-surface-2 text-text" : "text-muted"}`}
          >
            {LOCALE_LABEL[one]}
          </Link>
        ))}
      </nav>

      <div className="mt-5">
        <EmailTest
          key={locale}
          locale={locale}
          language={LANGUAGE[locale]}
          to={CONTACT_EMAIL}
          ready={AUTOMATIC_READY}
        />
      </div>

      {readError ? (
        <div className="mt-6">
          <Problem>The record of emails that did not go could not be read: {readError}</Problem>
        </div>
      ) : null}

      {refused.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-text">Not sent in the last 30 days</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {refused.map((entry, i) => (
              <li key={`${entry.ts}-${i}`} className="rounded-[10px] border border-hairline bg-bg p-3">
                <span className="text-muted">
                  {when(entry.ts)}, {entry.kind}
                </span>
                <span className="block text-text">{entry.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul className="mt-8 flex flex-wrap gap-6">
        {sampleEmails(locale).map((sample) => {
          // Pictures and fonts from this deployment, so a branch shows its own.
          const email = renderEmail(sample, "");
          return (
            <li key={sample.reader} className="w-[375px] max-w-full">
              <h2 className="text-sm font-semibold text-text">{HEAD[sample.reader]}</h2>
              <p className="mt-1 text-sm text-muted">Subject: {email.subject}</p>
              <iframe
                title={`${HEAD[sample.reader]}, ${LANGUAGE[sample.locale]}`}
                srcDoc={email.html}
                sandbox=""
                className="mt-3 h-[1060px] w-full rounded-[10px] border border-hairline"
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}
