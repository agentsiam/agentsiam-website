/**
 * A lead's stage as a pill, so a list can be scanned by colour before it is read.
 *
 * Three tones carry meaning and the rest stay neutral: gold for a lead nobody has answered
 * yet, green for one that ended in a let or a signature, red for one that was lost. The
 * washes and deep tones are the design system's own verdict pairs, the same ones the
 * shortlist already uses for ready, sent and rejected.
 */
const TONES: Record<string, string> = {
  new: "bg-wash-gold text-deep-gold",
  won: "bg-wash-green text-deep-green",
  booked: "bg-wash-green text-deep-green",
  lost: "bg-wash-red text-deep-red",
};

export function StagePill({ stage }: { stage: string }) {
  if (!stage) return <span className="text-muted">not set</span>;
  const tone = TONES[stage.trim().toLowerCase()] ?? "bg-surface-2 text-text";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
      {stage}
    </span>
  );
}
