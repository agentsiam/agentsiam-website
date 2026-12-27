import { NextResponse } from "next/server";
import { currentSession } from "@/lib/admin/guard";
import { agreedShape, clearAnswer, confirmFor } from "@/lib/cleaning/accept";
import { clearMove, moveKey, moveVisit, readAssignments, scheduleFor } from "@/lib/cleaning/assign";
import { syncCancelled } from "@/lib/cleaning/cancelled";
import { addComment, cleanBody, VISIT_SLUG } from "@/lib/cleaning/comments";
import { amongPastCleans, forgetAhead } from "@/lib/cleaning/history";
import {
  PIN_SHAPE,
  createEnrolToken,
  pinSetAt,
  revokeDevice,
  setDeviceLabel,
  setPin,
} from "@/lib/cleaning/devices";
import { addDays, findVisit, todayInBangkok, type Visit } from "@/lib/cleaning/document";
import {
  MOVE_AHEAD_DAYS,
  calendarDate,
  cleanDayLabel,
  cleanTime,
  clearWhen,
  moveWhen,
} from "@/lib/cleaning/when";
import { linkLine, unlinkLine } from "@/lib/cleaning/line";
import { ourPhotoPaths } from "@/lib/cleaning/photos";
import { cleaningEnrolPath } from "@/lib/cleaning/routes";
import { PERSON_KEY } from "@/lib/cleaning/session";
import { CleaningStoreError, storeProblem } from "@/lib/cleaning/store";

export const runtime = "nodejs";

/**
 * The ten things Paul does to the cleaning app: issue a link, revoke a phone, name a
 * phone, set a PIN, answer somebody about a clean, give a clean somebody turned down to
 * another cleaner, give it back, which includes giving it back to the person who turned it
 * down, move a clean to another date or hour, record a yes somebody gave him out loud, and
 * say which LINE account is hers.
 *
 * Behind the admin session, because Paul is already signed in to one and a second sign-in
 * for the same person is a second thing to lose. **No door code passes through here.** The
 * codes live in the published document, which only the person they belong to can open, and
 * that has not changed. What has changed is that the last action reads one person's visits,
 * because answering a message about a clean means naming which clean, and a thread with no
 * job attached is a thread nobody can act on.
 *
 * The session is checked here as well as in src/proxy.ts, for the same reason every other
 * admin route checks it: the proxy reads a cookie and cannot be the only thing standing
 * in front of a route that mints an enrolment link.
 */
export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const problem = storeProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 503 });

  type Sent = {
    action?: unknown;
    person?: unknown;
    device?: unknown;
    /** A LINE user id to link to this person. Empty unlinks. */
    line?: unknown;
    label?: unknown;
    pin?: unknown;
    date?: unknown;
    time?: unknown;
    slug?: unknown;
    to?: unknown;
    body?: unknown;
    images?: unknown;
    image?: unknown;
    /** A comment to everyone on the job rather than to this person alone. Only `true` counts. */
    everyone?: unknown;
  };
  let sent: unknown;
  try {
    sent = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }
  // JSON that is not an object parses without complaint and has no fields to read. Until
  // 06/12/2026 a body of `null` got as far as reading the person off it, which threw outside
  // every handler below and answered an empty 500.
  if (typeof sent !== "object" || sent === null || Array.isArray(sent)) {
    return NextResponse.json(
      { error: "Malformed request. Send the action as a JSON object." },
      { status: 400 },
    );
  }
  const body = sent as Sent;

  const person = typeof body.person === "string" ? body.person : "";
  if (!PERSON_KEY.test(person)) {
    return NextResponse.json({ error: "That is not a roster key." }, { status: 400 });
  }

  try {
    if (body.action === "link") {
      // **Her PIN comes first, because the link is opened with it.** A link minted before
      // she has a code is a link nobody can use: the enrol screen would meet her with "no
      // code has been set for you yet" and nothing she could do about it.
      if (!(await pinSetAt(person))) {
        return NextResponse.json(
          { error: `${person} has no PIN yet, and the link is opened with it. Set one first.` },
          { status: 409 },
        );
      }
      const token = await createEnrolToken(person);
      return NextResponse.json({ url: enrolUrl(request, token) });
    }

    // **Moving a clean, and putting it back.** `person` is whoever's card the control is on, and
    // the clean is checked against her schedule as she sees it, because a clean already given
    // to her is not in her published document and moving it on is exactly what this is for.
    //
    // **A part of a clean, not the clean.** The cleaner and the laundry run on one job share its
    // slug, so what moves is the part of the person it was published to: hers, or, where it was
    // given to her, the giver's. Until 06/12/2026 a move was found by the slug alone, so moving
    // Ting's laundry run wrote over the move of Aun's clean on the same job.
    //
    // **Answers are forgotten where a clean arrives.** Whoever it reaches is asked about it
    // afresh: until 06/12/2026 a clean given back to somebody arrived with the yes she had given
    // before it left, already accepted, with no buttons. That clear is made under the lock the
    // move is written under, so she cannot answer in between. Where a clean leaves, her answer
    // is tidied away after the move: she can no longer see it, and a clean that comes back to
    // her arrives through one of the clears above.
    if (body.action === "assign" || body.action === "unassign") {
      const slug = typeof body.slug === "string" ? body.slug : "";
      if (!VISIT_SLUG.test(slug)) {
        return NextResponse.json({ error: "That is not a job." }, { status: 400 });
      }
      const today = todayInBangkok();

      // **Giving it back**, from the list of moved cleans. `person` is the one it was published
      // to. A page loaded before 06/12/2026 sends the one it was given to instead, so that is
      // looked for too rather than answering "ok" and moving nothing.
      if (body.action === "unassign") {
        const moves = await readAssignments();
        const move =
          moves.get(moveKey(slug, person)) ??
          [...moves.values()].find((one) => one.slug === slug && one.to === person);
        if (!move) return NextResponse.json({ ok: true });
        await clearMove(slug, move.from, today, () => clearAnswer(move.from, visitsOf(move.from), slug));
        await tidyLeaving(move.to, slug, today);
        return NextResponse.json({ ok: true });
      }

      const to = typeof body.to === "string" ? body.to : "";
      if (!PERSON_KEY.test(to)) {
        return NextResponse.json({ error: "That is not a roster key." }, { status: 400 });
      }
      // **Her schedule as she sees it**, not her published document, because a clean can be
      // moved on: Paul gives Da's Tuesday to Aun on the Monday and to ป้า on the Tuesday, and
      // by then it is not in Aun's published document at all.
      const hers = await scheduleFor(person);
      const visit = hers ? findVisit(hers.visits, slug) : null;
      if (!visit) {
        return NextResponse.json({ error: "That person has no such job." }, { status: 404 });
      }
      // **Who loses it stays the person it was published to**, however many times it moves.
      // The schedule run keeps publishing that clean to her on every run, so she is the one it
      // has to be taken off; recording the last holder instead would hand it back to the first
      // one the next time anybody looked.
      const from = visit.givenBy ?? person;

      // **Asking her again.** Paul, 19/11/2026: it does not have to go to somebody else. There
      // is nothing to move, so her answer is forgotten and the clean reaches her again as new
      // work. On a clean of her own, a move that has lapsed is cleared with it, so it cannot
      // come back into force if the clean changes back; on one given to her, the move is what
      // puts it in front of her and stays.
      if (to === person) {
        if (from === person) await clearMove(slug, person, today);
        await clearAnswer(person, visitsOf(person), slug);
        return NextResponse.json({ ok: true });
      }

      // **Back to the person it was published to**, from the card of the one holding it.
      if (to === from) {
        await clearMove(slug, from, today, () => clearAnswer(from, visitsOf(from), slug));
        await tidyLeaving(person, slug, today);
        return NextResponse.json({ ok: true });
      }

      // **To somebody else.** A read that failed is not "nothing published": it throws, and the
      // answer says the store did not answer rather than something untrue about her schedule.
      const result = await moveVisit({ slug, from, to, line: agreedShape(visit) }, today, () =>
        clearAnswer(to, visitsOf(to), slug),
      );
      if (result === "unpublished") {
        return NextResponse.json(
          { error: `Nothing is published for ${to}, so there is no schedule to add it to.` },
          { status: 409 },
        );
      }
      if (result === "holds") {
        return NextResponse.json(
          {
            error:
              `${to} already has a part in this job, and one person cannot hold two. ` +
              `Give hers to somebody else first.`,
          },
          { status: 409 },
        );
      }
      await tidyLeaving(person, slug, today);
      return NextResponse.json({ ok: true });
    }

    // **Moving a clean to another date or hour.** Paul, 20/11/2026: he needs to move it, and
    // moving it asks him again who it goes to. The second half is not written here: the shape
    // an assignment was made against carries the hour a clean was moved to, so this write
    // ends any standing assignment and the clean goes back to whoever it was published to,
    // waiting to be given out again. Both people on the job are asked again for the same
    // reason, which is what he asked for.
    //
    // **The shape stored with the move is the published one**, with any hour it has already
    // been moved to taken off. The overlay compares against the document, so a shape carrying
    // the last move would never match and a second move would silently do nothing.
    if (body.action === "when" || body.action === "unwhen") {
      const slug = typeof body.slug === "string" ? body.slug : "";
      if (!VISIT_SLUG.test(slug)) {
        return NextResponse.json({ error: "That is not a job." }, { status: 400 });
      }
      const today = todayInBangkok();
      if (body.action === "unwhen") {
        await clearWhen(slug, today);
        return NextResponse.json({ ok: true });
      }
      const date = calendarDate(body.date);
      const time = cleanTime(body.time);
      if (!date || !time) {
        return NextResponse.json(
          {
            error:
              "A move needs a date that is on the calendar, written like 2026-12-15, and an hour written like 15.00.",
          },
          { status: 400 },
        );
      }
      if (date < today) {
        return NextResponse.json(
          { error: "That date has gone, so nobody would ever see the clean." },
          { status: 409 },
        );
      }
      if (date > addDays(today, MOVE_AHEAD_DAYS)) {
        return NextResponse.json(
          { error: "That date is more than a year away. Pick one within the next year." },
          { status: 409 },
        );
      }
      // Her schedule as she sees it, the same way the assign action reads it, so a clean she
      // was given by somebody else can be moved as readily as one of her own.
      const hers = await scheduleFor(person);
      const visit = hers ? findVisit(hers.visits, slug) : null;
      if (!visit) {
        return NextResponse.json({ error: "That person has no such job." }, { status: 404 });
      }
      await moveWhen(
        {
          slug,
          date,
          time,
          shape: agreedShape({ ...visit, movedTo: undefined }),
          // His words for the new day, kept as he wrote them. Only ever read when the clean
          // moved to another day, because on the same day the published label is still true.
          label: cleanDayLabel(body.label),
        },
        today,
      );
      return NextResponse.json({ ok: true });
    }

    // **Recording a yes she gave out loud.** Paul, 27/12/2026. `confirmFor` holds the rules; the
    // date and hour the admin was looking at come with it, so a clean that moved meanwhile is
    // refused rather than confirmed at an hour nobody spoke about.
    if (body.action === "confirm") {
      const slug = typeof body.slug === "string" ? body.slug : "";
      const date = typeof body.date === "string" ? body.date : "";
      const time = typeof body.time === "string" ? body.time : "";
      if (!VISIT_SLUG.test(slug)) {
        return NextResponse.json({ error: "That is not a job." }, { status: 400 });
      }
      if (date < todayInBangkok()) {
        return NextResponse.json({ error: "That clean has already passed." }, { status: 409 });
      }
      const result = await confirmFor(person, visitsOf(person), slug, session.who, { date, time });
      if (result === "none") {
        return NextResponse.json({ error: "That person has no such job." }, { status: 404 });
      }
      if (result !== "ok") {
        return NextResponse.json(
          {
            error:
              result === "changed"
                ? "This clean has moved since you opened the page. Reload it and check the time."
                : "This clean was turned down in the app a moment ago. Reload the page.",
          },
          { status: 409 },
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "revoke") {
      const device = typeof body.device === "string" ? body.device : "";
      const gone = await revokeDevice(person, device);
      if (!gone) {
        return NextResponse.json({ error: "No such device for that person." }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    // **Naming a phone.** One person holds one record per browser, so two of them can be
    // one handset in LINE and in its own browser, and the agent strings barely differ. The
    // name is his, never hers: it is read on this screen and appears nowhere in the app.
    // An empty one removes it.
    if (body.action === "label") {
      const device = typeof body.device === "string" ? body.device : "";
      const label = typeof body.label === "string" ? body.label : "";
      if (!(await setDeviceLabel(person, device, label))) {
        return NextResponse.json({ error: "No such device for that person." }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "comment") {
      const slug = typeof body.slug === "string" ? body.slug : "";
      const text = cleanBody(body.body);
      // Checked against the shape this app writes, the same way her route checks hers.
      const images = ourPhotoPaths(body.images, body.image);
      if (!VISIT_SLUG.test(slug) || (!text && images.length === 0)) {
        return NextResponse.json(
          { error: "A comment needs a job, and words or a photo." },
          { status: 400 },
        );
      }
      // Her own schedule decides which jobs exist, exactly as it does on her phone. Paul
      // cannot start a thread on a job she does not have. Her schedule as she sees it, moves
      // included, and her past cleans out of the ledger, because those are the cleans his
      // page about her offers a comment on: until 06/12/2026 this read her published document
      // alone, so a clean given to her, and a past clean the run had dropped, which is where
      // the payslip goes, were both refused.
      const hers = await scheduleFor(person);
      const known =
        (hers !== null && findVisit(hers.visits, slug) !== null) ||
        (await amongPastCleans(person, slug, todayInBangkok()));
      if (!hers || !known) {
        return NextResponse.json({ error: "That person has no such job." }, { status: 404 });
      }
      const result = await addComment(slug, {
        by: "agentsiam",
        name: "AgentSiam",
        body: text,
        images,
        // To her alone unless he ticked it to everyone on the job. Paul, 21/11/2026.
        to: body.everyone === true ? null : person,
      });
      if (result !== "ok") {
        return NextResponse.json({ error: `The comment was not stored: ${result}.` }, { status: 409 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "line") {
      const userId = typeof body.line === "string" ? body.line : "";
      if (!userId) {
        await unlinkLine(person);
        return NextResponse.json({ ok: true });
      }
      const result = await linkLine(person, userId);
      if (result !== "ok") {
        const error =
          result === "taken"
            ? "That LINE account is already linked to somebody else."
            : "That person has not messaged the AgentSiam LINE account, or has blocked it.";
        return NextResponse.json({ error }, { status: 409 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "pin") {
      const pin = typeof body.pin === "string" ? body.pin : "";
      if (!PIN_SHAPE.test(pin)) {
        return NextResponse.json({ error: "A PIN is four to eight digits." }, { status: 400 });
      }
      await setPin(person, pin);
      return NextResponse.json({ ok: true });
    }
  } catch (error) {
    // **A store that did not answer changed nothing**, and says so. Every action above reads
    // before it writes and a failed read throws before the write, so this is a promise the
    // code keeps rather than a hope. Told apart from any other failure because the remedy is
    // different: this one is "try again", anything else is a bug.
    if (error instanceof CleaningStoreError) {
      return NextResponse.json(
        { error: `The store did not answer, so nothing was changed. Try again. (${error.message})` },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "That did not work." },
      { status: 500 },
    );
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

/** Her visits as they are at the moment her answers are rewritten, read under her own lock
 * by `clearAnswer`, so the clear is made against her schedule after the move rather than
 * before it. */
function visitsOf(person: string): () => Promise<Visit[]> {
  return async () => (await scheduleFor(person))?.visits ?? [];
}

/**
 * Tidy up after a clean that has just left her schedule, if the store answers: forget her
 * answer about it, and take it out of her ledger while it is still ahead of her.
 *
 * Best effort, because the move it follows has been made and the request has to say so. An
 * answer left behind is harmless: no screen reads an answer about a clean she does not hold,
 * the next answer she gives prunes it, and a clean that comes back to her has its answer
 * forgotten as it arrives. A ledger row left behind goes the next time she opens the app, and
 * no screen shows it before its day; what this adds is the case where she does not open the
 * app before that day, after which it would read as a clean she did.
 */
async function tidyLeaving(person: string, slug: string, today: string): Promise<void> {
  try {
    // First, because her yes is what says she had accepted the clean she has just lost, and the
    // clear takes it away. If this fails the yes stays, and her next screen finds it.
    await syncCancelled(person);
    await clearAnswer(person, visitsOf(person), slug);
  } catch {
    // Pruned on her next answer instead.
  }
  try {
    await forgetAhead(person, slug, today);
  } catch {
    // Dropped the next time she opens the app, which is enough if that is before the clean.
  }
}

/**
 * The link Paul pastes into LINE, absolute, because a relative path is not something a
 * person can tap out of a chat.
 *
 * Built from the host this request arrived on, which is whatever Paul has open: the live
 * domain from the live admin screen, localhost from a dev server. The app answers on one
 * host at one prefix, so there is no second shape for this link to take.
 *
 * It is not single-use, and it is not the secret either: she opens it with her PIN, in every
 * browser she wants the app in, and it stops working after thirty days.
 */
function enrolUrl(request: Request, token: string): string {
  return new URL(cleaningEnrolPath(token), request.url).toString();
}
