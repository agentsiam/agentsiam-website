/**
 * Reading and writing the YAML frontmatter of a client file.
 *
 * The same rule the CSV writer follows, for the same reason: a client record is edited by
 * hand and by Claude as well as in the admin, so a key nobody touched comes back out
 * exactly as it was, comments and blank lines and key order included. That rules out
 * parsing to an object and serialising it back, which would reformat the whole block.
 *
 * Deliberately not a YAML library. What these files hold is one level deep: a key, a colon,
 * a scalar, and one list written inline as `[275645]`. A real parser would accept nesting,
 * anchors and multi-line strings that nothing here can render or write back, and would
 * reformat the file to its own taste on the way out.
 *
 * What is written has to read back as the same text, here and in any YAML reader, however a
 * person typed it. A value that plain YAML would read differently is written in double
 * quotes with YAML's escapes, so a line break cannot start a new key, a hash cannot start a
 * comment, a backslash survives any number of saves, and `no` stays the word.
 */

export class FrontmatterError extends Error {}

/**
 * A client file split at its frontmatter. `fences` keeps the two fence lines exactly as the
 * file had them, a byte order mark and Windows line endings included, so the file is written
 * back as it was read. A document built without it is written with plain `---` lines, in the
 * line ending its frontmatter uses.
 */
export type Document = {
  frontmatter: string;
  body: string;
  fences?: { open: string; close: string };
};

// The opening fence may follow a byte order mark, which some Windows editors write first: a
// file that has one is still a client file, not one that silently drops out of the list.
const FENCE = /^(\ufeff?---[ \t]*\r?\n)([\s\S]*?)(\r?\n---[ \t]*(?:\r?\n|$))/;

export function splitDocument(text: string): Document {
  const match = FENCE.exec(text);
  if (!match) throw new FrontmatterError("This file has no frontmatter block.");
  return {
    frontmatter: match[2],
    body: text.slice(match[0].length),
    fences: { open: match[1], close: match[3] },
  };
}

export function joinDocument(document: Document): string {
  const eol = document.frontmatter.includes("\r\n") ? "\r\n" : "\n";
  const open = document.fences?.open ?? `---${eol}`;
  const close = document.fences?.close ?? `${eol}---${eol}`;
  return `${open}${document.frontmatter}${close}${document.body}`;
}

/**
 * The value of a key, without the guidance comment the template carries after it.
 *
 * A `#` only starts a comment when it follows whitespace, so `fee_pct: 20 # of gross` reads
 * as `20` while a value that genuinely contains a hash keeps it. A quoted value is returned
 * unquoted and unescaped, and a hash inside the quotes is part of it.
 */
export function readValue(frontmatter: string, key: string): string {
  const index = lineFor(frontmatter, key);
  if (index === -1) return "";
  const line = withoutReturn(frontmatter.split("\n")[index]);
  return scalar(line.slice(line.indexOf(":") + 1));
}

/** A line of a file saved with Windows line endings ends in a carriage return once the block
 * is split at line feeds. Left on, it hid the end of the line from the comment rule, and the
 * template's guidance comments read as values. */
function withoutReturn(line: string): string {
  return line.endsWith("\r") ? line.slice(0, -1) : line;
}

function scalar(raw: string): string {
  const text = raw.trimStart();
  const quoted = text.startsWith('"') ? doubleQuoted(text) : text.startsWith("'") ? singleQuoted(text) : null;
  if (quoted !== null) return quoted;
  // A plain value, or a quoted one this reader cannot make sense of, read as before.
  const trimmed = raw.replace(/\s+#.*$/, "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length > 1) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length > 1)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/** What may follow a closing quote on the line: spaces, then perhaps a comment. */
const AFTER_QUOTE = /^\s*(?:#.*)?$/;

const ESCAPES: Record<string, string> = {
  "0": "\0",
  a: "\x07",
  b: "\b",
  t: "\t",
  "\t": "\t",
  n: "\n",
  v: "\v",
  f: "\f",
  r: "\r",
  e: "\x1b",
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  N: "\u0085",
  _: "\u00a0",
  L: "\u2028",
  P: "\u2029",
};

const HEX_WIDTH: Record<string, number> = { x: 2, u: 4, U: 8 };

/** A double-quoted YAML scalar, unescaped, or null when the line does not hold one. */
function doubleQuoted(text: string): string | null {
  let out = "";
  for (let i = 1; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') return AFTER_QUOTE.test(text.slice(i + 1)) ? out : null;
    if (char !== "\\") {
      out += char;
      continue;
    }
    const next = text[i + 1];
    if (next === undefined) return null;
    const width = HEX_WIDTH[next] ?? 0;
    if (width > 0) {
      const hex = text.slice(i + 2, i + 2 + width);
      const code = hex.length === width && /^[0-9a-fA-F]+$/.test(hex) ? parseInt(hex, 16) : -1;
      if (code >= 0 && code <= 0x10ffff) {
        out += String.fromCodePoint(code);
        i += 1 + width;
        continue;
      }
    } else if (Object.hasOwn(ESCAPES, next)) {
      out += ESCAPES[next];
      i += 1;
      continue;
    }
    // An escape YAML does not have, as the writer before this one could leave in a value with
    // a backslash: kept as written rather than refused.
    out += char;
  }
  return null;
}

/** A single-quoted YAML scalar, where a doubled quote stands for one, or null. */
function singleQuoted(text: string): string | null {
  let out = "";
  for (let i = 1; i < text.length; i += 1) {
    if (text[i] !== "'") {
      out += text[i];
      continue;
    }
    if (text[i + 1] === "'") {
      out += "'";
      i += 1;
      continue;
    }
    return AFTER_QUOTE.test(text.slice(i + 1)) ? out : null;
  }
  return null;
}

function lineFor(frontmatter: string, key: string): number {
  const lines = frontmatter.split("\n");
  const pattern = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:`);
  return lines.findIndex((line) => pattern.test(line));
}

/**
 * Set a key, keeping the rest of the block as it was. The guidance comment after a value is
 * dropped once a real value is written: it is there to say what the choices are, and a
 * filled-in record has already chosen.
 *
 * A line keeps the ending the file gives it, so one edit does not leave a Windows file with
 * one Unix line in it.
 */
export function setValue(frontmatter: string, key: string, value: string): string {
  const lines = frontmatter.split("\n");
  const windows = lines.length > 1 && lines.slice(0, -1).every((line) => line.endsWith("\r"));
  const index = lineFor(frontmatter, key);
  const written = value === "" ? `${key}:` : `${key}: ${yamlScalar(value)}`;
  if (index === -1) {
    if (windows) lines[lines.length - 1] += "\r";
    return [...lines, written].join("\n");
  }
  lines[index] = lines[index].endsWith("\r") ? `${written}\r` : written;
  return lines.join("\n");
}

/** Words plain YAML reads as something other than the word: booleans, in the older spelling
 * many readers still follow, null, infinity, not a number, and the merge key. */
const SPECIAL = /^(?:y|n|yes|no|on|off|true|false|null|~|[-+]?\.inf|\.nan|<<|=)$/i;

/** A character that may not start a plain value, or that makes it something else. */
const INDICATOR = /^(?:[,[\]{}#&*!|>'"%@`]|[-?:](?:\s|$))/;

/** A line break, any other control character, and the invisible characters YAML treats as
 * breaks or marks. Any of them in a value is written escaped. */
const UNPRINTABLE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff]/;

/** A list of Beds24 property IDs, the one list a client file holds, written as YAML's inline
 * list so it stays a list: `[]`, `[275645]`, `[275645, 275646]`. */
const ID_LIST = /^\[\s*(?:\d+(?:\s*,\s*\d+)*)?\s*\]$/;

/**
 * A value as it is written after the key: bare when YAML would read it back as the same text,
 * otherwise double-quoted with YAML's escapes. A colon would split the line and a hash would
 * start a comment, so either one gets quotes whatever else the value holds.
 */
function yamlScalar(value: string): string {
  if (ID_LIST.test(value)) return value;
  const plain =
    !UNPRINTABLE.test(value) &&
    !/[:#]/.test(value) &&
    !SPECIAL.test(value) &&
    !INDICATOR.test(value) &&
    value === value.trim();
  return plain ? value : `"${escaped(value)}"`;
}

function escaped(value: string): string {
  return value.replace(/[\\"\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff]/g, (char) => {
    switch (char) {
      case "\\":
        return "\\\\";
      case '"':
        return '\\"';
      case "\n":
        return "\\n";
      case "\r":
        return "\\r";
      case "\t":
        return "\\t";
      case "\u0085":
        return "\\N";
      case "\u2028":
        return "\\L";
      case "\u2029":
        return "\\P";
    }
    const code = char.charCodeAt(0);
    return code <= 0xff ? `\\x${code.toString(16).padStart(2, "0")}` : `\\u${code.toString(16).padStart(4, "0")}`;
  });
}

/** Every key in the block, in the order it is written. */
export function keys(frontmatter: string): string[] {
  return frontmatter
    .split("\n")
    .map((line) => /^([A-Za-z0-9_-]+)\s*:/.exec(line)?.[1] ?? "")
    .filter(Boolean);
}
