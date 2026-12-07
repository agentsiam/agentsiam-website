/**
 * The highlighter mark from the design system: the closing phrase of a heading set on a
 * marker in its pairing's partner colour ("The exemption, [filed correctly.]"). Used at
 * least once on every page, on the heading of its colour pairing.
 *
 * The phrase is found, not written: everything after the heading's last comma or full stop
 * (Latin or Chinese) that is not its final character. A heading with no such break is
 * marked whole, so a Thai heading without punctuation still carries the mark.
 */
const BREAK = /[,，.。?？!！:：]\s*/g;

export function Hl({ text }: { text: string }) {
  let cut = -1;
  for (const m of text.matchAll(BREAK)) {
    const end = (m.index ?? 0) + m[0].length;
    if (end < text.trimEnd().length) cut = end;
  }
  if (cut <= 0) return <span className="hl">{text}</span>;
  return (
    <>
      {text.slice(0, cut)}
      <span className="hl">{text.slice(cut)}</span>
    </>
  );
}
