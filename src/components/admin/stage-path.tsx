"use client";

import type { StageGuideRow } from "@/lib/admin/stage-guide";

/**
 * A lead's stages in their order, as a row to click, above its next step.
 *
 * The forward path first, new to won, with the stages already passed filled in; then, after a
 * rule, the ways off it: lost, nurture and, for a renter, booked. Clicking one sets the stage
 * in the form and saves nothing by itself. Under the row, the README's own words for the stage
 * picked: what it means and what moves a lead on from it.
 */

const OFF_PATH = new Set(["lost", "nurture", "booked"]);

const OFF_TONE: Record<string, string> = {
  lost: "bg-wash-red text-deep-red",
  nurture: "bg-wash-gold text-deep-gold",
  booked: "bg-wash-green text-deep-green",
};

export function StagePath({
  stages,
  value,
  saved,
  guide,
  onPick,
}: {
  stages: readonly string[];
  /** The stage the form holds now. */
  value: string;
  /** The stage the file holds, to say when the two differ. */
  saved: string;
  guide: StageGuideRow[];
  onPick: (stage: string) => void;
}) {
  const path = stages.filter((stage) => !OFF_PATH.has(stage));
  const off = stages.filter((stage) => OFF_PATH.has(stage));
  const at = path.indexOf(value);
  const words = new Map(guide.map((row) => [row.stage, row]));
  const picked = words.get(value);

  const pill = (stage: string, tone: string) => (
    <button
      key={stage}
      type="button"
      aria-pressed={stage === value}
      title={words.get(stage) ? `${words.get(stage)?.means}. Exit criteria: ${words.get(stage)?.exit}` : undefined}
      onClick={() => onPick(stage)}
      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 ${tone}`}
    >
      {stage}
    </button>
  );

  return (
    <div className="mb-5">
      <div role="group" aria-label="Stage" className="flex flex-wrap items-center gap-1.5">
        {path.map((stage, index) =>
          pill(
            stage,
            stage === value
              ? "bg-ink text-bg"
              : at >= 0 && index < at
                ? "bg-surface-2 text-text hover:bg-hairline"
                : "border border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text",
          ),
        )}
        {off.length > 0 ? <span aria-hidden className="mx-1 h-5 w-px bg-hairline" /> : null}
        {off.map((stage) =>
          pill(
            stage,
            stage === value
              ? OFF_TONE[stage]
              : "border border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text",
          ),
        )}
      </div>
      {picked ? (
        <p className="mt-2 text-xs text-muted">
          <span className="font-semibold text-text">{picked.stage}</span>: {picked.means}. Exit criteria:{" "}
          {picked.exit}.
        </p>
      ) : null}
      {value !== saved ? (
        <p className="mt-1 text-xs font-semibold text-deep-gold">
          Changed from {saved || "no stage"}, not saved yet.
        </p>
      ) : null}
    </div>
  );
}
