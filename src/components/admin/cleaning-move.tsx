"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_API_CLEANING } from "@/lib/cleaning/routes";

/** One cleaner this clean could go to, the function her own document gives her, and whether
 * that document carries the codes for that house. A door code is never moved with a clean, so
 * the last of those is the difference between a cleaner who can get in and one who will be
 * standing at a gate. The function is there because the laundry run is somebody's whole job
 * here, and handing her a clean is a decision rather than a typo. */
export type Candidate = { person: string; role: string; hasCodes: boolean; self: boolean };

async function send(payload: Record<string, string>): Promise<string> {
  try {
    const response = await fetch(ADMIN_API_CLEANING, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return response.ok ? "" : (body.error ?? "That did not work.");
  } catch {
    return "The request could not be sent.";
  }
}

/**
 * Give a clean somebody turned down to another cleaner.
 *
 * Paul, 18/11/2026: the cleaners are freelancers, so a clean one of them turns down comes back
 * to the admin and the admin gives it to another cleaner. This is that control, and it is the
 * first thing in this app that changes who does a job.
 *
 * **It sits on every clean still ahead of her, not only on one she refused.** Paul, 19/11/2026:
 * ป้า is the backup cleaner, she has no place in the rota, and she is assigned the work by hand.
 * A backup exists to be given work nobody has turned down, so the control cannot wait for a
 * refusal. On the first admin screen it still stands under the cleans that came back, which is
 * the queue of ones that need somebody; on a person's own page it stands under each of hers.
 *
 * **Her own name is in the list**, at the top of it, and picking it moves nothing: it forgets
 * her answer, so the clean reaches her again as new work. Paul, 19/11/2026: it does not have to
 * go to somebody else. A no on Tuesday and a conversation on Wednesday is the ordinary way this
 * ends, and the answer to it is the same cleaner being asked again.
 *
 * **It is an override and not the schedule.** The `cleaning-schedule` skill still decides who
 * cleans what and republishes the same clean to the same person on every run; this writes a
 * record the app lays over the top on every render. So the move survives the next run, and the
 * LINE Note from that run still prints the clean under the old name until the skill learns to
 * read the record. That disagreement is named on the screen, not hidden in a commit message.
 *
 * The warning about codes is not decoration. The access block in a document carries that
 * person's own code for that house, so moving a clean never moves a code: if her document has
 * none for that house, she arrives at a gate with nothing, and this is the moment to find out.
 */
export function CleaningMove({
  slug,
  from,
  candidates,
}: {
  slug: string;
  from: string;
  candidates: Candidate[];
}) {
  const router = useRouter();
  const [to, setTo] = useState(candidates[0]?.person ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const picked = candidates.find((one) => one.person === to);
  // **One id per control, not per clean.** A slug names a job and not a part of one, so the
  // cleaner's card and the laundry run's card carry the same slug, and a clean she turned down
  // is on the board twice. Until 06/12/2026 the id was built from the slug, so the board held
  // each one two or more times and a label could focus the other person's control.
  const pick = useId();

  async function give() {
    if (!to || busy) return;
    setBusy(true);
    setMessage("");
    const error = await send({ action: "assign", person: from, slug, to });
    setMessage(error);
    setBusy(false);
    if (!error) router.refresh();
  }

  if (candidates.length === 0) {
    return (
      <p className="mt-2 text-xs text-muted">
        There is nobody else with a published schedule to give this to.
      </p>
    );
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-muted" htmlFor={pick}>
          Give it to
        </label>
        <select
          id={pick}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          className="rounded-box border border-hairline bg-bg px-2 py-1 text-sm text-text"
        >
          {candidates.map((one) => (
            <option key={one.person} value={one.person}>
              {one.self
                ? `${one.person} again`
                : one.role
                  ? `${one.person} (${one.role})`
                  : one.person}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={give}
          disabled={busy}
          className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-bg disabled:opacity-40"
        >
          {picked?.self ? "Ask her again" : "Move it"}
        </button>
      </div>
      {picked?.self ? (
        <p className="mt-2 text-xs text-muted">
          Nothing moves. {picked.person} is asked again, and this clean is back on her first
          screen waiting for an answer.
        </p>
      ) : null}
      {picked && !picked.self && !picked.hasCodes ? (
        <p className="mt-2 text-xs text-deep-red">
          {picked.person} has no door code for this house in her own schedule, and a code is
          never moved with a clean. She will see the job and not the number.
        </p>
      ) : null}
      {message ? <p className="mt-2 text-xs text-deep-red">{message}</p> : null}
    </div>
  );
}

/** Put a moved clean back where the skill published it. */
export function CleaningUndoMove({ slug, from }: { slug: string; from: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function undo() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    // The person it was published to, because a slug names a job and not a part of one: the
    // cleaner and the laundry run share it, and each of their parts can be moved on its own.
    const error = await send({ action: "unassign", person: from, slug });
    setMessage(error);
    setBusy(false);
    if (!error) router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={undo}
        disabled={busy}
        className="mt-2 rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-text disabled:opacity-40"
      >
        Give it back
      </button>
      {message ? <p className="mt-2 text-xs text-deep-red">{message}</p> : null}
    </>
  );
}

/**
 * Move one clean to another date or hour.
 *
 * Paul, 20/11/2026: he needs to be able to move a clean, moving it asks him again who it goes
 * to, and if the hour moved the laundry run accepts it again while a change of cleaner alone
 * leaves her answer standing. The first and last of those are this control; the middle one
 * falls out of it, because the shape an assignment was made against carries the hour, so
 * moving the hour ends the assignment and the clean is waiting to be given out again.
 *
 * **It is an override and not the schedule**, the same as the control above it. The skill
 * republishes the booking's own hour on every run and this record wins over it until it is
 * put back or until the clean itself changes. The LINE Note from that run still prints the
 * published hour, which is the same disagreement the move above already carries, except that
 * this one is about when to turn up.
 *
 * **A different day is said in Thai out of the skill's own words**, and the box is there for
 * when he would rather word it himself. A new hour on the same day needs nothing, because her
 * published Thai day is still true. A new day is composed by
 * src/lib/cleaning/thai-date.ts from the seven weekday words and twelve month words her
 * document carries, checked against that document's own labels first. Where her document
 * carries none, published before the run wrote them, the box is the only way she reads a date
 * at all, and the line under it says which of the two she is in.
 */
export function CleaningWhen({
  slug,
  person,
  date,
  time,
  label,
  moved,
  composes,
}: {
  slug: string;
  person: string;
  date: string;
  time: string;
  /** The day label this clean is showing now: the skill's where it has not moved day, and
   * whatever was composed or typed where it has. */
  label: string;
  moved: boolean;
  /** Whether her document carries the skill's own weekday and month words, so a day moved to
   * can be said in Thai with nothing typed. */
  composes: boolean;
}) {
  const router = useRouter();
  const [day, setDay] = useState(date);
  const [hour, setHour] = useState(time);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // The published date is the first ten characters of the slug, because a slug is the date,
  // the hour and the house, and a moved clean keeps the slug it was published under.
  const published = slug.slice(0, 10);
  // Prefilled only where the words on the clean are already his. Where it still sits on its
  // published day they are the skill's words for that day, and offering them for another day
  // would invite leaving the wrong date in place.
  const saved = date === published ? "" : label;
  const [thai, setThai] = useState(saved);
  // Per control and not per clean, for the reason the control above gives.
  const ids = useId();
  const dayId = `${ids}-day`;
  const thaiId = `${ids}-thai`;

  async function act(payload: Record<string, string>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const error = await send({ person, slug, ...payload });
    setMessage(error);
    setBusy(false);
    if (!error) router.refresh();
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-muted" htmlFor={dayId}>
          Move it to
        </label>
        <input
          id={dayId}
          type="date"
          value={day}
          onChange={(event) => setDay(event.target.value)}
          className="rounded-box border border-hairline bg-bg px-2 py-1 text-sm text-text"
        />
        <input
          aria-label="The hour, as the schedule writes it"
          value={hour}
          placeholder="15.00"
          inputMode="numeric"
          maxLength={5}
          onChange={(event) => setHour(event.target.value)}
          className="w-20 rounded-box border border-hairline bg-bg px-2 py-1 text-sm text-text"
        />
        <button
          type="button"
          onClick={() => act({ action: "when", date: day, time: hour, label: thai })}
          // The words count as a change of their own, or a clean already on the right day at
          // the right hour could never be given the Thai date it is missing.
          disabled={busy || (day === date && hour === time && thai.trim() === saved.trim())}
          className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-bg disabled:opacity-40"
        >
          Move it
        </button>
        {moved ? (
          <button
            type="button"
            onClick={() => act({ action: "unwhen" })}
            disabled={busy}
            className="rounded-full border border-ink px-3 py-1.5 text-xs font-semibold text-text disabled:opacity-40"
          >
            Put it back
          </button>
        ) : null}
      </div>
      {day !== published ? (
        <div className="mt-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-muted" htmlFor={thaiId}>
              {composes ? "That day in Thai, if you want your own words" : "That day in Thai"}
            </label>
            <input
              id={thaiId}
              value={thai}
              maxLength={40}
              placeholder="อังคาร 15 ธค"
              onChange={(event) => setThai(event.target.value)}
              className="w-44 rounded-box border border-hairline bg-bg px-2 py-1 text-sm text-text"
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            {thai.trim()
              ? `Her screens will head that day "${thai.trim()}" and read the clean as "${thai.trim()} - ${hour}", in your words exactly. Nothing here checks that the day of the week matches ${day}.`
              : composes
                ? `Leave it empty and she reads ${day} in Thai anyway, composed from the words the schedule run published and checked against its own dates. Type something only to word it yourself.`
                : `Another day, so her Thai screens show this clean on ${day} as the hour alone, under no heading: her schedule was published before the run carried its Thai words, so there are none to compose from. Type one above and she reads it properly. An English phone reads the whole date either way.`}
          </p>
        </div>
      ) : null}
      {moved ? (
        <p className="mt-2 text-xs text-muted">
          Moved from {published}. The schedule run still publishes it then, and the LINE Note
          from that run still prints that hour.
        </p>
      ) : null}
      {message ? <p className="mt-2 text-xs text-deep-red">{message}</p> : null}
    </div>
  );
}

/**
 * Record that somebody said yes out loud, on a clean still waiting for an answer in the app.
 *
 * Paul, 27/12/2026: the admin needs to pass over the confirmation when they have already spoken
 * to the cleaner. It stands beside "not answered" rather than inside the fold, because that is
 * the word it answers. One tap and no second question: "Ask her again" under Change undoes it.
 */
export function CleaningConfirm({
  slug,
  person,
  date,
  time,
}: {
  slug: string;
  person: string;
  /** Where the clean stood when this page was drawn, so one that has moved since is refused. */
  date: string;
  time: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const help = useId();
  const name = person.charAt(0).toUpperCase() + person.slice(1);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const error = await send({ action: "confirm", person, slug, date, time });
    setMessage(error);
    setBusy(false);
    if (!error) router.refresh();
  }

  return (
    <>
      <span className="relative inline-flex">
        <button
          type="button"
          onClick={confirm}
          disabled={busy}
          aria-describedby={help}
          className="peer rounded-full border border-ink px-3 py-1 text-xs font-semibold text-text hover:bg-surface-2 disabled:opacity-40"
        >
          {name} said yes
        </button>
        {/* Ours rather than a `title`, which the browser shows late and never on a keyboard.
            Paul, 27/12/2026. */}
        <span
          id={help}
          role="tooltip"
          className="fixed inset-x-4 bottom-4 z-20 hidden rounded-box bg-ink px-3 py-2 text-xs font-normal text-bg peer-hover:block peer-focus-visible:block sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1.5 sm:w-64"
        >
          Press this when {name} has already told you yes, by phone or in person. The clean is
          marked accepted, and the app and LINE stop asking. To undo it, use “Ask her again”.
        </span>
      </span>
      {message ? <span className="text-xs text-deep-red">{message}</span> : null}
    </>
  );
}
