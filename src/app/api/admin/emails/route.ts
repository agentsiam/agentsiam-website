import { NextResponse } from "next/server";
import { isLocale } from "@/i18n/config";
import { currentSession } from "@/lib/admin/guard";
import { renderEmail } from "@/lib/email/render";
import { sampleEmails } from "@/lib/email/samples";
import { AUTOMATIC_READY, sendAutomatic } from "@/lib/email/send";
import { CONTACT_EMAIL } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One test email of each head, from `/admin/emails`. { locale }
 *
 * The address is fixed here and never read from the request, so this can only ever reach our
 * own mailbox. The subject says it is a test, because the words under it are the real ones.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (!AUTOMATIC_READY) {
    return NextResponse.json({ error: "RESEND_API_KEY is not set on this deployment." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { locale?: unknown } | null;
  const locale = typeof body?.locale === "string" ? body.locale : "";
  if (!isLocale(locale)) return NextResponse.json({ error: "Send a language: en, th or zh." }, { status: 400 });

  // One after another: Resend allows only a few requests a second.
  const run = crypto.randomUUID();
  const failed: string[] = [];
  for (const sample of sampleEmails(locale)) {
    const email = renderEmail(sample);
    const result = await sendAutomatic({
      kind: "test",
      to: CONTACT_EMAIL,
      email: { ...email, subject: `[Test] ${email.subject}` },
      idempotencyKey: `test-${run}-${sample.reader}`,
    });
    if (!result.ok) failed.push(`${sample.reader}: ${result.reason}`);
  }

  if (failed.length > 0) return NextResponse.json({ error: failed.join(" ") }, { status: 502 });
  return NextResponse.json({ ok: true });
}
