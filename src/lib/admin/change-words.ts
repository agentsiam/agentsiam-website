import type { RecordSpec } from "./records";

/**
 * A save in words, for the commit that records it: which fields changed, and for the ones
 * that are a code or a date, from what to what.
 *
 * The document store's history is the CRM's audit trail, and "Owner lead L-0003 edited in the
 * admin by <name>" said who and when but never what. Free text is named and not repeated: a
 * next action or a note is already in the file the commit changes, and a commit message is
 * the wrong place for a second copy of what an owner said.
 */

/** Fields said in full, from the old value to the new: a stage, a status, a grade, a date. */
const SAID_IN_FULL = new Set([
  "stage",
  "status",
  "owner",
  "qualification",
  "icp",
  "tier_target",
  "next_action_date",
  "last_contact_date",
  "received_date",
  "agreement_signed_date",
  "signed_date",
  "registered_date",
]);

function labelOf(spec: RecordSpec, key: string): string {
  const label = spec.fields.find((field) => field.key === key)?.label ?? key.replace(/_/g, " ");
  // "Next action date" reads as "next action date" in a sentence; "ICP" stays "ICP".
  return /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
}

/**
 * Whether a field's old and new values go into the message. Only where this record gives the
 * field a fixed shape, a list to choose from or a date: a pool property's status is free text
 * ("available, not yet contacted"), and free text is named, not repeated, whatever the
 * column is called in another file.
 */
function saidInFull(spec: RecordSpec, key: string): boolean {
  if (!SAID_IN_FULL.has(key)) return false;
  const field = spec.fields.find((entry) => entry.key === key);
  return field !== undefined && (field.kind === "select" || field.kind === "date");
}

/** A value as said in a commit: one line and short. A value read back from a file edited by
 * hand may hold anything. */
function said(value: string): string {
  const line = value.replace(/\s+/g, " ").trim();
  return line.length > 40 ? `${line.slice(0, 37).trimEnd()}...` : line;
}

export function describeRowChange(
  spec: RecordSpec,
  before: Record<string, string> | undefined,
  changes: Record<string, string>,
  historyEntry = "",
): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(changes)) {
    const was = (before?.[key] ?? "").trim();
    const now = (value ?? "").trim();
    if (was === now) continue;
    parts.push(
      saidInFull(spec, key) ? `${labelOf(spec, key)} ${said(was) || "blank"} to ${said(now) || "blank"}` : labelOf(spec, key),
    );
  }
  if (historyEntry.trim()) parts.push("a line added to the history");
  return parts.join("; ");
}
