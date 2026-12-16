import { CancelledButton } from "@/components/cleaning/cancelled-button";
import type { Cancelled } from "@/lib/cleaning/cancelled";
import { englishDay } from "@/lib/cleaning/english";
import { teamStrings, written, type TeamLang } from "@/lib/cleaning/strings";

/** The day and hour of a cancelled clean. Digits where the skill left no Thai day for it. */
function when(one: Cancelled, lang: TeamLang): string {
  const day = lang === "en" ? englishDay(one.date) : one.label;
  return `${day || one.date.split("-").reverse().join("/")} - ${one.time}`;
}

/** The ones she has to acknowledge, on the screen she cannot walk past. */
export function CancelledToConfirm({ rows, lang }: { rows: Cancelled[]; lang: TeamLang }) {
  const t = teamStrings(lang);
  if (rows.length === 0) return null;
  return (
    <section className="mt-3">
      <h1 className="text-[26px] font-semibold leading-9 text-text">{written(t.cancelledHeading)}</h1>
      <p className="mt-2 text-[17px] leading-7 text-body">{written(t.cancelledIntro)}</p>
      <ul className="mt-5 space-y-4">
        {rows.map((one) => (
          <li key={one.slug} className="rounded-panel border border-deep-red/30 bg-wash-red p-5">
            <p className="text-[21px] font-semibold leading-8 text-text line-through">{when(one, lang)}</p>
            {one.house ? <p className="mt-1 text-[16px] font-semibold leading-6 text-body">{one.house}</p> : null}
            <CancelledButton slug={one.slug} lang={lang} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The ones she has acknowledged, kept on her schedule to look up. */
export function CancelledKept({ rows, lang }: { rows: Cancelled[]; lang: TeamLang }) {
  const t = teamStrings(lang);
  if (rows.length === 0) return null;
  return (
    <details className="mt-6 rounded-panel border border-border p-4">
      <summary className="cursor-pointer text-[15px] font-semibold text-muted">
        {written(t.cancelledHeading)} {rows.length}
      </summary>
      <ul className="mt-3 divide-y divide-hairline">
        {rows.map((one) => (
          <li key={one.slug} className="py-3">
            <p className="text-[16px] font-semibold leading-6 text-text line-through">{when(one, lang)}</p>
            <p className="text-[14px] leading-6 text-muted">
              {[one.house, one.seenAt ? written(t.cancelledSeen) : ""].filter(Boolean).join(" · ")}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
