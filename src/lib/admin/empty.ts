import type { RecordSpec } from "./records";

/** A blank row for a record's form: every field the spec names, empty. */
export function emptyRow(spec: RecordSpec): Record<string, string> {
  return Object.fromEntries(spec.fields.map((field) => [field.key, ""]));
}
