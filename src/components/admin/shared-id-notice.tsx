/**
 * Said on a record's page when a hand edit gave two rows of its file the same ID: the page
 * shows the first row, and the CSV writer refuses a save to that ID, naming the lines, so the
 * person reading the page learns it before editing rather than at the save.
 */
export function SharedIdNotice({ id, file, lines }: { id: string; file: string; lines: number[] }) {
  if (lines.length < 2) return null;
  const where = `${lines.slice(0, -1).join(", ")} and ${lines[lines.length - 1]}`;
  return (
    <p className="mt-3 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
      {lines.length} rows in {file.split("/").pop()} carry {id}, on lines {where}. This page shows the first of
      them, and a save to {id} is refused until each row has an ID of its own: give all but one of them a new ID in
      the document store.
    </p>
  );
}
