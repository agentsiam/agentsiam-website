import type { Reach, Way } from "@/lib/admin/reach";

function Value({ way }: { way: Way }) {
  return way.href ? (
    <a href={way.href} target="_blank" rel="noreferrer" className="text-primary underline">
      {way.value}
    </a>
  ) : (
    <span className="select-all">{way.value}</span>
  );
}

/**
 * How to reach someone, the same on every guest, owner, partner, contact and house: the main
 * channel, what to use on it, then the other ways (lib/admin/reach.ts). `line` is the one-line
 * form for a list, which leaves the other ways to the page unless no main channel is set.
 */
export function ReachThem({ reach, line = false }: { reach: Reach; line?: boolean }) {
  const channel = reach.channel ? (
    <span className="text-text">{line ? `via ${reach.channel}` : reach.channel}</span>
  ) : (
    <span className="font-semibold text-deep-red">Main channel not set</span>
  );
  const at = reach.at ? (
    <>
      {/^(Email|Facebook|Phone)$/.test(reach.at.label) ? null : `${reach.at.label} `}
      <Value way={reach.at} />
    </>
  ) : reach.channel ? (
    <span className={reach.missing ? "text-deep-red" : "text-muted"}>{reach.note}</span>
  ) : null;

  if (line) {
    return (
      <span className="wrap-anywhere">
        {channel}
        {at ? <>: {at}</> : null}
        {reach.channel || reach.also.length === 0 ? null : (
          <>
            . Try {reach.also[0].label} <Value way={reach.also[0]} />
          </>
        )}
      </span>
    );
  }
  return (
    <>
      {channel}
      {at ? <span className="block font-semibold wrap-anywhere">{at}</span> : null}
      {reach.also.length > 0 ? (
        <span className="mt-0.5 block text-xs text-muted wrap-anywhere">
          Also:{" "}
          {reach.also.map((way, index) => (
            <span key={way.label}>
              {index > 0 ? ", " : ""}
              {way.label} <Value way={way} />
            </span>
          ))}
        </span>
      ) : null}
    </>
  );
}
