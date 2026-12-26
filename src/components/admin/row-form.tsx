"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Caption, INPUT, Label } from "@/components/admin/fields";
import { DuplicateCheck } from "@/components/admin/duplicate-check";
import { useLeaveGuard, useSaveShortcut } from "@/components/admin/leave-guard";
import { DateChips } from "@/components/admin/reschedule";
import { StagePath } from "@/components/admin/stage-path";
import {
  leadRowProblem,
  MULTI_SEPARATOR,
  splitMulti,
  type FieldSpec,
  type FormSection,
  type RecordSpec,
} from "@/lib/admin/records";
import { keyFactNeeds } from "@/lib/admin/key-facts";
import { SAVED_PARAM, ADDED_PARAM, nothingChanged } from "@/lib/admin/saved";
import type { StageGuideRow } from "@/lib/admin/stage-guide";

/**
 * One form for every CRM row the admin edits: a guest lead, an owner lead, a pool
 * property.
 *
 * Driven by the record's field spec rather than written out three times, so a column added
 * to `records.ts` appears here and is accepted by the route in the same change. The spec is
 * plain data and crosses from the server component as such.
 *
 * Every rule is enforced in /api/admin/rows. This form shows what the row holds and what
 * the choices are; it does not decide what is allowed, so the two cannot drift. The one rule
 * it says out loud before a save, the stage rule, it says by calling the route's own check.
 *
 * Cmd+S or Ctrl+S saves. Leaving with changes not saved asks first, whether by a link in the
 * admin, the browser's Back button, signing out or closing the tab.
 *
 * A save is measured against the form's baseline: the values it was opened with, field by
 * field. The page can be drawn again under an open form, as linking a pool property does, and
 * the new values then replace what is on screen for every field nobody has touched, while a
 * field that has been edited keeps the edit and its baseline. The save sends that baseline as
 * `expect`, and the route refuses it if the file has moved on since, rather than putting the
 * old value back over a colleague's.
 */

type Values = Record<string, string>;

/**
 * The form after the page was drawn again with `next`: an untouched field shows the new value
 * and takes it as its baseline; an edited one keeps both the edit and the baseline it was
 * edited from.
 */
function redrawn(form: Values, base: Values, next: Values): { form: Values; base: Values } {
  const nextForm: Values = { ...form };
  const nextBase: Values = { ...base };
  for (const key of new Set([...Object.keys(next), ...Object.keys(form)])) {
    if ((form[key] ?? "") !== (base[key] ?? "")) continue;
    nextForm[key] = next[key] ?? "";
    nextBase[key] = next[key] ?? "";
  }
  return { form: nextForm, base: nextBase };
}

function Field({
  field,
  value,
  onChange,
  blank = "none",
  need,
}: {
  field: FieldSpec;
  value: string;
  onChange: (next: string) => void;
  /** What a read-only field with no value says. Only a new record's ID is assigned on save;
   * an empty UTM or ICP field is one the enquiry never filled in. */
  blank?: string;
  need?: string;
}) {
  const id = `field-${field.key}`;
  const common = { id, className: need ? `${INPUT} border-sand!` : INPUT, value, required: field.required };
  // Name and hint in one row, the input in the next, so two fields side by side line up however
  // long either hint is.
  const cell = `row-span-2 mb-4 grid min-w-0 grid-rows-subgrid gap-y-0 ${field.wide ? "sm:col-span-full" : ""}`.trim();

  // A value shown but not editable has no input for a label to name, and a set of checkboxes
  // is named as a group by its legend.
  if (field.readOnly) {
    return (
      <div className={cell}>
        <Caption label={field.label} hint={field.hint} />
        <p className={`mt-1 text-sm ${value ? "text-text" : "text-muted"}`}>{value || blank}</p>
      </div>
    );
  }
  if (field.kind === "multiselect") {
    return (
      <div role="group" aria-labelledby={id} className={cell}>
        <Caption id={id} label={field.label} hint={field.hint} need={need} />
        <MultiSelect field={field} value={value} onChange={onChange} />
      </div>
    );
  }

  return (
    <div className={cell}>
      <Label htmlFor={id} label={field.label} hint={field.hint} need={need} />
      <div className="min-w-0">
        {field.kind === "textarea" ? (
          <textarea {...common} rows={4} onChange={(event) => onChange(event.target.value)} />
        ) : field.kind === "select" ? (
          <select {...common} onChange={(event) => onChange(event.target.value)}>
            <option value="">not set</option>
            {(field.options ?? []).map((option) => (
              <option key={option} value={option}>
                {field.optionLabels?.[option] ?? option}
              </option>
            ))}
            {/* A value the file holds and this list does not know shows as itself rather
                than as an empty box. Saving is still safe, because an untouched field is
                not posted at all. */}
            {value && !(field.options ?? []).includes(value) ? (
              <option value={value}>{value} (not in this list)</option>
            ) : null}
          </select>
        ) : (
          <input
            {...common}
            type={field.kind === "date" ? "date" : "text"}
            inputMode={field.kind === "number" ? "numeric" : undefined}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
        {field.key === "next_action_date" ? <DateChips onPick={onChange} /> : null}
      </div>
    </div>
  );
}

/** Checkboxes, written back as one cell in the list's order. A value the file holds and the
 * list does not know is shown, the same courtesy the single select gives, and is kept while
 * the field is untouched, because an untouched field is not posted. Picking a choice drops
 * it: the save refuses any value outside the list, so keeping it would make the field
 * impossible to save. The words stay on the page to be copied into the history first. */
export function MultiSelect({
  field,
  value,
  onChange,
}: {
  field: Pick<FieldSpec, "options" | "separator" | "ordered">;
  value: string;
  onChange: (next: string) => void;
}) {
  const options = field.options ?? [];
  const separator = field.separator ?? MULTI_SEPARATOR;
  const chosen = splitMulti(value, separator);
  const unknown = chosen.filter((part) => !options.includes(part));
  function toggle(option: string) {
    const next = chosen.includes(option)
      ? chosen.filter((part) => part !== option)
      : [...chosen, option];
    const known = field.ordered ? next.filter((o) => options.includes(o)) : options.filter((o) => next.includes(o));
    onChange(known.join(separator));
  }
  return (
    <div className="mt-1 flex flex-wrap content-start gap-x-4 gap-y-2 text-sm text-text">
      {options.map((option) => (
        <label key={option} className="inline-flex items-center gap-1.5">
          <input type="checkbox" checked={chosen.includes(option)} onChange={() => toggle(option)} />
          {option}
        </label>
      ))}
      {unknown.length > 0 ? (
        <span className="basis-full text-muted">
          {unknown.join(", ")} (not in this list: picking a choice replaces it, so copy anything worth keeping to the history first)
        </span>
      ) : null}
    </div>
  );
}

/**
 * The form's fields in their sections, in the spec's order, each field once. A field no
 * section names lands in a final "Other" section rather than disappearing, and a spec with
 * no sections is one untitled panel, as every form was before sections.
 */
function groupFields(
  spec: RecordSpec,
): (Pick<FormSection, "title" | "hint" | "next" | "slot"> & { fields: RecordSpec["fields"] })[] {
  if (!spec.sections || spec.sections.length === 0) return [{ title: "", fields: spec.fields }];
  const byKey = new Map(spec.fields.map((field) => [field.key, field]));
  const placed = new Set<string>();
  // A hidden section's fields count as placed, so they are not swept into "Other".
  for (const section of spec.sections) {
    if (section.hidden) for (const key of section.keys) placed.add(key);
  }
  const groups = spec.sections.filter((section) => !section.hidden).map((section) => ({
    title: section.title,
    hint: section.hint,
    next: section.next,
    slot: section.slot,
    fields: section.keys.flatMap((key) => {
      const field = byKey.get(key);
      if (!field || placed.has(key)) return [];
      placed.add(key);
      return [field];
    }),
  }));
  const rest = spec.fields.filter((field) => !placed.has(field.key));
  if (rest.length > 0) groups.push({ title: "Other", hint: undefined, next: false, slot: undefined, fields: rest });
  return groups.filter((group) => group.fields.length > 0);
}

export function RowForm({
  spec,
  values,
  body,
  isNew,
  backTo,
  newRowBase,
  inquiryBox = false,
  enquiry,
  slots = {},
  afterNext,
  afterSave,
  lostLanding,
  stageGuide = [],
  listed,
}: {
  spec: RecordSpec;
  values: Values;
  isNew: boolean;
  /** Where Cancel goes, and where a saved existing row returns to. */
  backTo: string;
  /** The prose below a client's frontmatter. Undefined for the records that have none. */
  body?: string;
  /** The path a newly added row lives under, so the save can land on it once the store has
   * given it an id. A string rather than a function because this is a client component and
   * a function prop cannot cross that boundary; passing one renders a 500 rather than a
   * type error, which is how this was found. */
  newRowBase: string;
  /** A box for the structured enquiry as JSON, shown only when adding a guest lead. */
  inquiryBox?: boolean;
  /** The LINE or WhatsApp conversation this new row is made from, joined to it on save. */
  enquiry?: string;
  /** Content drawn at the foot of the section whose `slot` names it. It sits inside the form,
   * so it must not be a form itself. */
  slots?: Record<string, ReactNode>;
  /** A saved property only: whether it has a page on agentsiam.com. Given, each empty field its
   * PDF needs says so. */
  listed?: boolean;
  /** Drawn straight after the Next step section, before the other sections: what a person
   * reads while deciding the next step, such as the contact and the latest history. Inside
   * the form, so it must not be a form itself. */
  afterNext?: ReactNode;
  /** Where a saved existing row goes instead of `backTo`: the next record when this one was
   * opened from Today's "Work through". The button then says so. */
  afterSave?: string;
  /** Where a save that sets the stage to lost goes instead of both: the lead's own page, when
   * it still has a question to answer there. */
  lostLanding?: string;
  /** The CRM README's words for each stage, for the stage path. Empty shows the stages alone. */
  stageGuide?: StageGuideRow[];
}) {
  const [form, setForm] = useState<Values>(values);
  // What each field held when the form was opened, or when the page last gave it a value
  // nobody had touched: what a save is measured against and what it sends as `expect`.
  const [base, setBase] = useState<Values>(values);
  const [historyEntry, setHistoryEntry] = useState("");
  const [prose, setProse] = useState(body ?? "");
  const [baseProse, setBaseProse] = useState(body ?? "");
  // The page's own values as last drawn. A refresh hands the form new ones, and they are taken
  // in here, during the render, rather than in an effect that would first draw the old ones.
  const [drawn, setDrawn] = useState({ values, body });
  if (drawn.values !== values || drawn.body !== body) {
    setDrawn({ values, body });
    const next = redrawn(form, base, values);
    setForm(next.form);
    setBase(next.base);
    if (prose === baseProse) {
      setProse(body ?? "");
      setBaseProse(body ?? "");
    }
  }
  const [inquiry, setInquiry] = useState("");
  const takesInquiry = inquiryBox && isNew && spec.kind === "renter";
  const [error, setError] = useState("");
  // A contact refused because another holds one of its handles: the save may be sent again
  // saying they are different people, as the agent API's notADuplicate does.
  const [duplicate, setDuplicate] = useState(false);
  // Said in place of a refusal when the file already held what was sent.
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  // Set when the page is about to be left on purpose: after a save, or after the person said
  // to leave without saving. The unsaved-changes guard stands down for that one navigation.
  const leaving = useRef(false);
  // Set once a save has landed and the page is on its way to the next one.
  const saved = useRef(false);

  const hasHistory = spec.kind === "owner" || spec.kind === "renter";
  const groups = groupFields(spec);
  const needs = listed === undefined ? {} : keyFactNeeds(form, listed);
  const hasNext = groups.some((group) => group.next);
  const historyBox = (
    <>
      <Label
        htmlFor="history-entry"
        label="Add to history"
        hint="What happened: dated and attributed on save, appended to the end. What they actually said, not a paraphrase."
      />
      <textarea
        id="history-entry"
        className={INPUT}
        rows={3}
        value={historyEntry}
        onChange={(event) => setHistoryEntry(event.target.value)}
      />
    </>
  );
  const hasBody = spec.kind === "client" && body !== undefined;
  const stageField = spec.fields.find((field) => field.key === "stage" && field.kind === "select");
  const isLead = spec.kind === "owner" || spec.kind === "renter";

  /**
   * What this save actually changes, rather than everything the form was shown.
   *
   * It matters for more than tidiness. These files predate the admin and hold values its
   * vocabularies do not know: the pool reaches one owner through `Airbnb`, which was not a
   * contact channel here until 12/11/2026. Posting every field would send that value back
   * and have it refused, which made a record the admin could display and could not save.
   * Sending only what was touched means a vocabulary this admin has not caught up with can
   * sit in a cell it never writes.
   */
  function changed(): Values {
    if (isNew) return form;
    const diff: Values = {};
    for (const [key, value] of Object.entries(form)) {
      if (value !== (base[key] ?? "")) diff[key] = value;
    }
    return diff;
  }

  const proseEdited = hasBody && !isNew && prose !== baseProse;

  /** For each field this save changes, what it held before the edit; the prose too when it
   * was edited. The route compares them with the file and refuses the save if any moved. */
  function expected(changes: Values): Values {
    const expect: Values = {};
    for (const key of Object.keys(changes)) expect[key] = base[key] ?? "";
    if (proseEdited) expect.body = baseProse;
    return expect;
  }

  // Measured against the baseline, for a new row as for an existing one: a blank form left
  // blank is not a change.
  const dirty =
    Object.entries(form).some(([key, value]) => value !== (base[key] ?? "")) ||
    historyEntry.trim() !== "" ||
    proseEdited ||
    inquiry.trim() !== "";
  // The route refuses a lost lead without a reason and a nurtured one without a date. Saying so
  // as the stage is picked saves a round trip to be told.
  const stageProblem = isLead && !isNew ? leadRowProblem(form, changed()) : null;

  // A refusal is written at the top of the form, and a save from the keyboard or the sticky
  // bar can come from far below it: bring it into view rather than leave it unseen.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error]);

  useSaveShortcut(formRef);
  // Leaving with changes not saved asks first: by a link, by Back or Forward, by closing or
  // reloading the tab, or by signing out. See leave-guard.ts.
  useLeaveGuard(dirty, leaving);

  // A saved form must not come back as it was left. Back after a save reloads this page, and
  // the browser would fill the boxes with what was typed, a history line already saved among
  // it, while the form's own state is empty: what shows would not be what a save sends. The
  // form is marked autocomplete off, which is what tells the browser not to restore. A browser
  // that keeps the whole page in its back-forward cache restores the state as well, so a page
  // shown from there after a save is read again.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted && saved.current) window.location.reload();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  /** Where to go once the save has landed, carrying the ID so the next page can say so. */
  function landing(id: string, lost: boolean): string {
    const next = lost && lostLanding ? lostLanding : (afterSave ?? backTo);
    const url = new URL(isNew ? `${newRowBase}/${id}` : next, window.location.origin);
    url.searchParams.set(isNew ? ADDED_PARAM : SAVED_PARAM, id);
    return `${url.pathname}${url.search}${url.hash}`;
  }

  async function save(event: React.FormEvent, notADuplicate = false) {
    event.preventDefault();
    if (busy) return;
    // In a queue, a record looked at and left as it was goes on to the next one. The route
    // refuses a save that changes nothing, so "Save and next" used to stop dead on a record
    // that needed nothing. Nothing is posted, so the next page does not say it was saved.
    if (afterSave && !isNew && !dirty) {
      window.location.assign(afterSave);
      return;
    }
    setBusy(true);
    setError("");
    setDuplicate(false);
    setNote("");
    const changes = changed();
    try {
      const response = await fetch("/api/admin/rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: spec.kind,
          id: isNew ? undefined : form[spec.idColumn],
          changes,
          // A new row has nothing to have changed under it.
          expect: isNew ? undefined : expected(changes),
          historyEntry: hasHistory ? historyEntry : undefined,
          // Only prose that was edited is sent, so a save of the fields above cannot put back
          // prose someone else has changed in the file since this page was opened.
          body: proseEdited ? prose : undefined,
          inquiry: takesInquiry && inquiry.trim() ? inquiry : undefined,
          notADuplicate: notADuplicate || undefined,
          enquiry: isNew ? enquiry : undefined,
        }),
      });
      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { id?: string };
        const id = body.id ?? form[spec.idColumn];
        leaving.current = true;
        saved.current = true;
        window.location.assign(landing(id, changes.stage === "lost"));
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string; duplicate?: boolean };
      // The file already holds what this save would write: a colleague made the same change,
      // or the save went twice. Nothing is lost, so a queue goes on to the next record, and a
      // form on its own says so and reads as having no changes.
      if (!isNew && nothingChanged(response.status, body)) {
        if (afterSave) {
          leaving.current = true;
          window.location.assign(afterSave);
          return;
        }
        setBase({ ...form });
        setNote("Nothing to save: the file already holds these values.");
        setBusy(false);
        return;
      }
      // A refusal leaves every edit on screen, a stale save included: the route answers 409
      // and names the fields someone else changed, and the person decides what to keep.
      setError(body.error ?? "The save did not land.");
      setDuplicate(body.duplicate === true);
    } catch {
      setError("The save could not be sent. Check the connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form ref={formRef} onSubmit={save} autoComplete="off" className="mt-6 space-y-6">
      {error ? (
        <p ref={errorRef} role="alert" className="scroll-mt-32 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {error}
          {duplicate ? (
            <button
              type="button"
              disabled={busy}
              onClick={(event) => save(event, true)}
              className="mt-3 block rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              They are different people: save anyway
            </button>
          ) : null}
        </p>
      ) : null}

      {groups.map((group, index) => [
        <section
          key={`${index}-${group.title}`}
          className={`rounded-panel border bg-bg p-5 ${
            group.next ? "border-sand shadow-[inset_4px_0_0_var(--color-sand)]" : "border-hairline"
          }`}
        >
          {group.title ? (
            <div className="mb-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-text">
                {group.title}
                {group.next ? (
                  <span className="rounded-full bg-wash-gold px-2 py-0.5 text-[0.76rem] font-semibold text-deep-gold">
                    Do this next
                  </span>
                ) : null}
              </h2>
              {group.hint ? <p className="mt-1 text-xs text-muted">{group.hint}</p> : null}
            </div>
          ) : null}
          {group.next && stageField && group.fields.some((field) => field.key === "stage") ? (
            <StagePath
              stages={stageField.options ?? []}
              value={form.stage ?? ""}
              saved={base.stage ?? ""}
              guide={stageGuide}
              onPick={(stage) => setForm((current) => ({ ...current, stage }))}
            />
          ) : null}
          {group.next && stageProblem ? (
            <p role="alert" className="mb-4 rounded-box bg-wash-gold px-3 py-2 text-xs font-semibold text-deep-gold">
              {stageProblem}
            </p>
          ) : null}
          <div className="-mb-4 grid gap-x-4 sm:grid-cols-2">
            {group.fields.map((field) => (
              <Field
                key={field.key}
                field={field}
                value={form[field.key] ?? ""}
                onChange={(next) => setForm((current) => ({ ...current, [field.key]: next }))}
                blank={isNew && field.key === spec.idColumn ? "assigned on save" : "none"}
                need={needs[field.key]}
              />
            ))}
          </div>
          {/* What happened and what happens next are one task, so the history box sits with
              the next step and the two save together. */}
          {group.next && hasHistory && !isNew ? <div className="mt-5">{historyBox}</div> : null}
          {group.slot && slots[group.slot] ? <div className="mt-5">{slots[group.slot]}</div> : null}
        </section>,
        group.next && afterNext ? <div key={`${index}-after-next`} className="[&>*:first-child]:mt-0">{afterNext}</div> : null,
      ])}

      {hasHistory && !isNew && !hasNext ? <section className="rounded-panel border border-hairline bg-bg p-5">{historyBox}</section> : null}

      {takesInquiry ? (
        <section className="rounded-panel border border-hairline bg-bg p-5">
          <Label
            htmlFor="structured-inquiry"
            label="Structured enquiry, optional"
            hint="The enquiry as one JSON object, in the shape of the files in inquiries/, saved beside the row once it has its id. Leave it empty for a lead with nothing beyond the row. Unknown answers stay blank; an email address or phone number anywhere in it refuses the save, and the renter's name and the stage belong on the row, not here."
          />
          <textarea
            id="structured-inquiry"
            className={`${INPUT} font-mono`}
            rows={12}
            spellCheck={false}
            value={inquiry}
            onChange={(event) => setInquiry(event.target.value)}
          />
        </section>
      ) : null}

      {hasBody && !isNew ? (
        <section className="rounded-panel border border-hairline bg-bg p-5">
          <Label
            htmlFor="client-body"
            label="The record itself"
            hint="Contract terms, contact preferences, their goals, owner use, history. Markdown, as it is written in the file."
          />
          <textarea
            id="client-body"
            className={`${INPUT} font-mono`}
            rows={22}
            value={prose}
            onChange={(event) => setProse(event.target.value)}
          />
        </section>
      ) : null}

      <div data-save-bar className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline bg-bg/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-panel sm:border">
        {/* In the bar that stays on screen, because the fields it watches are halfway down. */}
        {isNew && spec.kind === "owner" ? (
          <DuplicateCheck
            name={form.name ?? ""}
            contact={form.contact_info ?? ""}
            line={form.line_user_id ?? ""}
            email={form.email ?? ""}
            lineId={form.line_id ?? ""}
          />
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50"
        >
          {busy ? "Saving" : isNew ? `Add ${spec.one}` : afterSave ? (dirty ? "Save and next" : "Next") : "Save"}
        </button>
        <a href={backTo} className="text-sm text-primary hover:underline">
          Cancel
        </a>
        {/* In the bar, where the save was pressed, rather than at the top of a long form. */}
        <span role="status" className="text-xs text-text">
          {dirty ? "" : note}
        </span>
        <span className="ml-auto hidden text-xs text-muted sm:inline">
          {dirty ? "Changes not saved yet." : "No changes yet."} Cmd+S or Ctrl+S saves.
        </span>
      </div>
    </form>
  );
}
