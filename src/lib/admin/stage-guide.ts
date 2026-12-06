/**
 * The stage table in the CRM README, read out of the README rather than written again here.
 *
 * The table says what each stage means and what moves a lead on from it. The stage path above
 * a lead's next step shows that beside the stage you pick, so the words have to be the
 * README's: a second copy in this repository would be a second place to keep in step, and the
 * one nobody remembers. Pure, so the parsing can be tested without a store.
 */

export type StageGuideRow = { stage: string; means: string; exit: string };

/** A cell as prose: code marks dropped, and a pointer to the README's own next section, which
 * means nothing on a form, taken off the end. */
function plain(cell: string): string {
  return cell
    .replace(/`([^`]*)`/g, "$1")
    .replace(/,\s*see below$/i, "")
    .trim();
}

/** The rows of the table under "## Stages", in the README's order. Empty when there is no such
 * section or no table in it, and the stage path then shows the stages without their words. */
export function parseStageTable(markdown: string): StageGuideRow[] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+Stages\s*$/.test(line.trim()));
  if (start < 0) return [];
  const rows: StageGuideRow[] = [];
  let inTable = false;
  for (const line of lines.slice(start + 1)) {
    const text = line.trim();
    if (/^#{1,2}\s/.test(text)) break;
    if (!text.startsWith("|")) {
      if (inTable) break;
      continue;
    }
    inTable = true;
    const cells = text
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
    if (cells.length < 3) continue;
    const stage = plain(cells[0]);
    // The header row says "Stage" and the rule under it is dashes: neither is a stage.
    if (!/^[a-z]+$/.test(stage)) continue;
    rows.push({ stage, means: plain(cells[1]), exit: plain(cells[2]) });
  }
  return rows;
}
