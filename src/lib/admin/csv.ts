/**
 * Reading and writing the CRM's CSV files.
 *
 * Hand-rolled rather than a dependency, because the one thing this has to get right is the
 * quoting: nearly every interesting cell in that file carries commas, and the requirements
 * cell carries quotation marks inside a quoted field. A split on commas loses the lead.
 *
 * Follows RFC 4180: a field may be quoted, a quoted field may hold commas, newlines and
 * doubled quotation marks, and nothing else is special. Rows are returned as they are
 * written; no trimming, because a cell that ends in a space was typed that way.
 *
 * A quotation mark opens a quoted cell only as the cell's first character. Anywhere else it
 * is just a character, which is how spreadsheets and Python's csv module read it, and how
 * the document store's own commit check reads these files. A hand edit such as `55" TV` in
 * the middle of a cell used to open a quoted cell there, which ran on to the next quotation
 * mark in the file and hid every row in between.
 *
 * The writing half exists because the admin now edits lead rows rather than only reading
 * them, and these files are worked by hand and by Claude as well. So writing is defined by
 * one rule: a cell nobody edited comes back out byte for byte, column order never changes,
 * and a column the header does not name cannot be invented by a typo in a form field. A save
 * replaces the text of the one row it changes, or adds one after the last, and leaves every
 * other byte of the file as it found it: line endings, quoting and all. Before anything is
 * written, the new text is read back and must hold every row the old one held.
 * `scripts/check-csv-roundtrip.mjs` holds that rule to the real files.
 */

/** One record as it sits in the text: its cells, and where it is, so a save can replace this
 * record and leave every other byte of the file alone. */
export type CsvRecord = {
  /** The cells as values: the quotes around a quoted cell gone, doubled quotes made single. */
  cells: string[];
  /** The cells exactly as written, quotes and all. */
  raw: string[];
  /** The line each cell starts on, counted from 1. */
  lines: number[];
  /** Where the record's text starts and ends in the file, its line break not included. */
  start: number;
  end: number;
  /** The line break after the record: "\n", "\r\n", "\r", or "" at the end of the file. */
  lineEnd: string;
  /** The line the record starts on and the line it ends on, counted from 1. */
  line: number;
  lastLine: number;
  /** The file ended inside one of its quoted cells, because nobody closed it. */
  open: boolean;
  /** The lines of the cells that go on after their closing quotation mark: see refuseRagged. */
  ragged: number[];
};

/** Every record in the file, the header first, with where each one sits in the text. */
export function scanCsv(text: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  const length = text.length;
  // Skip a byte order mark. Excel writes one and it would otherwise become part of the
  // first column's name, so `lead_id` would not be found.
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1;

  while (index < length) {
    const start = index;
    const first = line;
    const cells: string[] = [];
    const raw: string[] = [];
    const lines: number[] = [];
    const ragged: number[] = [];
    let open = false;

    for (;;) {
      const cellStart = index;
      lines.push(line);
      let value = "";
      if (text[index] === '"') {
        index += 1;
        // A quoted cell runs to its closing quotation mark, or to the end of the file when
        // nobody closed it.
        open = true;
        while (index < length) {
          const character = text[index];
          if (character === '"') {
            if (text[index + 1] === '"') {
              value += '"';
              index += 2;
              continue;
            }
            index += 1;
            open = false;
            // A closing quotation mark ends the cell. Anything else before the next comma
            // means this mark closed a cell it did not open: see refuseRagged.
            const next = text[index];
            if (index < length && next !== "," && next !== "\n" && next !== "\r") ragged.push(lines[lines.length - 1]);
            break;
          }
          // A CRLF inside the cell is one line break, counted at its LF.
          if (character === "\n" || (character === "\r" && text[index + 1] !== "\n")) line += 1;
          value += character;
          index += 1;
        }
      }
      // An unquoted cell, or whatever follows a closing quotation mark before the next comma,
      // is taken as it stands, quotation marks included.
      while (index < length) {
        const character = text[index];
        if (character === "," || character === "\n" || character === "\r") break;
        value += character;
        index += 1;
      }
      cells.push(value);
      raw.push(text.slice(cellStart, index));
      if (text[index] !== ",") break;
      index += 1;
    }

    const end = index;
    // A CRLF line ending, an LF, or a lone CR from an old Mac export.
    const lineEnd =
      text[index] === "\r" && text[index + 1] === "\n"
        ? "\r\n"
        : text[index] === "\n" || text[index] === "\r"
          ? text[index]
          : "";
    index += lineEnd.length;
    records.push({ cells, raw, lines, start, end, lineEnd, line: first, lastLine: line, open, ragged });
    // A file that ends without a newline still has a last row, and one that ends with a
    // newline does not gain an empty one, because the loop stops at the end of the text.
    if (lineEnd) line += 1;
  }

  return records;
}

export function parseCsv(text: string): string[][] {
  return scanCsv(text).map((record) => record.cells);
}

/**
 * Rows keyed by the header line. A column the header does not name is dropped, and a
 * column the header names but the row does not reach is an empty string, which is what a
 * trailing empty cell means in this file.
 */
export function parseCsvObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text).filter((row) => row.some((cell) => cell.length > 0));
  if (rows.length === 0) return [];
  const [header, ...body] = rows;
  return body.map((row) => {
    const record: Record<string, string> = {};
    header.forEach((name, column) => {
      record[name] = row[column] ?? "";
    });
    return record;
  });
}

/**
 * One field, quoted only where RFC 4180 requires it or where bare writing would lose
 * something. Leading and trailing spaces are in the second group: they survive a parse
 * either way, but a reader opening the file in a spreadsheet would not see them, and a
 * cell that ends in a space was typed that way.
 */
export function formatCsvField(value: string): string {
  const mustQuote =
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    value !== value.trim();
  if (!mustQuote) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Rows back to text, LF line endings, with the trailing newline the file had. Every CRM
 * file ends with one; a file that did not is written back without one rather than being
 * quietly tidied, because tidying shows up as a diff nobody asked for.
 */
export function formatCsv(rows: string[][], trailingNewline = true): string {
  const text = rows.map((row) => row.map(formatCsvField).join(",")).join("\n");
  return trailingNewline && text.length > 0 ? `${text}\n` : text;
}

export class CsvError extends Error {}

/** For a refusal to name the file. The store passes the file's path; without one the
 * message says "this file". */
export type CsvWriteOptions = { file?: string };

function headerOf(records: CsvRecord[], file: string): string[] {
  if (records.length === 0) throw new CsvError(`There is no header row in ${file}, because it is empty.`);
  return records[0].cells;
}

function rowCount(count: number): string {
  return `${count} ${count === 1 ? "row" : "rows"}`;
}

function checkColumns(header: string[], changes: Record<string, string>, file: string): void {
  for (const name of Object.keys(changes)) {
    if (!header.includes(name)) {
      throw new CsvError(
        `${name} is not a column in ${file}. Its columns are: ${header.join(", ")}.`,
      );
    }
  }
}

/** "a", "a and b", "a, b and c". */
function andList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** "line 7", "lines 7 and 12", "lines 7, 9 and 12". */
function lineList(lines: number[]): string {
  return `${lines.length === 1 ? "line" : "lines"} ${andList(lines.map(String))}`;
}

/** The lines the rows with this id start on. More than one is a file to put right by hand:
 * nothing can tell which of them a save or a page means. */
export function linesOfId(text: string, idColumn: string, id: string): number[] {
  const records = scanCsv(text);
  const index = records.length > 0 ? records[0].cells.indexOf(idColumn) : -1;
  if (index === -1) return [];
  return records
    .slice(1)
    .filter((record) => record.cells[index] === id)
    .map((record) => record.line);
}

/**
 * A cell's new text. NUL is dropped, because one NUL makes git treat the whole file as
 * binary and nothing a person types holds one. Line breaks inside the value are written as
 * LF, the way spreadsheets write them inside a cell, so an LF file never gains a CR. A cell
 * that was quoted stays quoted, so a file whose every cell is quoted keeps its look.
 */
function writeCell(value: string, was: string): string {
  const clean = value.replace(/\u0000/g, "").replace(/\r\n?/g, "\n");
  if (was.startsWith('"')) return `"${clean.replace(/"/g, '""')}"`;
  return formatCsvField(clean);
}

/**
 * The lines of a record after its first, each with the id it would hold if it were read as
 * a row of its own. Only a record with a quoted cell that runs over a line break has any,
 * and that is either a note written over several lines or rows swallowed by a quotation
 * mark nobody closed.
 */
function linesInside(text: string, record: CsvRecord, idIndex: number): { id: string; line: number }[] {
  if (record.lastLine === record.line) return [];
  return text
    .slice(record.start, record.end)
    .split(/\r\n|\n|\r/)
    .slice(1)
    .map((lineText, offset) => ({
      id: (scanCsv(lineText)[0]?.cells[idIndex] ?? "").trim(),
      line: record.line + offset + 1,
    }));
}

/** The line where the record's first multi-line quoted cell starts. */
function openedOn(record: CsvRecord): number {
  const index = record.raw.findIndex((cell) => cell.startsWith('"') && /[\r\n]/.test(cell));
  return index >= 0 ? record.lines[index] : record.line;
}

/** The one record whose id cell holds `id`, refusing none and refusing two. */
function onlyRecord(
  text: string,
  records: CsvRecord[],
  idIndex: number,
  idColumn: string,
  id: string,
  file: string,
): CsvRecord {
  const hits = records.slice(1).filter((record) => record.cells[idIndex] === id);
  if (hits.length === 0) {
    // The row may be in the file and swallowed by the row above it.
    for (const record of records.slice(1)) {
      const inside = linesInside(text, record, idIndex).find((entry) => entry.id === id);
      if (inside) {
        throw new CsvError(
          `${id} is on line ${inside.line} of ${file}, but a cell of ${record.cells[idIndex]} on line ` +
            `${openedOn(record)} starts with a quotation mark, so that line reads as part of the ` +
            `cell and ${id} cannot be found. Close or remove that quotation mark in the file, then ` +
            `save again.`,
        );
      }
    }
    throw new CsvError(`No row in ${file} has ${idColumn} ${id}.`);
  }
  if (hits.length > 1) {
    // Writing them all was the old behaviour, and it copied one row's cells over another's.
    throw new CsvError(
      `${id} is on ${hits.length} rows of ${file}, at ${lineList(hits.map((record) => record.line))}, ` +
        `so this save cannot tell which one is meant and changed neither. Give each row its own ` +
        `${idColumn} in the file, then save again.`,
    );
  }
  return hits[0];
}

/**
 * Refuse to rewrite a record that has run on over other rows.
 *
 * A quotation mark at the start of a cell opens a quoted cell that only the next quotation
 * mark closes, however many lines later. A hand edit that leaves one unclosed folds the rows
 * after it into that cell, and rewriting the record would make the fold permanent. So when
 * a line inside the record reads, on its own, as a row of this file whose id the file does
 * not otherwise hold, nothing is written and the line is named.
 */
function refuseRunOn(text: string, records: CsvRecord[], target: CsvRecord, idIndex: number, file: string): void {
  const prefix = /^([A-Z]+)-\d+$/.exec(target.cells[idIndex] ?? "")?.[1];
  if (!prefix) return;
  const shape = new RegExp(`^${prefix}-\\d+$`);
  const held = new Set(records.slice(1).map((record) => record.cells[idIndex]));
  const over = linesInside(text, target, idIndex).filter((entry) => shape.test(entry.id) && !held.has(entry.id));
  if (over.length === 0) return;
  throw new CsvError(
    `This save cannot go into ${file} as it stands. On line ${openedOn(target)}, a cell of ` +
      `${target.cells[idIndex]} starts with a quotation mark, so everything up to line ` +
      `${target.lastLine} reads as that one cell, including ` +
      `${andList(over.map((row) => `${row.id} on line ${row.line}`))}. Saving would fold ` +
      `${over.length === 1 ? "that row" : "those rows"} into it for good, so nothing was written. ` +
      `Close or remove that quotation mark in the file, then save again.`,
  );
}

/**
 * Refuse to rewrite a record whose cells no longer sit under their columns.
 *
 * A quoted cell ends at its closing quotation mark. A hand edit that puts a quotation mark at
 * the start of a cell, with another cell's opening mark later on the line, makes that mark the
 * closing one: the cells between are read as one, every cell after it sits a column early, and
 * a value written by column would land under the wrong one. Text straight after a closing
 * quotation mark is the sign of it, so nothing is written and the line is named. Saves to the
 * other rows of the file go on as before, and leave this one as it is.
 */
function refuseRagged(target: CsvRecord, idIndex: number, file: string): void {
  if (target.ragged.length === 0) return;
  throw new CsvError(
    `${target.cells[idIndex]} cannot be saved while ${file} reads as it does: on line ` +
      `${target.ragged[0]}, a cell that starts with a quotation mark goes on after the mark ` +
      `that closes it. That is how a row reads when a quotation mark typed at the start of a ` +
      `cell has run on into the cells after it, and a value written by column could then land ` +
      `in the wrong one. Nothing was written. Put the quotation marks right in the file, then ` +
      `save again.`,
  );
}

/** The rows a file holds, by the value in the id column, blank lines left out. */
function heldIds(records: CsvRecord[], idIndex: number): string[] {
  return records
    .slice(1)
    .filter((record) => record.cells.some((cell) => cell.length > 0))
    .map((record) => record.cells[idIndex] ?? "");
}

/**
 * The last check before anything is written: the new text, read back, holds every row the
 * old one held, and when a row was added, that row as well. A save can never leave a file
 * with fewer rows than it read, whatever went wrong on the way.
 */
function holdRows(before: string, after: string, idIndex: number, file: string, added: string | null): void {
  const was = scanCsv(before);
  const now = scanCsv(after);
  const left = new Map<string, number>();
  for (const id of heldIds(now, idIndex)) left.set(id, (left.get(id) ?? 0) + 1);
  const lost: string[] = [];
  for (const id of heldIds(was, idIndex)) {
    const count = left.get(id) ?? 0;
    if (count === 0) lost.push(id);
    else left.set(id, count - 1);
  }
  const addedFound = added === null || (left.get(added) ?? 0) > 0;
  const held = heldIds(was, idIndex).length;
  const expected = held + (added === null ? 0 : 1);
  const counted = heldIds(now, idIndex).length;
  if (lost.length === 0 && addedFound && counted === expected) return;

  if (lost.length > 0) {
    const lines = was
      .slice(1)
      .filter((record) => lost.includes(record.cells[idIndex] ?? ""))
      .map((record) => record.line);
    throw new CsvError(
      `This save would lose ${andList(lost)} from ${file}, on ${lineList(lines)}, so nothing was written.`,
    );
  }
  const last = was[was.length - 1];
  if (added !== null && last?.open) {
    throw new CsvError(
      `A row added to ${file} would not read back as a row of its own, so nothing was written. A ` +
        `cell of the row on line ${last.line} starts with a quotation mark that is never closed, so ` +
        `anything after it reads as part of that cell. Close or remove that quotation mark in the ` +
        `file, then save again.`,
    );
  }
  throw new CsvError(
    `This save would leave ${file} reading as ${rowCount(counted)} where it should hold ` +
      `${rowCount(expected)}, so nothing was written.`,
  );
}

/**
 * Change named cells in the row whose `idColumn` holds `id`, and leave everything else
 * exactly as it was, the other rows included.
 *
 * Throws rather than appending when the id is not there. An update that silently becomes
 * an insert is how a typo in a URL turns into a duplicate record. Throws when the id is on
 * two rows, or when the row has run on over others, naming the lines.
 */
export function updateCsvRow(
  text: string,
  idColumn: string,
  id: string,
  changes: Record<string, string>,
  options: CsvWriteOptions = {},
): string {
  const file = options.file ?? "this file";
  const records = scanCsv(text);
  const header = headerOf(records, file);
  checkColumns(header, changes, file);

  const idIndex = header.indexOf(idColumn);
  if (idIndex === -1) throw new CsvError(`${idColumn} is not a column in ${file}.`);
  const target = onlyRecord(text, records, idIndex, idColumn, id, file);
  refuseRunOn(text, records, target, idIndex, file);
  refuseRagged(target, idIndex, file);

  const byColumn = new Map<number, string>();
  for (const [name, value] of Object.entries(changes)) byColumn.set(header.indexOf(name), value);
  // A row that stopped short of the last column has implicit empty cells, and writing to
  // one of those must not land in the wrong column, so it is padded to the header. A cell
  // past the header's last column is kept: it is in the file, and nobody asked to drop it.
  const width = Math.max(header.length, target.cells.length);
  const cells: string[] = [];
  for (let column = 0; column < width; column += 1) {
    const value = byColumn.get(column);
    const was = target.raw[column] ?? "";
    cells.push(value === undefined ? was : writeCell(value, was));
  }

  const next = `${text.slice(0, target.start)}${cells.join(",")}${text.slice(target.end)}`;
  holdRows(text, next, idIndex, file, null);
  return next;
}

/**
 * Add a row, filling every column the header names and nothing else. A column left out of
 * `values` is written empty, which is what an unanswered field means in these files.
 *
 * The row goes after the last one, with the file's own line ending, and nothing before it is
 * rewritten. A file that ended without a newline still does.
 */
export function appendCsvRow(
  text: string,
  values: Record<string, string>,
  options: CsvWriteOptions & {
    /** The id column, so the read-back check can find the new row by its id. The first column
     * when not given. */
    idColumn?: string;
  } = {},
): string {
  const file = options.file ?? "this file";
  const records = scanCsv(text);
  const header = headerOf(records, file);
  checkColumns(header, values, file);

  const lineEnd = records[0].lineEnd || "\n";
  const row = header.map((name) => writeCell(values[name] ?? "", "")).join(",");
  const last = records[records.length - 1];
  const next = last.lineEnd ? `${text}${row}${last.lineEnd}` : `${text}${lineEnd}${row}`;

  const idIndex = Math.max(0, options.idColumn ? header.indexOf(options.idColumn) : 0);
  const added = (values[header[idIndex]] ?? "").replace(/\u0000/g, "").replace(/\r\n?/g, "\n");
  holdRows(text, next, idIndex, file, added);
  return next;
}

/** The ids already in a file, in the order they appear. */
export function csvColumn(text: string, column: string): string[] {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new CsvError("This file is empty, so it has no header row.");
  const index = rows[0].indexOf(column);
  if (index === -1) throw new CsvError(`${column} is not a column in this file.`);
  return rows.slice(1).map((row) => row[index] ?? "").filter((value) => value.length > 0);
}

/**
 * The next `PREFIX-####` id for a file, one above the highest already there. Never reuses
 * a number, the same rule the CRM applies to lead IDs, so a deleted row does not hand its
 * id to the next property.
 */
export function nextId(existing: string[], prefix: string): string {
  let highest = 0;
  for (const value of existing) {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(value.trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `${prefix}-${String(highest + 1).padStart(4, "0")}`;
}
