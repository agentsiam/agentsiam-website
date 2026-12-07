import Link from "next/link";

/** The query parameter that narrows a list to the person signed in. */
export const MINE_PARAM = "mine";

export function readMine(value: string | string[] | undefined): boolean {
  return value === "1";
}

/**
 * Everyone or Mine, as two links, so the narrowed list can be bookmarked. Mine is the records
 * whose owner, or `assigned_to`, is the name the person signed in with. A record nobody owns
 * is in Everyone only, and each row says "Unassigned" so it is seen.
 */
export function MineSwitch({
  mine,
  who,
  params,
}: {
  mine: boolean;
  who: string;
  /** The page's other query parameters, kept on both links. */
  params: Record<string, string>;
}) {
  const hrefFor = (on: boolean) => {
    const query = new URLSearchParams(params);
    if (on) query.set(MINE_PARAM, "1");
    else query.delete(MINE_PARAM);
    const text = query.toString();
    return text ? `?${text}` : "?";
  };
  const tab = (active: boolean) =>
    `inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-semibold transition-colors duration-150 ${
      active ? "border-ink bg-ink text-bg" : "border-hairline bg-bg text-muted hover:bg-surface-2 hover:text-text"
    }`;
  return (
    <nav aria-label="Whose" className="mt-3 flex items-center gap-1.5">
      <Link href={hrefFor(false)} aria-current={mine ? undefined : "page"} className={tab(!mine)}>
        Everyone
      </Link>
      <Link href={hrefFor(true)} aria-current={mine ? "page" : undefined} className={tab(mine)}>
        Mine ({who})
      </Link>
    </nav>
  );
}

/** Who owns a record, for a row: the name, or "Unassigned" in red. */
/** A lead's main channel, or a warning when nobody has set it: a lead nobody knows how to
 * reach is as stuck as one nobody owns. */
export function ChannelTag({ channel }: { channel: string }) {
  return channel.trim() ? (
    <span className="text-text">via {channel}</span>
  ) : (
    <span className="font-semibold text-deep-red">Main channel not set</span>
  );
}

export function OwnerTag({ owner }: { owner: string }) {
  return owner.trim() ? (
    <span className="text-text">{owner}</span>
  ) : (
    <span className="font-semibold text-deep-red">Unassigned</span>
  );
}
