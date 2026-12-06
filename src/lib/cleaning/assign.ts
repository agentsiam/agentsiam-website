import {
  parseDocument,
  sortVisits,
  visitSlug,
  type TeamDocument,
  type Visit,
  type VisitPerson,
} from "./document";
import { sameClean } from "./accept";
import { plainLine } from "./english";
import { ASSIGN_KEY, getJson, readNote, set, withLock } from "./store";
import { dayWordsOf } from "./thai-date";
import { applyWhen, readWhenMoves, type WhenMove } from "./when";

/**
 * A clean moved from the person it was published to, to somebody else.
 *
 * Paul, 18/11/2026: the cleaners are freelancers, so turning a clean down is an option they
 * have, and a clean one of them turns down has to go back to the admin for him to give to
 * another cleaner. The decline half of that shipped first and left the clean nowhere: off her
 * screens, on nobody else's, waiting in a red block on his screen. This is the other half.
 *
 * **It is an override and not a schedule.** The rule that decides who cleans what is still the
 * `cleaning-schedule` skill's, and this app still holds none: every run rebuilds from the
 * property's own file and republishes the clean to the same person. What this record does is
 * sit over the top of that, on every render, for as long as it stands. So a move survives the
 * next run, and the next ten.
 *
 * **What it cannot reach is the LINE Note.** The skill renders that from the same run, so the
 * Note Paul pastes still prints the clean under the name of the person it was published to
 * until the skill reads this record at build time. That disagreement is the price of the
 * button, it is the second one this evening after a declined clean leaving her screens, and it
 * is in README's known gaps. The app and the Note were identical by construction until today.
 *
 * **A move is about one person's part of a clean and not about the hour.** A slug is the date,
 * the hour and the house, which the cleaner and the laundry run on one job share, so a move is
 * kept and found by the slug and the person it was taken from together. Paul, 19/11/2026:
 * reassigning the cleaning between Da and Aun does not reassign Ting, and a laundry run Ting
 * has already accepted stands until she cancels it. Until 06/12/2026 the record kept one move
 * per slug, so moving Ting's laundry run wrote over the move of Aun's clean on the same job,
 * and putting either back put back both.
 *
 * **A door code is never moved with the clean.** The access block in a document carries that
 * person's own code for that house, and per-person codes exist so that a lost phone costs one
 * lock slot. So the house, its address and its map travel with a moved clean and the codes do
 * not: the new cleaner sees the code only where her own document already carries one for that
 * house. The admin screen says so before Paul moves it, because a cleaner at a gate with no
 * number is the failure this whole app was built to end.
 *
 * **The line travels differently.** A job line is finished text rendered by the skill and it
 * names the person it was published to, so carrying it unchanged to somebody else would tell
 * her the clean is Aun's. A moved clean therefore carries the day label and the time, which are
 * two other fields of the same published visit; `plainLine` in src/lib/cleaning/english.ts is
 * what builds it, and since 19/11/2026 that is what every screen prints for every clean anyway.
 */

/** One move. `line` is what the clean read when it was moved: a clean whose line has since
 * changed is a different clean, and the move lapses rather than binding somebody to work
 * nobody showed her. The same rule as the accept record, for the same reason. */
export type Assignment = {
  slug: string;
  from: string;
  to: string;
  line: string;
  at: string;
};

type Stored = [slug: string, from: string, to: string, line: string, at: string];

/** As long as the accept record's, and refreshed on every write. A published schedule runs
 * months ahead, and an override that expired under a clean still in front of her would hand
 * that clean back to the person who turned it down, silently. */
const ASSIGN_TTL = 60 * 60 * 24 * 400;

function entries(value: unknown): Stored[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (one): one is Stored =>
      Array.isArray(one) && one.length === 5 && one.every((part) => typeof part === "string"),
  );
}

/**
 * Where one person's part of one clean is kept: the slug and the person it was taken from.
 *
 * Both, because the cleaner and the laundry run on one job share the slug and are moved
 * separately. Rows were already stored with both and are read exactly as before; what
 * changed on 06/12/2026 is that two rows with one slug no longer stand in for each other.
 */
export function moveKey(slug: string, from: string): string {
  return `${slug} ${from}`;
}

/**
 * Every move that stands, by `moveKey`.
 *
 * **A store that does not answer is an error here, never "nothing is moved".** It was the
 * second until 06/12/2026, on the argument that a clean then reads as belonging to the
 * person it was published to, which is what the LINE Note says too. That held for a screen
 * and was a disaster for a write: giving a clean away reads this record, changes one row and
 * writes the whole record back, so one failed read put every clean Paul had given away back
 * with the person who turned it down, and answered "ok". The read and the write share this
 * function, so it throws, and the request fails and says so.
 *
 * A row that moves a clean from somebody to herself is read as no move, which is what every
 * screen already made of it. Only the old one-row-per-slug record wrote one, when giving a
 * clean back to the person it was published to from another cleaner's card.
 */
export async function readAssignments(): Promise<Map<string, Assignment>> {
  const record = (await getJson(ASSIGN_KEY)) as { moved?: unknown } | null;
  const stored = entries(record?.moved).filter(([, from, to]) => from !== to);
  return new Map(
    stored.map(([slug, from, to, line, at]) => [moveKey(slug, from), { slug, from, to, line, at }]),
  );
}

/**
 * The later of the day a clean was published for and the day it was moved to.
 *
 * What a row is pruned on, the same rule src/lib/cleaning/when.ts keeps for its own record.
 * Pruning on the published date alone threw away a move made on a clean that had been pushed
 * forward past it: giving it to somebody else answered "ok" and stored nothing, and a move
 * already standing vanished on the next write of anything else.
 */
function lastDay(slug: string, whens: Map<string, WhenMove>): string {
  const published = slug.slice(0, 10);
  const moved = whens.get(slug)?.date;
  return moved && moved > published ? moved : published;
}

async function write(moves: Map<string, Assignment>, today: string): Promise<void> {
  // Read as strictly as the record itself, under the same lock as the write: a failed read
  // here would prune every move on a clean pushed forward in time.
  const whens = await readWhenMoves();
  const kept = [...moves.values()]
    .filter((move) => move.from !== move.to && lastDay(move.slug, whens) >= today)
    .map((move) => [move.slug, move.from, move.to, move.line, move.at] as Stored);
  await set(ASSIGN_KEY, JSON.stringify({ moved: kept }), ASSIGN_TTL);
}

/** The lock every change to this record is made under, so two of Paul's moves made at once
 * are both kept rather than the second writing back a record without the first. */
const ASSIGN_LOCK = "assign";

/** What came of giving a part of a clean to somebody. */
export type MoveResult =
  /** Moved. */
  | "ok"
  /** Nothing is published for the person it was to go to, so there is no schedule to put it on. */
  | "unpublished"
  /** She already holds a part of this job, and one person cannot hold two parts of one slug. */
  | "holds";

/**
 * Give one person's part of a clean to somebody else, or move it on again.
 *
 * One row per part, so the last word wins and a part is never on two schedules. **It refuses
 * to give a part to somebody who already holds one of the same job**: the cleaner and the
 * laundry run on one job share the slug, and every record this app keeps about a clean, her
 * answer, the thread, the ledger and the job's own address, is keyed on it, so two parts on
 * one schedule would be one clean drawn twice and answered once. Checked under the lock, so
 * two moves made at once cannot both put a part of the same job on one schedule.
 *
 * `arriving` runs under the same lock once the move is known to be allowed and before it is
 * written. It is where the route forgets the answer of the person the clean is reaching, at a
 * moment when she cannot be answering about it, because it is not on her schedule yet.
 */
export async function moveVisit(
  move: Omit<Assignment, "at">,
  today: string,
  arriving?: () => Promise<void>,
): Promise<MoveResult> {
  return withLock(ASSIGN_LOCK, async () => {
    const theirs = await scheduleFor(move.to);
    if (!theirs) return "unpublished";
    if (theirs.visits.some((visit) => visitSlug(visit) === move.slug)) return "holds";
    await arriving?.();
    const moves = await readAssignments();
    moves.set(moveKey(move.slug, move.from), { ...move, at: new Date().toISOString() });
    await write(moves, today);
    return "ok";
  });
}

/** Give one person's part of a clean back to her, which is where the skill published it.
 * `arriving` runs under the lock before the write, for the reason `moveVisit` gives. */
export async function clearMove(
  slug: string,
  from: string,
  today: string,
  arriving?: () => Promise<void>,
): Promise<void> {
  await withLock(ASSIGN_LOCK, async () => {
    await arriving?.();
    const moves = await readAssignments();
    moves.delete(moveKey(slug, from));
    await write(moves, today);
  });
}

/** Whether this move still stands against the clean as it is published now, by the same test
 * the accept record uses: the hour, the house, the kind of clean and what is asked for, and
 * never who else is on it. A clean that gained a cot is a different clean and goes back to
 * the person the skill published it to; a clean whose colleague changed is not.
 *
 * Exported because Paul's overview has to ask the same question and once asked it its own way:
 * it compared the stored line with the published one, so every move the admin screen records,
 * which stores the agreed shape, was missed and the clean stayed listed as turned down. */
export function moveHolds(move: Assignment | undefined, visit: Visit): boolean {
  return Boolean(move && sameClean(move.line, visit));
}

/** Whether this person's clean has been given to somebody else: the move stands, and it was
 * taken from her. A slug is the date, the hour and the house, so the clean and the laundry run
 * on one job share it, and the laundry colleague of a moved clean has not been moved. Paul's
 * overview asks this, with the move found by `moveKey` for her; the schedules below ask the
 * same two halves inline. */
export function movedAway(move: Assignment | undefined, person: string, visit: Visit): boolean {
  return Boolean(move && move.from === person && moveHolds(move, visit));
}

/**
 * One person's schedule as her screens must show it, with every move applied.
 *
 * **Everything that reads a schedule goes through this**, her five screens and the four routes
 * that write about a visit, because a route that read the published document instead would
 * refuse the comment, the photograph or the acceptance of a clean she can see on her screen.
 * The one exception is Paul's own first screen, which reads the published documents directly:
 * it is the screen that shows him what the skill said before he moved anything.
 *
 * It reads two extra keys, and one more document per person who has given her work. With
 * nothing moved it is two extra reads and the published document, unchanged.
 *
 * **A move of the hour is applied first, to every document this touches**, because it changes
 * what a clean is rather than whose it is: src/lib/cleaning/when.ts. One consequence is worth
 * knowing and is what Paul asked for. The shape an assignment was made against carries the
 * hour a clean was moved to, so moving the hour ends any standing assignment and the clean
 * goes back to the person the skill published it to, waiting to be given out again.
 */
export async function scheduleFor(person: string): Promise<TeamDocument | null> {
  const published = parseDocument(await readNote(person));
  if (!published) return published;
  const whens = await readWhenMoves();
  const own: TeamDocument = {
    ...published,
    visits: applyWhen(published.visits, whens, dayWordsOf(published) ?? undefined),
  };
  const moves = await readAssignments();
  if (moves.size === 0) return own;

  // **Only the person it was taken from loses it.** A slug is the date, the hour and the
  // house, so the laundry run and the clean on one job share one: the move is found by the
  // slug and her together, so moving the clean from Da to Aun leaves Ting's laundry where it
  // is. Paul, 19/11/2026: reassigning the cleaning does not reassign Ting.
  const mine = own.visits.filter(
    (visit) => !moveHolds(moves.get(moveKey(visitSlug(visit), person)), visit),
  );

  // Every document read on the way, her own first, so a giver's or a colleague's is read once
  // and a colleague's name is looked for in her own document before anybody else's.
  const documents = new Map<string, TeamDocument | null>([[person, published]]);
  const donors = new Set([...moves.values()].filter((move) => move.to === person).map((m) => m.from));
  const extra: Visit[] = [];
  const properties = [...own.properties];
  for (const donor of donors) {
    // Read as strictly as her own document. A donor's document that could not be read was
    // skipped until 06/12/2026, which took the clean off this screen as if it had not been
    // given to her, and a route reading her schedule then refused her answer about it.
    const document = parseDocument(await readNote(donor));
    documents.set(donor, document);
    if (!document) continue;
    for (const visit of applyWhen(document.visits, whens, dayWordsOf(document) ?? undefined)) {
      const move = moves.get(moveKey(visitSlug(visit), donor));
      // This donor's own part, and only if it is this person it was given to. The donor's
      // laundry colleague shares the slug and has a key of her own.
      if (!move || move.to !== person || !moveHolds(move, visit)) continue;
      // The stored line goes too, not only what the screens draw. Every screen prints
      // `plainLine` now, so this changes nothing on one; what it changes is the line the
      // accept record writes down and the line Paul's own screens print, neither of which
      // should carry the name of the cleaner who turned it down.
      extra.push({ ...visit, line: plainLine(visit), givenBy: donor });
      // The house, so her screen can say which gate and put the address on a map. Never the
      // access block beside it: those are her colleague's own door codes.
      const house = document.properties.find((one) => one.id === visit.property);
      if (house && !properties.some((one) => one.id === house.id)) properties.push(house);
    }
  }

  const visits = await withColleaguesNow(person, sortVisits([...mine, ...extra]), moves, whens, documents);
  return { ...own, visits, properties };
}

/**
 * Her visits, with each colleague whose part of the job Paul gave away replaced by the person
 * who has it now.
 *
 * The people on a visit are published with it, so until 06/12/2026 the laundry run beside a
 * clean that had been given from Aun to Da still read "cleaning: Aun", with Aun's number, and
 * would have rung the wrong woman about the right house. A colleague is replaced only where
 * the move of her part still stands against her own copy of the clean, which takes reading
 * her document; the person who has it now is named from the people on this person's own
 * visits first, then from anybody else's, and from her own document's name with no number
 * when nobody's visits carry her.
 */
async function withColleaguesNow(
  person: string,
  visits: Visit[],
  moves: Map<string, Assignment>,
  whens: Map<string, WhenMove>,
  documents: Map<string, TeamDocument | null>,
): Promise<Visit[]> {
  const slugs = new Set(visits.map((visit) => visitSlug(visit)));
  const elsewhere = [...moves.values()].filter((move) => move.from !== person && slugs.has(move.slug));
  if (elsewhere.length === 0) return visits;

  const documentOf = async (who: string): Promise<TeamDocument | null> => {
    if (!documents.has(who)) documents.set(who, parseDocument(await readNote(who)));
    return documents.get(who) ?? null;
  };

  // Who holds each part now, by `moveKey`, for the moves that still stand.
  const holder = new Map<string, string>();
  for (const move of elsewhere) {
    const document = await documentOf(move.from);
    if (!document) continue;
    const theirs = applyWhen(document.visits, whens, dayWordsOf(document) ?? undefined).find(
      (visit) => visitSlug(visit) === move.slug,
    );
    if (theirs && moveHolds(move, theirs)) holder.set(moveKey(move.slug, move.from), move.to);
  }
  if (holder.size === 0) return visits;

  const named = new Map<string, Omit<VisitPerson, "roleLabel">>();
  const personNamed = async (who: string): Promise<Omit<VisitPerson, "roleLabel">> => {
    const known = named.get(who);
    if (known) return known;
    let found: Omit<VisitPerson, "roleLabel"> | null = null;
    for (const document of documents.values()) {
      for (const visit of document?.visits ?? []) {
        const entry = visit.with.find((one) => one.key === who);
        if (entry) {
          found = { key: who, name: entry.name, phone: entry.phone };
          break;
        }
      }
      if (found) break;
    }
    found ??= { key: who, name: (await documentOf(who))?.name ?? who, phone: null };
    named.set(who, found);
    return found;
  };

  const changed: Visit[] = [];
  for (const visit of visits) {
    const slug = visitSlug(visit);
    if (!visit.with.some((one) => one.key && holder.has(moveKey(slug, one.key)))) {
      changed.push(visit);
      continue;
    }
    const people: VisitPerson[] = [];
    for (const one of visit.with) {
      const now = one.key ? holder.get(moveKey(slug, one.key)) : undefined;
      if (!now) people.push(one);
      // Her part of the job is the one she is doing, not a colleague's.
      else if (now !== person) people.push({ ...(await personNamed(now)), roleLabel: one.roleLabel });
    }
    changed.push({ ...visit, with: people });
  }
  return changed;
}
