import {
  MAX_COMMENTS,
  MAX_PHOTOS_PER_COMMENT,
  VISIT_SLUG,
  cleanBody,
  photoList,
  visibleTo,
  type Comment,
  type CommentAuthor,
} from "./comment-shape";
import { get, keysUnder, set, withLock } from "./store";

/**
 * A conversation about one clean, between the person doing it and AgentSiam.
 *
 * Paul's instruction, 17/11/2026: a comment section where an AgentSiam colleague and the
 * cleaning lady can talk, like the comments under a post.
 *
 * **This is the first thing in the app the team can write into.** Everything until now ran
 * one way: the skill publishes, the app renders, and anything she had to say went back
 * through LINE. The one exception wrote no content, only the moment she last looked. So the
 * guards here are the feature, not paperwork around it.
 *
 * Five of them, and each one closes a specific hole:
 *
 *   - **A thread is per job, not per person.** Both people on a clean, the cleaner and the
 *     laundry round, see the same thread, because they are talking about the same house on
 *     the same afternoon. The key is the visit's own slug, which both of their documents
 *     carry identically. **Except what AgentSiam sends to one of them**, which since
 *     21/11/2026 carries `to` and is read by that person alone, because a payslip sent to
 *     the cleaner was readable by the laundry run beside her. The team's own messages carry
 *     no `to` and stay everyone's.
 *   - **A slug has to be in the asking person's own published document.** Checked by the
 *     two routes that write, not here: a document holds that person's jobs and nobody
 *     else's, so it is the one list that cannot be argued with. Without it, a slug is a
 *     guessable string and another person's thread is a request away.
 *   - **One key per comment, never a list rewritten in place.** Two people typing at once
 *     would otherwise mean one of them silently losing what they wrote, and the case this
 *     exists for is exactly two people talking at once.
 *   - **A cap per thread and a cap per comment.** A phone somebody else is holding cannot
 *     fill the store, and nothing here holds an essay. The thread's count and the write that
 *     follows it run under one lock per thread, since 06/12/2026: counted apart from the
 *     write, fifteen comments sent at once to a thread five short of the cap took it past.
 *   - **A deadline.** Longer than the schedule's, because a conversation about a clean
 *     outlives the schedule it was on, and short enough that this does not become a filing
 *     cabinet nobody empties.
 *
 * Nothing in here is rendered as HTML anywhere: a comment is text in a React child, which
 * is escaped, and it is never put in a URL, a header or a key.
 *
 * The shape and the limits are `comment-shape.ts`, which has nothing underneath it, so the
 * box she types into can agree with this module without dragging the store into a phone's
 * bundle. Re-exported here because every server-side caller wants both halves and should
 * not have to know there are two files.
 */

export type { Comment, CommentAuthor };
export { MAX_COMMENT_LENGTH, MAX_COMMENTS, VISIT_SLUG, cleanBody } from "./comment-shape";

export const COMMENT_PREFIX = "cleaning:comment:";
/** One key per photo on a private comment, naming the one person who may open it. The photo
 * route has a pathname and nothing else, so this is how it knows. A shared photo has none. */
export const PRIVATE_PHOTO_PREFIX = "cleaning:photo-private:";

/** Four months. A conversation about a clean outlives the schedule it sat on, and this is
 * not a filing cabinet. */
const COMMENT_TTL_SECONDS = 60 * 60 * 24 * 120;

function threadPrefix(slug: string): string {
  return `${COMMENT_PREFIX}${slug}:`;
}

function parse(raw: string | null, id: string): Comment | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const at = typeof value.at === "string" ? value.at : "";
    const by: CommentAuthor = value.by === "agentsiam" ? "agentsiam" : "team";
    const name = typeof value.name === "string" ? value.name : "";
    const body = typeof value.body === "string" ? value.body : "";
    // Both shapes: a list since 18/11/2026, a single `image` before it.
    const images = photoList(value.images, value.image);
    // Absent on everything written before 21/11/2026, which reads as everyone on the job.
    const to = typeof value.to === "string" && value.to.length > 0 ? value.to : null;
    // Words or a photograph, never neither: a comment with nothing in it is a storage
    // accident.
    if (!at || (!body && images.length === 0)) return null;
    return { id, at, by, name, body, images, to };
  } catch {
    return null;
  }
}

/**
 * One job's thread, oldest first.
 *
 * The id carries the millisecond it was written, so sorting the keys is sorting the
 * conversation. A comment that cannot be read back is dropped rather than rendered as a
 * gap: half a thread is better than a screen that says something was said and will not say
 * what.
 *
 * **Read as one person, always.** There is no unfiltered read: her phone asks as her, and
 * Paul's page about her asks as her too, so his screen shows exactly what hers does.
 */
export async function listComments(slug: string, reader: string): Promise<Comment[]> {
  if (!VISIT_SLUG.test(slug)) return [];
  const prefix = threadPrefix(slug);
  const keys = (await keysUnder(prefix)).sort();
  const comments: Comment[] = [];
  for (const key of keys) {
    const comment = parse(await get(key), key.slice(prefix.length));
    if (comment && visibleTo(comment, reader)) comments.push(comment);
  }
  return comments;
}

export type AddResult = "ok" | "full" | "empty" | "bad-slug";

/**
 * Add one comment to a job's thread.
 *
 * The caller has already decided that this person may write here. This decides only whether
 * what they wrote can be stored, and says which answer it gave rather than throwing, so a
 * full thread and an unreachable store do not arrive at a screen as the same thing.
 */
export async function addComment(
  slug: string,
  comment: {
    by: CommentAuthor;
    name: string;
    body: string;
    images?: string[];
    /** One person's key for a private comment; absent or null for everyone on the job. */
    to?: string | null;
  },
): Promise<AddResult> {
  if (!VISIT_SLUG.test(slug)) return "bad-slug";
  const body = cleanBody(comment.body);
  const images = (comment.images ?? []).slice(0, MAX_PHOTOS_PER_COMMENT);
  // Photographs on their own are a comment: finishing a house and showing it is the case
  // this was asked for. Nothing at all is not.
  if (!body && images.length === 0) return "empty";

  // The count and the write together, under the thread's own lock. The comments themselves
  // stay one key each, so this lock guards the cap and nothing else: two people writing at
  // once still both get written, one after the other.
  return withLock(`comment:${slug}`, async (): Promise<AddResult> => {
    const existing = await keysUnder(threadPrefix(slug));
    if (existing.length >= MAX_COMMENTS) return "full";

    const at = new Date();
    // The millisecond, so the key sorts, and six random characters so two people writing in
    // the same millisecond cannot write over each other.
    const id = `${at.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
    const to = comment.to ?? null;
    const stored: Omit<Comment, "id"> = {
      at: at.toISOString(),
      by: comment.by,
      name: comment.name,
      body,
      images,
      to,
    };
    // The photos' owner first, so there is no moment when a private photo is on a comment
    // and the route that serves it does not yet know whose it is.
    if (to) {
      for (const path of images) {
        await set(`${PRIVATE_PHOTO_PREFIX}${path}`, to, COMMENT_TTL_SECONDS);
      }
    }
    await set(`${threadPrefix(slug)}${id}`, JSON.stringify(stored), COMMENT_TTL_SECONDS);
    return "ok";
  });
}

/** The one person who may open a photo on a private comment, or null for a shared one. */
export async function privatePhotoOwner(path: string): Promise<string | null> {
  return (await get(`${PRIVATE_PHOTO_PREFIX}${path}`)) || null;
}
