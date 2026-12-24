/**
 * The form primitives the admin's forms share.
 *
 * Pulled out of the candidate form when the owner pipeline and the property pool arrived,
 * so that four forms look like one tool rather than four. Nothing here knows what a record
 * is; it knows what a labelled input looks like.
 */

export const INPUT =
  "mt-1 w-full rounded-box border border-border bg-bg px-3 py-2 text-sm text-text";

function Name({ label, hint, need }: { label: string; hint?: string; need?: string }) {
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted">
        {label}
        {need ? <span className="rounded-full bg-wash-gold px-2 py-0.5 text-deep-gold">{need}</span> : null}
      </span>
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </>
  );
}

export function Label({
  htmlFor,
  ...name
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  /** Why an empty field matters, such as "Needed for the PDF". */
  need?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <Name {...name} />
    </label>
  );
}

/**
 * A field's name and hint, looking as `Label` does, for what is not one input: the name of a
 * group of checkboxes, by `id`, or the name over a value that is shown and cannot be edited. A
 * label there pointed at nothing, so a screen reader heard a name with no field, and the boxes of
 * a group had no name for the group.
 */
export function Caption({ id, ...name }: { id?: string; label: string; hint?: string; need?: string }) {
  return (
    <div id={id}>
      <Name {...name} />
    </div>
  );
}
