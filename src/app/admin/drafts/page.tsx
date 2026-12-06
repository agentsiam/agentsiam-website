import { DraftDecision } from "@/components/admin/draft-decision";
import { Problem } from "@/components/admin/problem";
import { requireSession } from "@/lib/admin/guard";
import { ADMIN_DRAFTS } from "@/lib/admin/routes";
import { decisionRefusal, DRAFTS_READY, readDrafts, sendBlocker, type Draft } from "@/lib/drafts";
import { getConversation as getLineConversation, readMessages as readLineMessages } from "@/lib/line-store";
import {
  getConversation as getWhatsAppConversation,
  readMessages as readWhatsAppMessages,
} from "@/lib/whatsapp-store";

/**
 * Follow-ups the sales-support agent has drafted for owner and renter leads, for a colleague
 * signed in to the admin to send or discard. Nothing the agent writes reaches anyone until it is sent from
 * here, by whoever is signed in.
 *
 * Each draft is shown under the last few messages of its conversation, because a follow-up
 * is only right or wrong against what the person last said. On LINE that thread misses any
 * reply typed in the LINE Official Account app, and the screen says so.
 */

export const dynamic = "force-dynamic";

const CONTEXT = 6;
const CHANNEL: Record<Draft["channel"], string> = { line: "LINE", whatsapp: "WhatsApp" };

type Line = { direction: "in" | "out"; body: string; ts: number; sentBy?: string };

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

async function recipientName(d: Draft): Promise<string | undefined> {
  if (d.channel === "line") return (await getLineConversation(d.to))?.name;
  const c = await getWhatsAppConversation(d.to);
  return c?.name ?? (c?.username ? `@${c.username}` : undefined);
}

async function context(d: Draft): Promise<{ name?: string; thread: Line[] }> {
  if (d.channel === "line") {
    const [c, thread] = await Promise.all([getLineConversation(d.to), readLineMessages(d.to, CONTEXT)]);
    return { name: c?.name, thread };
  }
  const [name, thread] = await Promise.all([recipientName(d), readWhatsAppMessages(d.to, CONTEXT)]);
  return { name, thread };
}

export default async function DraftsAdminPage() {
  const session = await requireSession(ADMIN_DRAFTS);
  const refusal = decisionRefusal(session.who);

  let drafts: Draft[] = [];
  let unreadable: string[] = [];
  let readError: string | null = DRAFTS_READY ? null : "The store is not configured on this deployment.";
  if (DRAFTS_READY) {
    try {
      ({ drafts, unreadable } = await readDrafts());
    } catch (error) {
      readError = error instanceof Error ? error.message : "Could not read the drafts.";
    }
  }

  const pending = drafts.filter((d) => d.status === "pending");
  const decided = drafts.filter((d) => d.status !== "pending");
  // Each draft's conversation is read on its own, so one that cannot be read costs that draft
  // its context and its Send button, and the others still show.
  const shown = await Promise.all(
    pending.map(async (d) => {
      try {
        return { d, ...(await context(d)), blocked: await sendBlocker(d.channel, d.to) };
      } catch (error) {
        const why = error instanceof Error ? error.message : "no answer";
        return {
          d,
          name: undefined,
          thread: [] as Line[],
          blocked: `The conversation could not be read (${why}), so this draft cannot be checked against it or sent yet. Reload in a minute.`,
        };
      }
    }),
  );
  const decidedNames = await Promise.all(decided.map((d) => recipientName(d).catch(() => undefined)));

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        Follow-ups to approve
      </h1>
      <p className="mt-2 text-sm text-muted">
        Drafted by the sales-support agent for owner and renter leads. Nothing here has been sent.
        Send goes from the AgentSiam account, under your name in the record.
      </p>

      {refusal && !readError ? (
        <p className="mt-6 rounded-[10px] bg-surface-2 p-3 text-sm text-text">{refusal}</p>
      ) : null}

      {readError ? (
        <div className="mt-6">
          <Problem>{readError}</Problem>
        </div>
      ) : null}

      {unreadable.length > 0 ? (
        <div className="mt-6">
          <Problem>
            {unreadable.length === 1 ? "One draft" : `${unreadable.length} drafts`} in the store could not be read,
            so {unreadable.length === 1 ? "it is" : "they are"} not shown: {unreadable.join(", ")}. The entries are left
            as they are. Whoever looks after the sales-support agent can look at them in the store; every other draft
            is below.
          </Problem>
        </div>
      ) : null}

      {!readError && pending.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          {unreadable.length > 0 ? "Nothing else is waiting." : "Nothing is waiting."}
        </p>
      ) : null}

      <ul className="mt-6 space-y-5">
        {shown.map(({ d, name, thread, blocked }) => (
          <li key={d.id} className="rounded-panel border border-hairline bg-bg p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-text">
                {CHANNEL[d.channel]} to {name ?? d.to}
              </h2>
              <span className="text-xs text-muted">
                Drafted by {d.author}, {when(d.createdTs)}
              </span>
            </div>
            {d.note ? <p className="mt-2 whitespace-pre-wrap text-sm text-text">{d.note}</p> : null}

            <div className="mt-3 rounded-[10px] bg-surface-2 p-3 text-sm">
              <p className="text-xs font-medium text-muted">
                {thread.length === 0
                  ? "No messages on record"
                  : thread.length === 1
                    ? "Last message"
                    : `Last ${thread.length} messages`}
                {d.channel === "line" ? ", without anything typed in the LINE Official Account app" : ""}
              </p>
              <ol className="mt-2 space-y-2">
                {thread.map((m, i) => (
                  <li key={i} className={m.direction === "out" ? "pl-6" : "pr-6"}>
                    <span className="text-xs text-muted">
                      {m.direction === "in" ? (name ?? "Them") : (m.sentBy ?? "Us")}, {when(m.ts)}
                    </span>
                    <span className="block whitespace-pre-wrap text-text">{m.body}</span>
                  </li>
                ))}
              </ol>
            </div>

            {blocked ? (
              <p className="mt-3 rounded-[10px] bg-wash-red p-3 text-sm text-deep-red">{blocked}</p>
            ) : null}
            {d.error && d.error !== blocked ? (
              <p className="mt-3 text-sm text-deep-red">Last attempt: {d.error}</p>
            ) : null}

            <DraftDecision
              id={d.id}
              text={d.text}
              channel={CHANNEL[d.channel]}
              blocked={blocked}
              mayDecide={!refusal}
            />
          </li>
        ))}
      </ul>

      {decided.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-semibold text-text">Decided in the last 30 days</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {decided.map((d, i) => (
              <li key={d.id} className="rounded-[10px] border border-hairline bg-bg p-3">
                <span className="font-medium text-text">
                  {d.status === "sent" ? "Sent" : d.status === "discarded" ? "Discarded" : "Outcome unknown"}
                </span>
                <span className="text-muted">
                  {" "}
                  on {CHANNEL[d.channel]} to {decidedNames[i] ?? d.to}, by {d.decidedBy ?? "?"}
                  {d.decidedTs ? `, ${when(d.decidedTs)}` : ""}
                  {d.sentText ? ", changed before sending" : ""}
                </span>
                {d.status === "unknown" ? (
                  <span className="block text-deep-red">
                    {d.error} Look in WhatsApp before anything is sent again: the site will not resend it.
                  </span>
                ) : d.error ? (
                  <span className="block text-muted">{d.error}</span>
                ) : null}
                <span className="mt-1 block whitespace-pre-wrap text-text">{d.sentText ?? d.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
