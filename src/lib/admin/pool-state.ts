import { proseDate } from "./dates";
import type { FieldSpec, RecordSpec } from "./records";

/**
 * Whether a pool house is closed: one we will not offer again. A person closes it with "Close
 * property" on the house's page, which writes it as the first word of `status`; "eliminated" is
 * how it was written before. Everything else is open.
 *
 * Being taken for some dates is not a reason to close: that is an availability answer, which
 * runs out by itself. The row is kept, because guest leads and shortlists point at it. Pure.
 */
export type CloseReason = {
  code: string;
  label: string;
  /** What the note has to say for this reason, when it cannot be left out. */
  asks?: string;
};

export const CLOSE_REASONS: CloseReason[] = [
  { code: "owner_withdrew", label: "Owner withdrew: no longer wants us to offer it" },
  { code: "no_short_let", label: "Cannot be let short term" },
  { code: "no_owner_contact", label: "No way to reach the owner" },
  { code: "sold_or_long_let", label: "Sold, or let long term" },
  { code: "now_managed", label: "We manage it now", asks: "Its Beds24 property ID" },
  { code: "duplicate", label: "Duplicate of another pool house", asks: "The ID of the one we keep, P-####" },
  { code: "other", label: "Other", asks: "What happened" },
];

export function isClosedHouse(row: { status?: string }): boolean {
  return /^(closed|eliminated)(\s+\d|\s*:|$)/i.test((row.status ?? "").trim());
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Why a house cannot be closed with this reason and note, or null. */
export function closeProblem(code: string, note: string): string | null {
  const reason = CLOSE_REASONS.find((one) => one.code === code);
  if (!reason) return "Pick a reason.";
  if (reason.asks && !oneLine(note)) return `Add: ${reason.asks}.`;
  return null;
}

/** What closing writes in `status`. The code is kept, so the reasons can be counted. */
export function closedStatus(code: string, note: string, day: string): string {
  const said = oneLine(note);
  return `closed ${proseDate(day)}: ${code}${said ? `, ${said}` : ""}`;
}

export function reopenedStatus(day: string): string {
  return `reopened ${proseDate(day)}: ask the owner again before offering it`;
}

/** A closed house's status as a person reads it. */
export function closedWords(status: string): string {
  const reason = CLOSE_REASONS.find((one) => new RegExp(`: ${one.code}(,|$)`).test(status));
  return reason ? status.replace(`: ${reason.code}`, `: ${reason.label}`) : status;
}

/** Why this house cannot be added to a guest lead, or null. */
export function offerRefusal(row: { property_id: string; name: string; status?: string }): string | null {
  return isClosedHouse(row) ? `${row.property_id} ${row.name} is closed, so it cannot be offered. Reopen it on its page first.` : null;
}

/** The form of a closed house: Reopen is the way back, so typing over the note cannot do it by
 * accident. */
export function specForPoolRow(spec: RecordSpec, row: { status?: string }): RecordSpec {
  if (!isClosedHouse(row)) return spec;
  return {
    ...spec,
    fields: spec.fields.map(
      (field): FieldSpec =>
        field.key === "status" ? { ...field, readOnly: true, hint: "Closed. Reopen it at the top of this page to change this" } : field,
    ),
  };
}
