/**
 * The document store, read and written from the admin.
 *
 * Paul's decision of 11/11/2026: the shortlist lives in files in the document store, not in
 * a database. renter-leads.csv stays the source of truth for the lead itself; the candidates
 * live one JSON file per lead beside it, the inquiry as it arrived lives in another, and the
 * blocked-operator list is a file in the same folder. Every save is a commit, so git
 * history is the audit trail and Claude can still read a candidate.
 *
 * Three writers now, not one: a person in the admin, a person or Claude editing a file by
 * hand in the document store, and the public request form through /api/stay-request, which
 * appends a lead row and writes its inquiry record before any notification is sent.
 *
 * Two backends, picked from the environment and never mixed:
 *
 *   CRM_GITHUB_TOKEN set  -> the GitHub contents API, which is how production works. A
 *                            fine-grained token limited to agentsiam-consulting with
 *                            contents read and write, and nothing else.
 *   CRM_LOCAL_PATH set    -> the checkout on this disk, which is how `npm run dev` works.
 *                            Writes land in the working tree and are committed by hand.
 *
 * Neither set is not a fallback to an empty list. The store says it is not configured and
 * the screen says so too: a lookup that reaches across a boundary and finds its source
 * absent stops rather than passing with partial data.
 *
 * Node only. The filesystem import would break the edge bundle, so nothing on the edge,
 * src/proxy.ts included, may import this file.
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, join, resolve } from "node:path";
import { todayInBangkok } from "@/lib/cleaning/document";
import { CONTACT_EMAIL } from "@/lib/site";
import { erasedContact, erasedLead, eraseRefusal, mentions, type Trace } from "./erase-rules";
import { appendCsvRow, csvColumn, linesOfId, nextId, parseCsvObjects, updateCsvRow } from "./csv";
import type { BlockedList } from "./blocked";
import type { GuestReviewFile } from "@/lib/guest-reviews/types";
import {
  joinDocument,
  readValue,
  setValue,
  splitDocument,
  type Document,
} from "./frontmatter";
import {
  ACTIVITY_SOURCES,
  ACTIVITY_TYPES,
  addOfferedTo,
  appendHistory,
  emptyCandidate,
  normalisedName,
  poolFactsFromCandidate,
  today,
} from "./types";
import type {
  ActivityEntry,
  ActivityLog,
  Candidate,
  Contact,
  Inquiry,
  Lead,
  OwnerInquiry,
  Opportunity,
  OwnerLead,
  Partner,
  PoolProperty,
  Registration,
  Shortlist,
} from "./types";
import { parseStageTable, type StageGuideRow } from "./stage-guide";
import {
  availabilityInputProblem,
  correctionProblem,
  standingAnswers,
  WITHDRAWN,
  type AvailabilityEntry,
  type AvailabilityInput,
} from "./availability";
import { contactsSharingHandle, handleKeys, leadHandleKeys, lineIdKey } from "./contact-keys";
import { describeRowChange } from "./change-words";
import type { People } from "./property-person";
import { changePageList, PAGE_FILE, readPageList, type LivePhoto, type PageChange, type PageList } from "./page-photos";
import { NO_EVIDENCE, type PhotoTag, type PropertyEvidence } from "./property-status";
import type { SheetWords } from "@/lib/pdf/sheet";
import {
  CLIENT,
  CONTACT,
  DEAL,
  dealProblem,
  OPPORTUNITY,
  opportunityMoveProblem,
  opportunityRowProblem,
  OWNER,
  PARTNER,
  PROPERTY,
  REGISTRATION,
  RENTER,
  type RecordSpec,
} from "./records";

const REPO = process.env.CRM_REPO ?? "agentsiam/agentsiam-consulting";
const BRANCH = process.env.CRM_BRANCH ?? "main";
const TOKEN = process.env.CRM_GITHUB_TOKEN ?? "";
const LOCAL = process.env.CRM_LOCAL_PATH ?? "";

/** The CRM folder inside the document store. One place, so a rename is one edit. */
const CRM = "as-salesmarketing/01-crm";

export const LEADS_FILE = `${CRM}/renter-leads.csv`;
export const OWNERS_FILE = `${CRM}/leads.csv`;
export const POOL_FILE = `${CRM}/property-pool.csv`;
export const BLOCKED_FILE = `${CRM}/blocked-operators.json`;
export const PARTNERS_FILE = `${CRM}/partners.csv`;
export const REGISTRATIONS_FILE = `${CRM}/partner-registrations.csv`;
export const CLIENTS_DIR = `${CRM}/clients`;
export const CLIENT_TEMPLATE = `${CRM}/clients/_template.md`;
/** Added by phase 1 of the CRM migration (06/12/2026). Written by nothing in the admin or the
 * agent API until phase 3: the functions below exist so they can be tested first. */
export const CONTACTS_FILE = `${CRM}/contacts.csv`;
export const OPPORTUNITIES_FILE = `${CRM}/opportunities.csv`;
export const DEALS_DIR = `${CRM}/deals`;
export const DEAL_TEMPLATE = `${CRM}/deals/_template.md`;
export const ACTIVITY_DIR = `${CRM}/activity`;

/** Lead IDs are `G-####` and nothing else. This is the only thing standing between a
 * crafted URL and an arbitrary path in the document store, so it is strict rather than
 * tolerant. Digits only, and at least four: `nextId` goes on to G-10000 after G-9999, and a
 * pattern of exactly four would leave that lead in the file and unreachable. */
export const LEAD_ID = /^G-\d{4,}$/;

/** Owner leads and pool properties, the same shape and the same rule: assigned once, never
 * reused, so a deleted row does not hand its id to the next one. */
export const OWNER_ID = /^L-\d{4,}$/;
export const PROPERTY_ID = /^P-\d{4,}$/;
export const CLIENT_ID = /^C-\d{4,}$/;
export const PARTNER_ID = /^PT-\d{4,}$/;
export const REGISTRATION_ID = /^RG-\d{4,}$/;
export const CONTACT_ID = /^CT-\d{4,}$/;
export const OPPORTUNITY_ID = /^O-\d{4,}$/;
export const DEAL_ID = /^D-\d{4,}$/;
/** The records an activity log can belong to. Like LEAD_ID, the only thing between a crafted
 * ID and an arbitrary path, so strict. */
export const ACTIVITY_RECORD_ID = /^(?:L|G|P|PT|RG|CT|O|D)-\d{4,}$/;

export function shortlistFile(leadId: string): string {
  if (!LEAD_ID.test(leadId)) throw new StoreError(`Not a lead ID: ${leadId}`);
  return `${CRM}/shortlists/${leadId}.json`;
}

/** One owner enquiry as it arrived, beside leads.csv. See the OwnerInquiry type. */
export function ownerInquiryFile(leadId: string): string {
  if (!OWNER_ID.test(leadId)) throw new StoreError(`Not an owner lead ID: ${leadId}`);
  return `${CRM}/owner-inquiries/${leadId}.json`;
}

/** One inquiry as it arrived, beside the shortlist it will grow. See the Inquiry type. */
export function inquiryFile(leadId: string): string {
  if (!LEAD_ID.test(leadId)) throw new StoreError(`Not a lead ID: ${leadId}`);
  return `${CRM}/inquiries/${leadId}.json`;
}

export class StoreError extends Error {}

/** A save refused by a rule it is held to inside the write attempt, such as one partner per
 * property. The request's fault, unlike a store that cannot be reached. */
export class RefusedError extends StoreError {}

/**
 * A save made against values someone else has changed since the page was opened. `changed`
 * names those fields by column, so the page can keep the person's edits on screen and say
 * which fields moved under them.
 */
/** A contact refused because an active contact already holds one of its handles. The caller
 * may save again saying the two are different people. */
export class DuplicateContactError extends RefusedError {
  constructor(
    message: string,
    readonly matches: string[],
  ) {
    super(message);
  }
}

export class StaleError extends StoreError {
  changed: string[];
  constructor(message: string, changed: string[]) {
    super(message);
    this.changed = changed;
  }
}

export type StoreMode = "github" | "local" | "none";

export function storeMode(): StoreMode {
  if (TOKEN) return "github";
  if (LOCAL) return "local";
  return "none";
}

/** What is missing, in words, for the screen to print. Null when the store is usable. */
export function storeProblem(): string | null {
  if (storeMode() !== "none") return null;
  return (
    "The document store is not configured, so there is nothing to read. Set CRM_GITHUB_TOKEN " +
    "to a fine-grained GitHub token with contents read and write on agentsiam-consulting, or " +
    "CRM_LOCAL_PATH to a checkout of it on this machine."
  );
}

function requireStore(): StoreMode {
  const mode = storeMode();
  if (mode === "none") throw new StoreError(storeProblem() as string);
  return mode;
}

type Stored = { text: string; sha: string | null };

function localPath(path: string): string {
  const root = resolve(/* turbopackIgnore: true */ LOCAL);
  const full = resolve(join(root, path));
  // Belt and braces behind LEAD_ID: a path that escapes the checkout is a bug, not a file.
  if (full !== root && !full.startsWith(`${root}/`)) {
    throw new StoreError(`Path outside the document store: ${path}`);
  }
  return full;
}

async function readStored(path: string): Promise<Stored | null> {
  const mode = requireStore();

  if (mode === "local") {
    try {
      return { text: await readFile(localPath(path), "utf8"), sha: null };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  const response = await fetch(
    `https://api.github.com/repos/${REPO}/contents/${encodeURI(path)}?ref=${encodeURIComponent(BRANCH)}`,
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      // Never cached. A stale shortlist would be written back over a newer one.
      cache: "no-store",
    },
  );

  if (response.status === 404) {
    await failUnlessRepoIsReachable(path);
    return null;
  }
  if (!response.ok) {
    throw new StoreError(
      `GitHub answered ${response.status} reading ${path}. ${await shortBody(response)}`,
    );
  }

  const body = (await response.json()) as { content?: string; encoding?: string; sha?: string };
  if (body.encoding === "base64" && typeof body.content === "string") {
    return {
      text: Buffer.from(body.content, "base64").toString("utf8"),
      sha: body.sha ?? null,
    };
  }
  // Over one megabyte, the contents API still answers with the file's sha but leaves the
  // content out, with encoding "none". GitHub's documented way to those bytes is the Git
  // blobs API, which serves blobs up to 100 MB. It is asked by that same sha, so the text
  // read is exactly the version the write will be checked against.
  if (body.encoding === "none" && typeof body.sha === "string" && body.sha) {
    return { text: await readBlob(path, body.sha), sha: body.sha };
  }
  throw new StoreError(`GitHub returned ${path} in an encoding this cannot read.`);
}

/** A file's bytes by its blob sha, for a file too large for the contents API to include. */
async function readBlob(path: string, sha: string): Promise<string> {
  const response = await fetch(`https://api.github.com/repos/${REPO}/git/blobs/${encodeURIComponent(sha)}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new StoreError(
      `GitHub answered ${response.status} reading ${path}, which is over one megabyte and so is read as a blob. ${await shortBody(response)}`,
    );
  }
  const blob = (await response.json()) as { content?: string; encoding?: string };
  if (blob.encoding !== "base64" || typeof blob.content !== "string") {
    throw new StoreError(`GitHub returned ${path} in an encoding this cannot read.`);
  }
  return Buffer.from(blob.content, "base64").toString("utf8");
}

/** Set once the repository has answered for this process. A token that can see it keeps
 * seeing it, and a 404 on a shortlist that genuinely does not exist yet is common enough
 * that asking GitHub about the repository every time would be a second request for nothing. */
let repositoryIsReachable = false;

/**
 * A 404 from the contents API carries two meanings that look identical from here: the file
 * is not there, or this token cannot see the repository at all. A fine-grained token left on
 * "Public repositories" gets the second one against a private document store, and calling
 * that a missing file sends whoever reads the screen looking for the wrong thing entirely.
 *
 * So before believing a path is absent, ask after the repository itself. Costs one request,
 * and only on the 404 path, and only until the repository has answered once.
 */
async function failUnlessRepoIsReachable(path: string): Promise<void> {
  if (repositoryIsReachable) return;

  const response = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });

  if (response.ok) {
    repositoryIsReachable = true;
    return;
  }
  if (response.status === 404) {
    throw new StoreError(
      `CRM_GITHUB_TOKEN cannot see ${REPO}, so nothing in it can be read, ${path} included. ` +
        `The document store is private, so a fine-grained token needs Repository access set to ` +
        `that one repository rather than "Public repositories", and Contents read and write ` +
        `under Repository permissions. A token that cannot see a repository is answered with ` +
        `the same 404 as a file that is not there, which is why this says so rather than ` +
        `reporting a missing file.`,
    );
  }
  throw new StoreError(
    `GitHub answered ${response.status} for ${REPO}, asked while working out whether ${path} is ` +
      `missing or merely out of reach. ${await shortBody(response)}`,
  );
}

/**
 * User text inside a commit message: one line, no control characters, and short. A name, a
 * page address or a candidate typed with a line break would otherwise start the message's
 * body, where a line such as "Co-authored-by: ..." typed into a public form reads to git and
 * GitHub as a trailer, and a value of any length would make the subject unreadable.
 */
export function inMessage(value: string, max = 80): string {
  const line = value
    .replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return line.length > max ? `${line.slice(0, max - 3).trimEnd()}...` : line;
}

/** The longest commit message written, as one line. Every message here is a subject only. */
const MESSAGE_MAX = 250;

async function writeStored(
  path: string,
  text: string | Buffer,
  rawMessage: string,
  sha: string | null,
): Promise<void> {
  const mode = requireStore();
  // Every caller builds its message as one line, and some put user text in it. Made one line
  // here as well, so no message from any route can carry a line break into the history.
  const message = inMessage(rawMessage, MESSAGE_MAX);

  if (mode === "local") {
    const full = localPath(path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, text, "utf8");
    return;
  }

  const response = await fetch(
    `https://api.github.com/repos/${REPO}/contents/${encodeURI(path)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        content: (typeof text === "string" ? Buffer.from(text, "utf8") : text).toString("base64"),
        branch: BRANCH,
        ...(sha ? { sha } : {}),
        // The repository's own identity, so the history reads as one author. Who made the
        // change is in the commit message, where a person reading `git log` will see it.
        committer: { name: "agentsiam", email: CONTACT_EMAIL },
        author: { name: "agentsiam", email: CONTACT_EMAIL },
      }),
      cache: "no-store",
    },
  );

  if (response.status === 409) {
    throw new ConflictError(`${path} changed between the read and the write.`);
  }
  if (!response.ok) {
    throw new StoreError(
      `GitHub answered ${response.status} writing ${path}. ${await shortBody(response)}`,
    );
  }
}

export class ConflictError extends StoreError {}

/** Delete a file. False when it was not there. A conflict re-reads the newer sha and tries again,
 * because whatever was just written to it is to go as well. */
async function deleteStored(path: string, message: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const stored = await readStored(path);
    if (!stored) return false;
    if (storeMode() === "local") {
      await unlink(localPath(path));
      return true;
    }
    const response = await fetch(`https://api.github.com/repos/${REPO}/contents/${encodeURI(path)}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: inMessage(message, MESSAGE_MAX),
        sha: stored.sha,
        branch: BRANCH,
        committer: { name: "agentsiam", email: CONTACT_EMAIL },
        author: { name: "agentsiam", email: CONTACT_EMAIL },
      }),
      cache: "no-store",
    });
    if (response.ok) return true;
    if (response.status !== 409) {
      throw new StoreError(`GitHub answered ${response.status} deleting ${path}. ${await shortBody(response)}`);
    }
  }
  throw new StoreError(`Could not delete ${path} after three attempts.`);
}

async function shortBody(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    return body.message ?? "";
  } catch {
    return "";
  }
}

/**
 * Read a JSON file, change it, write it back, once. On a conflict the whole thing runs
 * again against the newer file, so two people saving different candidates in the same
 * second cannot lose one.
 *
 * A change that produces the same bytes is not written. Without that, a save that turns
 * out to be a no-op, adding an outlet that is already on the blocked list, would still
 * leave a commit in the document store saying something happened.
 */
async function updateJson<T>(
  path: string,
  fallback: () => T,
  change: (current: T) => T,
  message: string,
): Promise<T> {
  return (await changeJson(path, fallback, change, message)).next;
}

/** `updateJson`, saying as well whether anything was written. */
async function changeJson<T>(
  path: string,
  fallback: () => T,
  change: (current: T) => T,
  message: string,
): Promise<{ next: T; wrote: boolean }> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const stored = await readStored(path);
    const current = stored ? (parseJson(path, stored.text) as T) : fallback();
    const next = change(current);
    const text = `${JSON.stringify(next, null, 2)}\n`;
    if (stored && stored.text === text) return { next, wrote: false };
    try {
      await writeStored(path, text, message, stored?.sha ?? null);
      return { next, wrote: true };
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new StoreError(`Could not write ${path} after three attempts.`);
}

/** A JSON file from the store, or a StoreError that names it. These files are edited by
 * hand as well, and a bare SyntaxError reached the agent API as a server error that said
 * nothing about which file to mend. */
function parseJson(path: string, text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "it does not parse";
    throw new StoreError(`${path} is not valid JSON (${reason}), so it cannot be read. Fix it in the document store, then try again.`);
  }
}

/** A JSON file that must hold one object, such as an enquiry record. A list or a bare value
 * parses, and then failed in whatever read its fields first. */
function parseJsonObject(path: string, text: string): Record<string, unknown> {
  const value = parseJson(path, text);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new StoreError(`${path} does not hold one JSON object, so it cannot be read. Fix it in the document store, then try again.`);
  }
  return value as Record<string, unknown>;
}

export async function readLeads(): Promise<Lead[]> {
  const stored = await readStored(LEADS_FILE);
  if (!stored) {
    throw new StoreError(
      `${LEADS_FILE} is not in the document store, so there are no guest leads to show.`,
    );
  }
  return parseCsvObjects(stored.text).filter((row) => LEAD_ID.test(row.lead_id ?? "")) as Lead[];
}

export async function readLead(leadId: string): Promise<Lead | null> {
  const leads = await readLeads();
  return leads.find((lead) => lead.lead_id === leadId) ?? null;
}

export async function readShortlist(leadId: string): Promise<Shortlist> {
  return parseShortlist(leadId, await readStored(shortlistFile(leadId)));
}

/**
 * The shortlists of many leads at once, in the order asked, for the lead list.
 *
 * Most leads never get a shortlist file, so asking for each one by name was one GitHub
 * request per lead in view, nearly all of them answered 404. This lists the folder once and
 * reads only the files that are there: one request plus one per shortlist that exists,
 * however many leads the list shows. Nothing is cached, for the same reason readStored
 * caches nothing; a lead without a file comes back empty, exactly as readShortlist has it.
 */
export async function readShortlists(leadIds: string[]): Promise<Shortlist[]> {
  const present = new Set(await listStored(`${CRM}/shortlists`));
  return Promise.all(
    leadIds.map(async (leadId) => {
      const path = shortlistFile(leadId);
      return parseShortlist(leadId, present.has(`${leadId}.json`) ? await readStored(path) : null);
    }),
  );
}

function parseShortlist(leadId: string, stored: Stored | null): Shortlist {
  if (!stored) return { lead_id: leadId, updated_on: "", candidates: [] };
  const parsed = JSON.parse(stored.text) as Shortlist;
  return {
    lead_id: parsed.lead_id ?? leadId,
    updated_on: parsed.updated_on ?? "",
    // Every candidate comes back with every field the type names, because these files are
    // older than some of the fields and are edited by hand as well. A candidate written
    // before `asked_on` existed has no such key, and a form input reading an absent key
    // stops being controlled, which React reports as a warning and a person experiences as
    // a field that will not clear. The stored value always wins; only a missing one takes
    // the default.
    candidates: Array.isArray(parsed.candidates)
      ? parsed.candidates.map((candidate) => ({ ...emptyCandidate(), ...candidate }))
      : [],
  };
}

export async function updateShortlist(
  leadId: string,
  change: (current: Shortlist) => Shortlist,
  message: string,
): Promise<Shortlist> {
  return updateJson<Shortlist>(
    shortlistFile(leadId),
    () => ({ lead_id: leadId, updated_on: "", candidates: [] }),
    change,
    message,
  );
}

export async function readBlocked(): Promise<BlockedList> {
  const stored = await readStored(BLOCKED_FILE);
  if (!stored) {
    // Never an empty list. An absent blocked list would let every outlet through, and a
    // check that silently passes is worse than no check.
    throw new StoreError(
      `${BLOCKED_FILE} is not in the document store. Until it is readable, no candidate can ` +
        `be saved, because nothing can be checked against the blocked operators.`,
    );
  }
  const parsed = JSON.parse(stored.text) as BlockedList;
  if (!Array.isArray(parsed.operators)) {
    throw new StoreError(`${BLOCKED_FILE} has no operators list.`);
  }
  return parsed;
}

export async function updateBlocked(
  change: (current: BlockedList) => BlockedList,
  message: string,
): Promise<BlockedList> {
  return updateJson<BlockedList>(
    BLOCKED_FILE,
    () => {
      throw new StoreError(`${BLOCKED_FILE} is not in the document store, so nothing can be added to it.`);
    },
    change,
    message,
  );
}

/**
 * Change cells in one row of a CSV, with the same three-attempt conflict retry `updateJson`
 * uses, and the same refusal to write a file that would come out identical.
 *
 * The change is expressed as a text transform rather than as parsed rows, because a retry
 * has to run against the newer file and `updateCsvRow` is what keeps the untouched cells
 * untouched. Writing parsed rows back would rewrite every cell in the file and turn one
 * person's edit into a diff across every row.
 */
async function updateCsv(
  path: string,
  change: (text: string) => string,
  /** The commit message, or a function of the file as it was read, so the message can say
   * what this save changed from. Worked out inside the retry, against the text it changes. */
  message: string | ((before: string) => string),
): Promise<boolean> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const stored = await readStored(path);
    if (!stored) {
      throw new StoreError(`${path} is not in the document store, so there is nothing to change.`);
    }
    const text = change(stored.text);
    // Nothing to write, which the caller is told: a save that changes nothing must not
    // answer as if it had saved.
    if (text === stored.text) return false;
    try {
      await writeStored(path, text, typeof message === "function" ? message(stored.text) : message, stored.sha);
      return true;
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new StoreError(`Could not write ${path} after three attempts.`);
}

/**
 * What a save to one row is held to. Both are checked inside each write attempt, against the
 * file that attempt read, so a retry after someone else's write checks again against theirs.
 */
export type RowSaveOptions = {
  /** The values the save was made against, by column: what each changed field held when the
   * form or board was opened. Any that no longer matches refuses the whole save. */
  expect?: Record<string, string>;
  /** A rule over the whole file once this save is in it: the reason it is refused, or null.
   * Given every row as the attempt read it. */
  check?: (rows: Record<string, string>[]) => string | null;
};

/** "Owner lead", from the spec's "owner lead". */
function recordName(spec: RecordSpec): string {
  return spec.one.charAt(0).toUpperCase() + spec.one.slice(1);
}

/** Fields of the row that no longer hold what the save expected. Compared trimmed, because
 * a stray space from a hand edit is not someone else's change. A key the row does not have
 * is ignored. */
function staleFields(row: Record<string, string>, expect: Record<string, string> | undefined): string[] {
  if (!expect) return [];
  return Object.entries(expect)
    .filter(([key, value]) => key in row && (row[key] ?? "").trim() !== value.trim())
    .map(([key]) => key);
}

function staleError(spec: RecordSpec, id: string, changed: string[], labels: Record<string, string> = {}): StaleError {
  const named = changed.map(
    (key) => labels[key] ?? spec.fields.find((field) => field.key === key)?.label ?? key.replace(/_/g, " "),
  );
  return new StaleError(
    `${recordName(spec)} ${id} was changed by someone else since you opened it: ${named.join(", ")}. ` +
      `Nothing was saved.`,
    changed,
  );
}

/**
 * The change to one row, as a text transform for `updateCsv`: the row found, held to the
 * save's `expect` and `check`, then written. `changesFor` is given the row as this attempt
 * read it, for a change worked out from it, such as a history line.
 */
function changeRow(
  path: string,
  spec: RecordSpec,
  id: string,
  options: RowSaveOptions,
  changesFor: (row: Record<string, string> | undefined) => Record<string, string>,
): (text: string) => string {
  return (text) => {
    const rows = parseCsvObjects(text);
    const matching = rows.filter((row) => row[spec.idColumn] === id);
    // None or two are refused by updateCsvRow, with the lines named; only one is held to
    // anything here.
    if (matching.length === 1) {
      const changed = staleFields(matching[0], options.expect);
      if (changed.length > 0) throw staleError(spec, id, changed);
      const refused = options.check?.(rows) ?? null;
      if (refused) throw new RefusedError(refused);
    }
    return updateCsvRow(text, spec.idColumn, id, changesFor(matching.length === 1 ? matching[0] : undefined), {
      file: path,
    });
  };
}

/**
 * The commit message for a row saved from the admin: who saved it, then what changed, read
 * against the row as the file held it. "Owner lead L-0003 edited in the admin by <name>:
 * stage engaged to qualified; next action". The opening words are what they always were.
 */
function editMessage(
  base: string,
  spec: RecordSpec,
  idColumn: string,
  id: string,
  changes: Record<string, string>,
  historyEntry = "",
): (before: string) => string {
  return (before) => {
    const row = parseCsvObjects(before).find((candidate) => candidate[idColumn] === id);
    const words = describeRowChange(spec, row, changes, historyEntry);
    return words ? `${base}: ${words}` : base;
  };
}

/**
 * Add a row and give it the next id in the file. The id is worked out inside the retry, so
 * a conflict with someone else's new row produces the id after theirs rather than a
 * duplicate. `check`, when given, is a rule the new row is held to against every row this
 * attempt read, so a row someone else added in the meantime is checked against too.
 */
async function appendWithId(
  path: string,
  idColumn: string,
  prefix: string,
  values: Record<string, string>,
  message: (id: string) => string,
  check?: (rows: Record<string, string>[]) => string | null,
): Promise<string> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const stored = await readStored(path);
    if (!stored) {
      throw new StoreError(`${path} is not in the document store, so nothing can be added to it.`);
    }
    const refused = check?.(parseCsvObjects(stored.text)) ?? null;
    if (refused) throw new RefusedError(refused);
    const id = nextId(csvColumn(stored.text, idColumn), prefix);
    const text = appendCsvRow(stored.text, { ...values, [idColumn]: id }, { file: path, idColumn });
    try {
      await writeStored(path, text, message(id), stored.sha);
      return id;
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new StoreError(`Could not add a row to ${path} after three attempts.`);
}

async function readRows(path: string, what: string): Promise<Record<string, string>[]> {
  const stored = await readStored(path);
  if (!stored) {
    throw new StoreError(`${path} is not in the document store, so there are no ${what} to show.`);
  }
  return parseCsvObjects(stored.text);
}

/**
 * The lines of a record's file whose row carries this id, counted from 1 as an editor counts
 * them. More than one means the file was edited by hand and gave two rows one id. A reader
 * that took the first would show one row's cells under the other's name, so whoever reads
 * a row by id asks this first and says which lines to put right.
 */
export async function linesWithId(spec: RecordSpec, id: string): Promise<number[]> {
  const stored = await readStored(spec.file);
  return stored ? linesOfId(stored.text, spec.idColumn, id) : [];
}

/** Change cells in a guest lead's row in renter-leads.csv, and optionally add a dated line
 * to its `history`, the way updateOwnerLead does and for the same reason inside the retry.
 * False when the row already held every value, so nothing was written. */
export async function updateLead(
  leadId: string,
  changes: Partial<Lead>,
  who: string,
  options: RowSaveOptions = {},
  historyEntry = "",
): Promise<boolean> {
  if (!LEAD_ID.test(leadId)) throw new StoreError(`Not a lead ID: ${leadId}`);
  return updateCsv(
    LEADS_FILE,
    changeRow(LEADS_FILE, RENTER, leadId, options, (row) => {
      const next = { ...changes } as Record<string, string>;
      if (historyEntry.trim()) {
        next.history = appendHistory(next.history ?? row?.history ?? "", historyLine(historyEntry, who));
      }
      return next;
    }),
    editMessage(
      `Guest lead ${leadId} edited in the admin by ${inMessage(who)}`,
      RENTER,
      "lead_id",
      leadId,
      changes as Record<string, string>,
      historyEntry,
    ),
  );
}

export async function addLead(values: Partial<Lead>, who: string): Promise<string> {
  return appendWithId(
    LEADS_FILE,
    "lead_id",
    "G",
    values as Record<string, string>,
    (id) => `Guest lead ${id}, ${inMessage(values.name ?? "") || "no name yet"}, added in the admin by ${inMessage(who)}`,
  );
}

/**
 * The same row, written by the request form on the public site rather than by a person in
 * the admin.
 *
 * A separate function only because of the commit message: the history is the audit trail,
 * and a row that arrived by itself at four in the morning should not read as something Paul
 * or Nils typed. The id is assigned inside the retry, so two renters submitting in the same
 * second get two rows rather than one.
 */
export async function addLeadFromRequestForm(
  values: Partial<Lead>,
  fromPage: string,
): Promise<string> {
  return appendWithId(
    LEADS_FILE,
    "lead_id",
    "G",
    values as Record<string, string>,
    (id) =>
      `Guest lead ${id}, ${inMessage(values.name ?? "") || "no name yet"}, from the request form on ${inMessage(fromPage)}`,
  );
}

/**
 * The structured record of one inquiry, written once, right after its lead row exists.
 *
 * Replaces rather than merges, which is safe because the lead ID was assigned a moment ago
 * by the row append and so cannot already have a file. The three-attempt conflict retry
 * inside `updateJson` still applies, because the GitHub contents API is the thing being
 * written and a conflict there is about the file, not about the id.
 */
export async function writeInquiry(inquiry: Inquiry): Promise<void> {
  await updateJson<Inquiry>(
    inquiryFile(inquiry.lead_id),
    () => inquiry,
    () => inquiry,
    `Renter inquiry ${inquiry.lead_id}, ${inMessage(inquiry.routing)}, from the request form on ${inMessage(inquiry.from_page)}`,
  );
}

/**
 * The structured enquiry for a lead added in the admin rather than by the request form,
 * written once, right after its row. Same replace-not-merge as `writeInquiry`, for the same
 * reason; a separate function only so the commit says who entered it and where.
 */
export async function writeManualInquiry(
  leadId: string,
  inquiry: Record<string, unknown>,
  who: string,
): Promise<void> {
  const record = { lead_id: leadId, ...inquiry };
  await updateJson<Record<string, unknown>>(
    inquiryFile(leadId),
    () => record,
    () => record,
    `Renter inquiry ${leadId}, entered in the admin by ${inMessage(who)}`,
  );
}

/**
 * Fields changed in a guest lead's enquiry, merged over what is there, or over a bare
 * record when the lead was entered without one. Top-level fields only: a list or an object
 * sent here replaces the one in the file rather than merging into it. False when the file
 * already held every value, so nothing was written.
 */
export async function updateInquiryFields(
  leadId: string,
  changes: Record<string, unknown>,
  who: string,
): Promise<boolean> {
  const { wrote } = await changeJson<Record<string, unknown>>(
    inquiryFile(leadId),
    () => ({ lead_id: leadId }),
    (current) => {
      // A record that is valid JSON but not an object, such as a list, cannot take fields.
      if (!current || typeof current !== "object" || Array.isArray(current)) {
        throw new StoreError(`${inquiryFile(leadId)} does not hold one JSON object, so no field can be changed in it. Fix it in the document store, then try again.`);
      }
      return { ...current, ...changes, lead_id: leadId };
    },
    `Renter inquiry ${leadId} edited by ${inMessage(who)}`,
  );
  return wrote;
}

/** Null when the lead was entered by hand without a structured enquiry. A file that is not
 * valid JSON is a StoreError naming it, never a bare SyntaxError. */
export async function readInquiry(leadId: string): Promise<Inquiry | null> {
  const path = inquiryFile(leadId);
  const stored = await readStored(path);
  if (!stored) return null;
  return parseJsonObject(path, stored.text) as unknown as Inquiry;
}

/** The CRM README, read for its stage table: see stage-guide.ts. */
export const CRM_README = `${CRM}/README.md`;

/** What each stage means and what moves a lead on from it, from the CRM README. Empty when the
 * README cannot be read: the stage path is a help beside the form, not worth failing a page. */
export async function readStageGuide(): Promise<StageGuideRow[]> {
  const stored = await readStored(CRM_README).catch(() => null);
  return stored ? parseStageTable(stored.text) : [];
}

/** The price book, read whole, so the owner message can take the introduction fee from the
 * one place it is written. Null when it is not there, which the screen reports. */
export const PRICE_BOOK_FILE = "as-context/00-company/price-book.md";

export async function readPriceBook(): Promise<string | null> {
  const stored = await readStored(PRICE_BOOK_FILE);
  return stored ? stored.text : null;
}

/**
 * The inquiry records of guest leads received on or after `since` (ISO date), for the
 * repeat check. The lead file picks which records to read, so a request costs one read
 * per recent lead rather than a listing of the whole folder. A lead entered by hand has no
 * record and is skipped; a record that cannot be parsed is skipped too, because a bad file
 * must not stop a new request being recorded.
 */
export async function readRecentInquiries(since: string): Promise<Inquiry[]> {
  const leads = await readLeads();
  const recent = leads.filter((lead) => (lead.received_date ?? "") >= since);
  const records: Inquiry[] = [];
  for (const lead of recent) {
    const stored = await readStored(inquiryFile(lead.lead_id));
    if (!stored) continue;
    try {
      records.push(JSON.parse(stored.text) as Inquiry);
    } catch {
      console.error(`[store] ${inquiryFile(lead.lead_id)} is not valid JSON, skipped`);
    }
  }
  return records;
}

/* ---------------------------------------------------------------------------------------
 * The owner pipeline.
 * ------------------------------------------------------------------------------------- */

export async function readOwnerLeads(): Promise<OwnerLead[]> {
  const rows = await readRows(OWNERS_FILE, "owner leads");
  return rows.filter((row) => OWNER_ID.test(row.lead_id ?? "")) as OwnerLead[];
}

export async function readOwnerLead(leadId: string): Promise<OwnerLead | null> {
  const leads = await readOwnerLeads();
  return leads.find((lead) => lead.lead_id === leadId) ?? null;
}

/**
 * Change cells in an owner lead's row, and optionally add a dated line to its `history`.
 *
 * The history line is computed inside the retry rather than by the caller, so a conflict
 * re-reads the newer cell and appends to that. A caller computing it first would, on a
 * retry, write back a history that had lost whatever the other person just added.
 */
export async function updateOwnerLead(
  leadId: string,
  changes: Partial<OwnerLead>,
  who: string,
  historyEntry = "",
  options: RowSaveOptions = {},
): Promise<boolean> {
  if (!OWNER_ID.test(leadId)) throw new StoreError(`Not an owner lead ID: ${leadId}`);
  return updateCsv(
    OWNERS_FILE,
    changeRow(OWNERS_FILE, OWNER, leadId, options, (row) => {
      const next = { ...changes } as Record<string, string>;
      if (historyEntry.trim()) {
        // Over the history this attempt read, or over the one this save sets when it sets
        // one too, so neither a retry nor the save itself loses a line.
        next.history = appendHistory(next.history ?? row?.history ?? "", historyLine(historyEntry, who));
      }
      return next;
    }),
    editMessage(
      `Owner lead ${leadId} edited in the admin by ${inMessage(who)}`,
      OWNER,
      "lead_id",
      leadId,
      changes as Record<string, string>,
      historyEntry,
    ),
  );
}

/* ---------------------------------------------------------------------------------------
 * Erasing a lead's personal data. The order and the rules are in erase.ts and erase-rules.ts.
 * No commit message here names the person or says what a cell held, as an edit's does.
 * ------------------------------------------------------------------------------------- */

export async function eraseLeadRow(kind: "owner" | "renter", id: string, who: string): Promise<void> {
  const path = kind === "owner" ? OWNERS_FILE : LEADS_FILE;
  await updateCsv(
    path,
    changeRow(path, kind === "owner" ? OWNER : RENTER, id, {}, (row) => {
      if (!row) return {};
      const refused = eraseRefusal(kind, row);
      if (refused) throw new RefusedError(refused);
      return erasedLead(kind, row, appendHistory("", historyLine("Personal data erased", who)));
    }),
    `${kind === "owner" ? "Owner" : "Guest"} lead ${id}: personal data erased in the admin by ${who}`,
  );
}

export async function eraseContactRow(contactId: string, who: string): Promise<void> {
  await updateCsv(
    CONTACTS_FILE,
    changeRow(CONTACTS_FILE, CONTACT, contactId, {}, (row) => (row ? erasedContact(row) : {})),
    `Contact ${contactId}: personal data erased in the admin by ${who}`,
  );
}

/** Deletes the files kept for one lead, and answers with the ones that were there. */
export async function eraseLeadFiles(kind: "owner" | "renter", id: string, who: string): Promise<string[]> {
  const files =
    kind === "owner" ? [ownerInquiryFile(id), activityLogFile(id)] : [inquiryFile(id), shortlistFile(id), activityLogFile(id)];
  const gone: string[] = [];
  for (const path of files) {
    if (await deleteStored(path, `${id}: personal data erased in the admin by ${who}`)) gone.push(path.slice(CRM.length + 1));
  }
  return gone;
}

/** The other CRM records that still hold the person's name or a handle of theirs. */
export async function findMentions(trace: Trace, except: string): Promise<string[]> {
  if (trace.words.length === 0 && trace.phones.length === 0) return [];
  const found: string[] = [];
  const tables: [string, string][] = [
    [OWNERS_FILE, "lead_id"],
    [LEADS_FILE, "lead_id"],
    [POOL_FILE, "property_id"],
    [CONTACTS_FILE, "contact_id"],
    [PARTNERS_FILE, "partner_id"],
    [REGISTRATIONS_FILE, "registration_id"],
    [AVAILABILITY_FILE, "availability_id"],
    [OPPORTUNITIES_FILE, "opportunity_id"],
  ];
  for (const [path, column] of tables) {
    const stored = await readStored(path);
    for (const row of stored ? parseCsvObjects(stored.text) : []) {
      if (row[column] !== except && mentions(Object.values(row).join(" \n "), trace)) found.push(row[column] || path);
    }
  }
  for (const folder of ["shortlists", "inquiries", "owner-inquiries", "activity"]) {
    for (const name of await listStored(`${CRM}/${folder}`)) {
      if (!name.endsWith(".json")) continue;
      const stored = await readStored(`${CRM}/${folder}/${name}`);
      if (stored && mentions(stored.text, trace)) found.push(`${folder}/${name}`);
    }
  }
  return found;
}

/** A history entry as it is written, with who added it after it. */
export function historyLine(entry: string, who: string): string {
  return `${entry.trim()} (${who})`;
}

export async function addOwnerLead(values: Partial<OwnerLead>, who: string): Promise<string> {
  return appendWithId(
    OWNERS_FILE,
    "lead_id",
    "L",
    values as Record<string, string>,
    (id) => `Owner lead ${id}, ${inMessage(values.name ?? "") || "no name yet"}, added in the admin by ${inMessage(who)}`,
  );
}

/**
 * The same row, written by the owner form on the public site. A separate function for the
 * same reason as the renter one: the commit message is the audit trail, and a row that
 * arrived by itself should not read as something a person typed.
 */
export async function addOwnerLeadFromForm(
  values: Partial<OwnerLead>,
  fromPage: string,
): Promise<string> {
  return appendWithId(
    OWNERS_FILE,
    "lead_id",
    "L",
    values as Record<string, string>,
    (id) => `Owner lead ${id}, ${inMessage(values.name ?? "") || "no name yet"}, from the owner form on ${inMessage(fromPage)}`,
  );
}

/**
 * The owner whose row already carries this email, phone or LINE ID, if one does, so a second
 * enquiry from the same person lands on their row rather than opening a second lead.
 *
 * An email is matched as a whole address, in the Email field or inside `contact_info`, which
 * is free text worked by hand; a phone as the number it is however it is written; a LINE ID
 * against the LINE ID field only. Never on a word of the contact cell: a word typed in the
 * phone box ("Facebook", "email") matched any lead whose cell used the same word, and filed a
 * stranger's enquiry onto it. A LINE ID typed in the phone box, as the form invited until it
 * had a box of its own, is still compared with the LINE ID field.
 */
export function findOwnerByContact(
  leads: OwnerLead[],
  email: string,
  phone: string,
  lineId = "",
): OwnerLead | null {
  const wanted = new Set(handleKeys(`${email} ${phone}`));
  const line = lineIdKey(lineId) ?? (/\p{L}/u.test(phone) ? lineIdKey(phone) : null);
  if (wanted.size === 0 && !line) return null;
  for (const lead of leads) {
    if (leadHandleKeys(lead).some((key) => wanted.has(key))) return lead;
    if (line && lineIdKey(lead.line_id ?? "") === line) return lead;
  }
  return null;
}

/** Every owner lead that shares an email address, a phone number or a LINE ID with this new
 * one: what the agent API checks before it adds an owner under a name it has not seen. Takes
 * the new row's contact cell, or the row itself so its Email and LINE ID fields count too. */
export function ownersSharingContact(
  leads: OwnerLead[],
  given: string | Partial<Pick<OwnerLead, "contact_info" | "email" | "line_id">>,
): OwnerLead[] {
  const row = typeof given === "string" ? { contact_info: given } : given;
  const wanted = new Set(leadHandleKeys({ contact_info: row.contact_info ?? "", email: row.email }));
  const line = lineIdKey(row.line_id ?? "");
  if (wanted.size === 0 && !line) return [];
  return leads.filter(
    (lead) =>
      leadHandleKeys(lead).some((key) => wanted.has(key)) ||
      (line !== null && lineIdKey(lead.line_id ?? "") === line),
  );
}

/** The owner enquiry record, written once, right after its row exists. A repeat enquiry from
 * the same owner does not write one: it is a dated history line on their row, so the first
 * enquiry, the one with the attribution that brought them, is never overwritten. */
export async function writeOwnerInquiry(inquiry: OwnerInquiry): Promise<void> {
  await updateJson<OwnerInquiry>(
    ownerInquiryFile(inquiry.lead_id),
    () => inquiry,
    () => inquiry,
    `Owner inquiry ${inquiry.lead_id}, from the owner form on ${inMessage(inquiry.form_page)}`,
  );
}

/** Null when the lead was entered by hand and so has no enquiry record. A file that is not
 * valid JSON is a StoreError naming it, never a bare SyntaxError. */
export async function readOwnerInquiry(leadId: string): Promise<OwnerInquiry | null> {
  const path = ownerInquiryFile(leadId);
  const stored = await readStored(path);
  if (!stored) return null;
  return parseJsonObject(path, stored.text) as unknown as OwnerInquiry;
}

/* ---------------------------------------------------------------------------------------
 * The property pool.
 * ------------------------------------------------------------------------------------- */

export async function readProperties(): Promise<PoolProperty[]> {
  const rows = await readRows(POOL_FILE, "properties");
  return rows.filter((row) => PROPERTY_ID.test(row.property_id ?? "")) as PoolProperty[];
}

export async function readProperty(propertyId: string): Promise<PoolProperty | null> {
  const properties = await readProperties();
  return properties.find((property) => property.property_id === propertyId) ?? null;
}

export async function updateProperty(
  propertyId: string,
  changes: Partial<PoolProperty>,
  who: string,
  options: RowSaveOptions = {},
): Promise<boolean> {
  if (!PROPERTY_ID.test(propertyId)) throw new StoreError(`Not a property ID: ${propertyId}`);
  return updateCsv(
    POOL_FILE,
    changeRow(POOL_FILE, PROPERTY, propertyId, options, () => changes as Record<string, string>),
    editMessage(`Property ${propertyId} edited in the admin by ${inMessage(who)}`, PROPERTY, "property_id", propertyId, changes as Record<string, string>),
  );
}

export async function addProperty(values: Partial<PoolProperty>, who: string): Promise<string> {
  return appendWithId(
    POOL_FILE,
    "property_id",
    "P",
    values as Record<string, string>,
    (id) => `Property ${id}, ${inMessage(values.name ?? "") || "no name yet"}, added to the pool in the admin by ${inMessage(who)}`,
  );
}

/* ---------------------------------------------------------------------------------------
 * When a pool house is booked or free: property-availability.csv. Rules in availability.ts.
 * ------------------------------------------------------------------------------------- */

export const AVAILABILITY_FILE = `${CRM}/property-availability.csv`;
export const AVAILABILITY_ID = /^AV-\d{4,}$/;

const availabilityRows = (rows: Record<string, string>[]) =>
  rows.filter((row) => AVAILABILITY_ID.test(row.availability_id ?? "")) as AvailabilityEntry[];

/** Every answer that still counts, as written: one that was corrected or taken back stays in the
 * file and is left out here. A missing file is the store's problem, said by name. */
export async function readAvailability(): Promise<AvailabilityEntry[]> {
  return standingAnswers(availabilityRows(await readRows(AVAILABILITY_FILE, "availability answers")));
}

/**
 * Add one answer about a pool house's dates, and give it the next AV id. Refused when the
 * answer does not read or the house is not in the pool: Beds24 houses are not pool rows, so
 * their calendar can never be copied in here.
 *
 * With `replaces` it corrects an earlier answer, or takes it back when the state is `withdrawn`.
 */
export async function addAvailability(input: AvailabilityInput, who: string): Promise<string> {
  const { replaces, ...answer } = input;
  const problem = availabilityInputProblem(input, today());
  if (problem) throw new RefusedError(problem);
  const house = await readProperty(input.property_id);
  if (!house) {
    throw new RefusedError(`${input.property_id} is not in the property pool. Availability is recorded only for pool houses; a house in Beds24 keeps its calendar there.`);
  }
  return appendWithId(
    AVAILABILITY_FILE,
    "availability_id",
    "AV",
    // Named only on a correction, so any other answer still saves in a file without the column.
    { ...answer, recorded_by: who, ...(replaces ? { replaces } : {}) },
    (id) =>
      input.state === WITHDRAWN
        ? `Availability ${replaces} for ${input.property_id} ${inMessage(house.name)} taken back by ${id}, recorded by mistake, by ${inMessage(who)}`
        : `Availability ${id} for ${input.property_id} ${inMessage(house.name)}: ${input.state} ${input.from_date} ${input.to_date ? `to ${input.to_date}` : "onwards"}, ${replaces ? `corrects ${replaces}, ` : ""}added by ${inMessage(who)}`,
    (rows) => correctionProblem(input, availabilityRows(rows)),
  );
}

export async function readPartners(): Promise<Partner[]> {
  const rows = await readRows(PARTNERS_FILE, "partners");
  return rows.filter((row) => PARTNER_ID.test(row.partner_id ?? "")) as Partner[];
}

export async function readPartner(partnerId: string): Promise<Partner | null> {
  return (await readPartners()).find((row) => row.partner_id === partnerId) ?? null;
}

export async function updatePartner(
  partnerId: string,
  changes: Partial<Partner>,
  who: string,
  options: RowSaveOptions = {},
): Promise<boolean> {
  if (!PARTNER_ID.test(partnerId)) throw new StoreError(`Not a partner ID: ${partnerId}`);
  return updateCsv(
    PARTNERS_FILE,
    changeRow(PARTNERS_FILE, PARTNER, partnerId, options, () => changes as Record<string, string>),
    editMessage(`Partner ${partnerId} edited in the admin by ${inMessage(who)}`, PARTNER, "partner_id", partnerId, changes as Record<string, string>),
  );
}

export async function addPartner(values: Partial<Partner>, who: string): Promise<string> {
  return appendWithId(
    PARTNERS_FILE,
    "partner_id",
    "PT",
    values as Record<string, string>,
    (id) => `Partner ${id}, ${inMessage(values.name ?? "") || "no name yet"}, added in the admin by ${inMessage(who)}`,
  );
}

export async function readRegistrations(): Promise<Registration[]> {
  const rows = await readRows(REGISTRATIONS_FILE, "registrations");
  return rows.filter((row) => REGISTRATION_ID.test(row.registration_id ?? "")) as Registration[];
}

export async function readRegistration(registrationId: string): Promise<Registration | null> {
  return (await readRegistrations()).find((row) => row.registration_id === registrationId) ?? null;
}

/**
 * Change a registration. The programme's rules, one partner per property among them, are
 * `options.check`, run inside each write attempt against the registrations that attempt read:
 * two partners registering one property in the same second cannot both land, because the
 * second attempt to write sees the first.
 */
export async function updateRegistration(
  registrationId: string,
  changes: Partial<Registration>,
  who: string,
  options: RowSaveOptions = {},
): Promise<boolean> {
  if (!REGISTRATION_ID.test(registrationId)) throw new StoreError(`Not a registration ID: ${registrationId}`);
  return updateCsv(
    REGISTRATIONS_FILE,
    changeRow(REGISTRATIONS_FILE, REGISTRATION, registrationId, options, () => changes as Record<string, string>),
    editMessage(
      `Registration ${registrationId} edited in the admin by ${inMessage(who)}`,
      REGISTRATION,
      "registration_id",
      registrationId,
      changes as Record<string, string>,
    ),
  );
}

/** Add a registration, held to `check` against the registrations each write attempt read. */
export async function addRegistration(
  values: Partial<Registration>,
  who: string,
  check?: (rows: Registration[]) => string | null,
): Promise<string> {
  return appendWithId(
    REGISTRATIONS_FILE,
    "registration_id",
    "RG",
    values as Record<string, string>,
    (id) =>
      `Registration ${id}, ${inMessage(values.partner_id ?? "") || "no partner"} for ${inMessage(values.owner_name ?? "") || "no owner name"}, added in the admin by ${inMessage(who)}`,
    check
      ? (rows) => check(rows.filter((row) => REGISTRATION_ID.test(row.registration_id ?? "")) as unknown as Registration[])
      : undefined,
  );
}

/**
 * The pool row a candidate is, found without writing anything, or null when the pool has
 * never seen this building.
 *
 * Two ways to find it, in order. The `property_id` the candidate already carries. Failing
 * that, a row whose name, or the owner's name for it, matches once punctuation and case stop mattering, which is what
 * keeps a second save from making a second row and what lets the pool rows that predate the
 * link be adopted rather than duplicated. A name `normalisedName` cannot tell from another,
 * one with no letters in it, matches nothing, so two buildings never share a row because
 * both names were empty to the comparison.
 */
export function poolRowFor(
  candidate: Pick<Candidate, "property_id" | "property_name">,
  properties: PoolProperty[],
): PoolProperty | null {
  if (candidate.property_id) {
    const byId = properties.find((property) => property.property_id === candidate.property_id);
    if (byId) return byId;
  }
  const wanted = normalisedName(candidate.property_name);
  if (!wanted) return null;
  // Either name: a candidate sourced from the owner's post carries the owner's name for the
  // house, which the pool keeps in `owner_property_name` once the house has one of ours.
  return (
    properties.find(
      (property) =>
        normalisedName(property.name) === wanted ||
        normalisedName(property.owner_property_name ?? "") === wanted,
    ) ?? null
  );
}

/**
 * The pool row a shortlist candidate is, creating it if the pool has never seen this
 * building, and recording that it was put to this lead. `poolRowFor` finds the row; failing
 * that, a new one is added.
 *
 * `offered_to` is added to and never taken away. It records that a property was put to a
 * lead, which stays true after the lead closes and after the candidate is removed from the
 * shortlist. The pool exists so the next renter starts from what is already known, and that
 * includes who has already seen it.
 *
 * Returns the id to store on the candidate.
 */
export async function linkCandidateToPool(
  candidate: Candidate,
  leadId: string,
  who: string,
  /** The pool as the caller already read it, to look the row up in without reading the
   * file twice. The write itself always works on the file as it is. */
  pool?: PoolProperty[],
): Promise<string> {
  const properties = pool ?? (await readProperties());
  const existing = poolRowFor(candidate, properties);

  const facts = poolFactsFromCandidate(candidate);

  if (!existing) {
    return addProperty(
      {
        // Every pool row says something about its licence, and a candidate that knows
        // nothing about it has said nothing, so a new row starts where every row does.
        short_stay_licence: "unknown",
        ...facts,
        // A house new to the pool has no name of ours yet, so the name it was found under is
        // both: what we call it for now, and what its owner calls it.
        owner_property_name: facts.name ?? "",
        offered_to: leadId,
        // The pool's status is the owner's latest answer about the building, which is not
        // the candidate's status on one shortlist. Seeded once from what is known today and
        // never overwritten from a candidate afterwards.
        status:
          candidate.available === "no"
            ? `not free for ${leadId}`
            : candidate.available === "yes"
              ? "available"
              : "available, not yet contacted",
      },
      who,
    );
  }

  // Neither name is ever taken from a candidate onto a row that exists: `name` may be the one
  // AgentSiam gave the house, and a candidate typed from the owner's post would put the
  // owner's back over it.
  const { name: _found, ...rest } = facts;
  void _found;
  await mergeIntoPoolRow(existing.property_id, rest, leadId, who);
  return existing.property_id;
}

/**
 * Record on a pool row that it was put to a lead, and change nothing else on it. What Add
 * from pool writes: the candidate's facts came from this row, so writing them back could
 * only lose what the row says in words the candidate's fixed lists do not have.
 */
export async function recordOffer(propertyId: string, leadId: string, who: string): Promise<void> {
  if (!PROPERTY_ID.test(propertyId)) throw new StoreError(`Not a property ID: ${propertyId}`);
  await mergeIntoPoolRow(propertyId, {}, leadId, who);
}

/**
 * Merge a candidate's facts into an existing pool row and add the lead to `offered_to`.
 *
 * The changes are worked out against the row as the file holds it inside the write, not as
 * it was read before, so a retry after a conflict merges into the newer row rather than
 * putting back the older one. updateCsv writes nothing when the bytes would not change, so a
 * save that tells the pool only what it already knew leaves no commit behind.
 */
async function mergeIntoPoolRow(
  id: string,
  facts: Partial<PoolProperty>,
  leadId: string,
  who: string,
): Promise<void> {
  const rowIn = (text: string) => parseCsvObjects(text).find((row) => row.property_id === id);
  await updateCsv(
    POOL_FILE,
    (text) => {
      const row = rowIn(text);
      if (!row) throw new StoreError(`${id} is no longer in the property pool.`);
      const changes = poolChanges(row, facts, leadId);
      return Object.keys(changes).length > 0
        ? updateCsvRow(text, "property_id", id, changes)
        : text;
    },
    (before) => {
      const row = rowIn(before);
      const words = row ? describeRowChange(PROPERTY, row, poolChanges(row, facts, leadId)) : "";
      const base = `Property ${id} edited in the admin by ${who}`;
      return words ? `${base}: ${words}` : base;
    },
  );
}

/**
 * The cells a candidate's facts change in its pool row.
 *
 * A value the row already holds is not a change. `offered_to` gains the lead and loses
 * nothing. No contact cell is among the facts: those live on the person linked to the row.
 */
function poolChanges(
  row: Record<string, string>,
  facts: Partial<PoolProperty>,
  leadId: string,
): Record<string, string> {
  const changes: Record<string, string> = {};
  for (const [column, value] of Object.entries(facts)) {
    if (typeof value !== "string") continue;
    // `source` says how the house was found, written once. A later save carries the
    // candidate's listing link, which would replace a note such as "Airbnb listing (link in
    // the Airbnb field)" with a bare URL, so it only fills a blank (Paul, 23/12/2026).
    if (column === "source" && (row.source ?? "").trim()) continue;
    if (value !== (row[column] ?? "")) changes[column] = value;
  }
  const offered = addOfferedTo(row.offered_to ?? "", leadId);
  if (offered !== (row.offered_to ?? "")) changes.offered_to = offered;
  return changes;
}

/* ---------------------------------------------------------------------------------------
 * The client registry. One markdown file per signed owner, not a table.
 * ------------------------------------------------------------------------------------- */

/**
 * The file names in a folder. The two backends answer this differently enough to be worth
 * saying out loud: the filesystem lists a directory, while the GitHub contents API returns
 * an array for a directory and an object for a file, which is why this cannot go through
 * `readStored`.
 */
async function listStored(path: string): Promise<string[]> {
  return (await listStoredFiles(path)).map((file) => file.name);
}

/** The files in a folder with each one's git blob sha, which GitHub lists beside the name. On a
 * local checkout the sha is left null, for a caller that needs it to work out. */
async function listStoredFiles(path: string): Promise<{ name: string; sha: string | null }[]> {
  const mode = requireStore();

  if (mode === "local") {
    try {
      return (await readdir(localPath(path), { withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => ({ name: entry.name, sha: null }));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  const response = await fetch(
    `https://api.github.com/repos/${REPO}/contents/${encodeURI(path)}?ref=${encodeURIComponent(BRANCH)}`,
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    },
  );
  if (response.status === 404) {
    await failUnlessRepoIsReachable(path);
    return [];
  }
  if (!response.ok) {
    throw new StoreError(
      `GitHub answered ${response.status} listing ${path}. ${await shortBody(response)}`,
    );
  }
  const body = (await response.json()) as unknown;
  if (!Array.isArray(body)) throw new StoreError(`${path} is a file, not a folder.`);
  return (body as Array<{ name?: string; type?: string; sha?: string }>)
    .filter((entry) => entry.type === "file")
    .map((entry) => ({ name: entry.name ?? "", sha: entry.sha ?? null }))
    .filter((entry) => entry.name);
}

/** Screenshots of an owner's own words, beside the photos and never shown with them. */
const OWNER_REPLIES = "owner-replies";
const POOL_SHEETS = `${CRM}/property-pool-sheets`;

/** What the store holds about a property beside its row, for propertyStatus. */
export async function readPropertyEvidence(propertyId: string): Promise<PropertyEvidence> {
  if (!PROPERTY_ID.test(propertyId)) return NO_EVIDENCE;
  const folder = `${POOL_PHOTOS}/${propertyId}`;
  const [names, ownerReplies, tagFile] = await Promise.all([
    listStored(folder),
    listStored(`${folder}/${OWNER_REPLIES}`),
    readStored(`${folder}/photos.json`),
  ]);
  const photos = names.filter((name) => PHOTO_NAME.test(name)).sort();
  // A list that cannot be read is said on the house's status, from readPagePhotos.
  const list = names.includes(PAGE_FILE) ? await readPageFile(propertyId).catch(() => null) : null;
  return {
    photos,
    page: list && "photos" in list ? list.photos.map((one) => one.file).filter((file) => photos.includes(file)) : [],
    ownerReplies: ownerReplies.filter((name) => PHOTO_NAME.test(name)).sort(),
    tags: tagFile ? (parseJsonObject(`${folder}/photos.json`, tagFile.text) as Record<string, PhotoTag>) : null,
  };
}

async function readPageFile(propertyId: string): Promise<PageList | { problem: string } | null> {
  const value = await readPageJson(propertyId);
  if (typeof value === "string") return { problem: value };
  return value === null ? null : readPageList(value);
}

export type PagePhotos = {
  photos: LivePhoto[];
  /** Files on the list that are no longer in the folder. They leave the page with the next build. */
  gone: string[];
  /** Why the list cannot be used at all, in which case the page keeps the photos it has. */
  problem: string | null;
};

/** The photos a listed house's page shows, first to last, as the document store has them now. */
export async function readPagePhotos(propertyId: string): Promise<PagePhotos> {
  if (!PROPERTY_ID.test(propertyId)) throw new StoreError(`Not a property ID: ${propertyId}`);
  const folder = `${POOL_PHOTOS}/${propertyId}`;
  const [list, files] = await Promise.all([readPageFile(propertyId), listStoredFiles(folder)]);
  if (!list) return { photos: [], gone: [], problem: `there is no ${PAGE_FILE} in its photo folder` };
  if ("problem" in list) return { photos: [], gone: [], problem: list.problem };
  const held = new Map(files.map((file) => [file.name, file.sha]));
  const photos: LivePhoto[] = [];
  for (const photo of list.photos) {
    if (!held.has(photo.file)) continue;
    const sha = held.get(photo.file) ?? blobSha(await readFile(localPath(`${folder}/${photo.file}`)));
    photos.push({ ...photo, sha });
  }
  return {
    photos,
    gone: list.photos.filter((one) => !held.has(one.file)).map((one) => one.file),
    problem: photos.length === 0 ? `${PAGE_FILE} names no photo that is in the folder` : null,
  };
}

/** One photo put on a house's page, taken off it, or made its first. Refused with the reason. */
export async function changePagePhotos(propertyId: string, change: PageChange, who: string): Promise<PageList> {
  if (!PROPERTY_ID.test(propertyId)) throw new RefusedError(`Not a property ID: ${propertyId}`);
  const evidence = await readPropertyEvidence(propertyId);
  const words = { add: "put on its page", remove: "taken off its page", first: "made first on its page" }[change.action];
  // The file holds the page's words too, so only its photos are replaced.
  return updateJson<PageList>(
    `${POOL_PHOTOS}/${propertyId}/${PAGE_FILE}`,
    () => ({ photos: [] }),
    (current) => {
      const list = readPageList(current);
      if ("problem" in list) throw new StoreError(`${list.problem}. Fix it in the document store, then try again.`);
      const next = changePageList(list, change, evidence.photos, evidence.tags);
      if ("problem" in next) throw new RefusedError(next.problem);
      return { ...current, ...next };
    },
    `Property ${propertyId}: photo ${inMessage(change.file)} ${words} by ${inMessage(who)}`,
  );
}

/**
 * Every page.json there is, by property ID, as its own value: house-page.ts reads it. One that is
 * not JSON is given as the reason in words, so a single slip in a file never hides the others.
 *
 * GitHub is asked once for the whole photo tree rather than once a house: most houses have no
 * page.json, and the ten-minute check would otherwise spend its requests on finding that out.
 */
export async function readPageFiles(): Promise<Record<string, unknown>> {
  const ids = (requireStore() === "local" ? await localPageFiles() : await githubPageFiles()).filter((id) => PROPERTY_ID.test(id));
  const read = await Promise.all(ids.map(async (id) => [id, await readPageJson(id)] as const));
  return Object.fromEntries(read.filter(([, value]) => value !== null));
}

/** One house's page.json, null when it has none, or the reason it cannot be read. */
export async function readPageJson(propertyId: string): Promise<unknown> {
  if (!PROPERTY_ID.test(propertyId)) return null;
  const path = `${POOL_PHOTOS}/${propertyId}/${PAGE_FILE}`;
  const stored = await readStored(path);
  if (!stored) return null;
  try {
    return JSON.parse(stored.text) as unknown;
  } catch (error) {
    return `${PAGE_FILE} is not valid JSON (${error instanceof Error ? error.message : "it does not parse"})`;
  }
}

/** One change to everything in a house's page.json but its photos. Refused with the reason. */
export async function changeHousePage(
  propertyId: string,
  change: (current: Record<string, unknown>) => Record<string, unknown> | { problem: string },
  words: string,
  who: string,
): Promise<void> {
  if (!PROPERTY_ID.test(propertyId)) throw new RefusedError(`Not a property ID: ${propertyId}`);
  await updateJson<Record<string, unknown>>(
    `${POOL_PHOTOS}/${propertyId}/${PAGE_FILE}`,
    () => ({ photos: [] }),
    (current) => {
      const next = change(current);
      if (typeof next.problem === "string") throw new RefusedError(next.problem);
      return next;
    },
    `Property ${propertyId}: ${words} by ${inMessage(who)}`,
  );
}

async function localPageFiles(): Promise<string[]> {
  const folders = await readdir(localPath(POOL_PHOTOS), { withFileTypes: true });
  return folders.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function githubPageFiles(): Promise<string[]> {
  const ask = async (path: string) => {
    const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
      headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      cache: "no-store",
    });
    if (!response.ok) throw new StoreError(`GitHub answered ${response.status} listing the houses' pages. ${await shortBody(response)}`);
    return (await response.json()) as unknown;
  };
  const above = (await ask(`contents/${encodeURI(CRM)}?ref=${encodeURIComponent(BRANCH)}`)) as { path?: string; sha?: string }[];
  const folder = Array.isArray(above) ? above.find((one) => one.path === POOL_PHOTOS) : undefined;
  if (!folder?.sha) throw new StoreError(`${POOL_PHOTOS} is not in the document store.`);
  const { tree, truncated } = (await ask(`git/trees/${folder.sha}?recursive=1`)) as { tree?: { path?: string }[]; truncated?: boolean };
  if (!Array.isArray(tree) || truncated) throw new StoreError("GitHub did not list every house's photo folder.");
  return tree.flatMap((one) => one.path?.match(/^([^/]+)\/page\.json$/)?.[1] ?? []);
}

/** The wording of a property's PDF, or an empty one: a property with no file still gets a PDF. */
export async function readSheetWords(propertyId: string): Promise<SheetWords> {
  if (!PROPERTY_ID.test(propertyId)) return {};
  const file = `${POOL_SHEETS}/src/${propertyId.toLowerCase()}.json`;
  const stored = await readStored(file);
  return stored ? (parseJsonObject(file, stored.text) as SheetWords) : {};
}

/** The image format the bytes themselves say, or null. The name a file arrives under is not
 * believed: it becomes the extension the gallery and the PDF tool read it by. */
export function imageExtension(bytes: Buffer): string | null {
  const ascii = (from: number, to: number) => bytes.subarray(from, to).toString("latin1");
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(0, 4) === "GIF8") return "gif";
  if (ascii(4, 8) === "ftyp" && /^(?:heic|heix|heim|heis|hevc|mif1|msf1)$/.test(ascii(8, 12))) return "heic";
  return null;
}

/** The sha git gives these bytes, which is what GitHub lists a file under. */
function blobSha(bytes: Buffer): string {
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

/** Lower-case words joined by dashes, for a file name. Empty when nothing in it is ASCII. */
function slugOf(value: string, max: number): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, max)
    .replace(/^-+|-+$/g, "");
}

export type PhotoSave = {
  kind: "photo" | "owner-reply";
  /** The room or view it shows, in a word or two. */
  room: string;
  bytes: Buffer;
  dryRun?: boolean;
};

/**
 * Save one photo of a pool property, or one screenshot of its owner's reply, as it was received.
 *
 * Named `<p-id>-<property-slug>-<date saved>-<room>`, numbered when that name is taken, the way
 * the CRM README names them. The same file already in the folder is answered by its name and not
 * saved again, so sending a thread's photos twice adds nothing.
 */
export async function savePoolPhoto(
  propertyId: string,
  photo: PhotoSave,
  who: string,
): Promise<{ name: string; path: string; duplicate: boolean }> {
  if (!PROPERTY_ID.test(propertyId)) throw new RefusedError(`Not a property ID: ${propertyId}`);
  const extension = imageExtension(photo.bytes);
  if (!extension) throw new RefusedError("That file is not a JPEG, PNG, WebP, GIF or HEIC picture.");
  const property = await readProperty(propertyId);
  if (!property) throw new RefusedError(`${propertyId} is not in ${POOL_FILE}.`);

  const reply = photo.kind === "owner-reply";
  const folder = `${POOL_PHOTOS}/${propertyId}${reply ? `/${OWNER_REPLIES}` : ""}`;
  const id = propertyId.toLowerCase();
  const day = todayInBangkok();
  const stem = reply
    ? `${id}-${day}-owner-reply`
    : [id, slugOf(property.name, 40), day, slugOf(photo.room, 30) || "photo"].filter(Boolean).join("-");
  const sha = blobSha(photo.bytes);

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const files = await listStoredFiles(folder);
    for (const file of files) {
      const held = file.sha ?? blobSha(await readFile(localPath(`${folder}/${file.name}`)));
      if (held === sha) return { name: file.name, path: `${folder}/${file.name}`, duplicate: true };
    }
    // Compared without the extension, so a JPEG and a PNG never share a number.
    const taken = new Set(files.map((file) => file.name.replace(/\.[^.]+$/, "").toLowerCase()));
    let count = 1;
    const named = () => (reply || count > 1 ? `${stem}-${count}` : stem);
    while (taken.has(named())) count += 1;
    const name = `${named()}.${extension}`;
    const path = `${folder}/${name}`;
    if (photo.dryRun) return { name, path, duplicate: false };
    try {
      await writeStored(
        path,
        photo.bytes,
        `Property ${propertyId}: ${reply ? "owner reply" : "photo"} ${name} saved by ${inMessage(who)}`,
        null,
      );
      return { name, path, duplicate: false };
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new StoreError(`Could not save the photo to ${folder}.`);
}

/* ---------------------------------------------------------------------------------------
 * Pool photos, property-pool-photos/<P-####>/.
 * ------------------------------------------------------------------------------------- */

const POOL_PHOTOS = `${CRM}/property-pool-photos`;

/**
 * A photo file name this will serve: an image extension, and nothing that could climb out of
 * the folder or hide in it, so no slash or backslash, no control character and no leading dot.
 * Files that are not photos, a README or a note, are simply not listed. The rule used to take
 * only ASCII letters, digits, dots, dashes and underscores, and only JPEG, PNG and WebP, so a
 * photo named with a space or in Thai, or saved by an iPhone as HEIC, was silently left out.
 */
const PHOTO_NAME = /^(?!\.)[^/\\\p{Cc}]{1,200}\.(?:jpe?g|png|webp|gif|avif|heic|heif)$/iu;

/** HEIC and HEIF, the iPhone's own formats, which the resizer here cannot read. */
export function isHeic(name: string): boolean {
  return /\.hei[cf]$/i.test(name);
}

/** The photos kept for one pool property, by file name, in name order. Empty when the
 * property has no folder. The README names them by room, so name order groups the rooms. */
export async function listPoolPhotos(propertyId: string): Promise<string[]> {
  if (!PROPERTY_ID.test(propertyId)) return [];
  const names = await listStored(`${POOL_PHOTOS}/${propertyId}`);
  return names.filter((name) => PHOTO_NAME.test(name)).sort();
}

/**
 * The photo to show for a property when there is room for one. The README names photos by
 * room, so a living room, an outside view or a pool says more about a house than whichever
 * room sorts first, which for one house was a bathroom basin. Photos saved without room
 * names fall back to the first.
 */
export function coverPhoto(names: string[]): string | null {
  // A HEIC photo cannot be made into a thumbnail, and most browsers cannot show it, so it is
  // never the one picture a house is chosen by.
  const shown = names.filter((name) => !isHeic(name));
  const preferred = ["living", "exterior", "view", "pool", "garden", "bedroom"];
  for (const room of preferred) {
    const hit = shown.find((name) => name.toLowerCase().includes(room));
    if (hit) return hit;
  }
  return shown[0] ?? null;
}

/** One pool photo's bytes, or null when it is not there. Raw from the contents API: the
 * JSON form base64-encodes and stops at one megabyte, and these photos are larger. */
export async function readPoolPhoto(propertyId: string, name: string): Promise<Buffer | null> {
  if (!PROPERTY_ID.test(propertyId) || !PHOTO_NAME.test(name)) return null;
  const path = `${POOL_PHOTOS}/${propertyId}/${name}`;
  const mode = requireStore();

  if (mode === "local") {
    try {
      return await readFile(localPath(path));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  // Each part of the path encoded on its own: encodeURI leaves "#" and "?" as they are, and a
  // photo name may hold either.
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
    `https://api.github.com/repos/${REPO}/contents/${encoded}?ref=${encodeURIComponent(BRANCH)}`,
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: "application/vnd.github.raw",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new StoreError(`GitHub answered ${response.status} reading ${path}.`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** README.md is navigation and _template.md is the thing a client file is copied from.
 * Neither is a client. */
function isClientFile(name: string): boolean {
  return name.endsWith(".md") && name !== "README.md" && !name.startsWith("_");
}

export type ClientRecord = {
  client_id: string;
  /** The file this came from, which carries the slug and so cannot be derived from the id. */
  file: string;
  values: Record<string, string>;
  body: string;
};

/** The client ID a file's name starts with: C-0003 from `C-0003-somchai.md`, C-10000 from
 * `C-10000-malee.md`. Empty when the name does not start with one. */
function clientIdFromFileName(name: string): string {
  return /^C-\d{4,}(?=-|\.md$)/.exec(name)?.[0] ?? "";
}

async function readClientFile(name: string): Promise<ClientRecord | null> {
  const stored = await readStored(`${CLIENTS_DIR}/${name}`);
  if (!stored) return null;
  let document: Document;
  try {
    document = splitDocument(stored.text);
  } catch {
    return null;
  }
  const values: Record<string, string> = {};
  for (const field of CLIENT_KEYS) values[field] = readValue(document.frontmatter, field);
  return {
    client_id: values.client_id || clientIdFromFileName(name) || name.slice(0, 6),
    file: name,
    values,
    body: document.body,
  };
}

/**
 * The keys the admin reads out of a client file. Everything else in the frontmatter is left
 * alone rather than dropped, which is the whole reason the frontmatter is edited line by
 * line instead of parsed and rewritten.
 */
const CLIENT_KEYS = [
  "client_id",
  "name",
  "status",
  "source_lead_id",
  "registration_id",
  "tier",
  "fee_pct",
  "onboarding_fee_thb",
  "contract_signed_date",
  "contract_start_date",
  "contract_renewal_date",
  "notice_period_days",
  "owner_blocked_nights_cap",
  "properties",
];

/**
 * Every client file, read, and the names of the ones that could not be: a file without a
 * frontmatter block the admin can find, or one gone between the listing and the read. The
 * client list names those rather than leaving them out without a word, and a new client is
 * never given the ID one of them holds.
 */
export async function readClientFiles(): Promise<{ clients: ClientRecord[]; unreadable: string[] }> {
  const names = (await listStored(CLIENTS_DIR)).filter(isClientFile).sort();
  const records = await Promise.all(names.map((name) => readClientFile(name)));
  return {
    clients: records.filter((record): record is ClientRecord => record !== null),
    unreadable: names.filter((_, index) => records[index] === null),
  };
}

export async function readClients(): Promise<ClientRecord[]> {
  return (await readClientFiles()).clients;
}

export async function readClient(clientId: string): Promise<ClientRecord | null> {
  const clients = await readClients();
  return clients.find((client) => client.client_id === clientId) ?? null;
}

/**
 * Change frontmatter keys, and the prose below them, in one client file.
 *
 * No retry loop: a client file is one person's record, two people are not editing the same
 * one in the same second, and the `sha` check still refuses a write that would overwrite a
 * change made since the read. A conflict here surfaces as a conflict rather than being
 * silently retried over.
 */
export async function updateClient(
  clientId: string,
  changes: Record<string, string>,
  body: string | null,
  who: string,
  options: Pick<RowSaveOptions, "expect"> = {},
): Promise<boolean> {
  const client = await readClient(clientId);
  if (!client) throw new StoreError(`No client ${clientId}.`);
  const path = `${CLIENTS_DIR}/${client.file}`;
  const stored = await readStored(path);
  if (!stored) throw new StoreError(`${path} is not in the document store.`);

  const document = splitDocument(stored.text);
  // Held to what the page opened with, against this read: the sha below then refuses a
  // write over anything changed after it. `body` is the prose, compared with line endings
  // made LF, because a browser may send CRLF for what the file holds as LF.
  if (options.expect) {
    const changed: string[] = [];
    for (const [key, value] of Object.entries(options.expect)) {
      if (key === "body") {
        if (proseOf(document.body) !== proseOf(value)) changed.push(key);
      } else if (CLIENT_KEYS.includes(key) && readValue(document.frontmatter, key).trim() !== value.trim()) {
        changed.push(key);
      }
    }
    if (changed.length > 0) throw staleError(CLIENT, clientId, changed, { body: "The record itself" });
  }

  let frontmatter = document.frontmatter;
  for (const [key, value] of Object.entries(changes)) {
    if (key === "client_id") continue;
    frontmatter = setValue(frontmatter, key, value);
  }
  // The fences go back as they were read, so a byte order mark or Windows line endings an
  // editor wrote are kept rather than dropped by the first save.
  const text = joinDocument({ ...document, frontmatter, body: body === null ? document.body : body });
  if (text === stored.text) return false;
  await writeStored(path, text, `Client ${clientId} edited in the admin by ${inMessage(who)}`, stored.sha);
  return true;
}

/** Prose as compared for a stale save: LF line endings, trimmed. */
function proseOf(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

/** A file name from a client's name: `C-0003-somchai.md`. */
function clientFileName(clientId: string, name: string): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "client";
  return `${clientId}-${slug}.md`;
}

/**
 * A new client, copied from `_template.md` so the prose headings and the guidance a person
 * will fill in later arrive with it, exactly as the registry's README says to do it.
 */
export async function addClient(
  values: Record<string, string>,
  who: string,
): Promise<string> {
  const template = await readStored(CLIENT_TEMPLATE);
  if (!template) {
    throw new StoreError(`${CLIENT_TEMPLATE} is not in the document store, so a client cannot be started from it.`);
  }
  // A file the admin cannot read still holds the ID its name starts with.
  const { clients, unreadable } = await readClientFiles();
  const existing = [
    ...clients.map((client) => client.client_id),
    ...unreadable.map(clientIdFromFileName).filter(Boolean),
  ];
  const clientId = nextId(existing, "C");

  const document = splitDocument(template.text);
  let frontmatter = setValue(document.frontmatter, "client_id", clientId);
  for (const [key, value] of Object.entries(values)) {
    if (key === "client_id") continue;
    frontmatter = setValue(frontmatter, key, value);
  }

  const name = values.name ?? "";
  // The heading takes the name as typed, on one line. A replacement given as a function is
  // used as it is: as a string, "$&" or "$'" in a name would have been read as a pattern.
  const heading = (name || clientId).replace(/\s+/g, " ").trim();
  const body = document.body.replace("# <Name>", () => `# ${heading}`);
  const file = clientFileName(clientId, name);
  await writeStored(
    `${CLIENTS_DIR}/${file}`,
    joinDocument({ ...document, frontmatter, body }),
    `Client ${clientId}, ${inMessage(name) || "no name yet"}, added in the admin by ${inMessage(who)}`,
    null,
  );
  return clientId;
}

// ---------------------------------------------------------------------------------------
// Contacts, opportunities, deals and activity logs: phase 1 of the CRM migration
// (as-work/crm/2026-12-06-crm-target-architecture/ in agentsiam-consulting). Nothing calls these
// from a route yet; phase 3 wires them in. They follow the functions above them: one commit
// per save, the sha check and three tries, `expect` held inside each try.
// ---------------------------------------------------------------------------------------

/** The owner leads, partners and Contacts a pool property's person is read from, for
 * personOfProperty and linkedHandles in property-person.ts. Throws when any of the three cannot
 * be read: the blocked check must not pass a house on a partial read. A screen that only shows
 * the details catches it. */
export async function readPeople(): Promise<People> {
  const [leads, partners, contacts] = await Promise.all([readOwnerLeads(), readPartners(), readContactsIfAny()]);
  return { leads, partners, contacts };
}

export async function readContacts(): Promise<Contact[]> {
  const rows = await readRows(CONTACTS_FILE, "contacts");
  return rows.filter((row) => CONTACT_ID.test(row.contact_id ?? "")) as Contact[];
}

export async function readContact(contactId: string): Promise<Contact | null> {
  return (await readContacts()).find((row) => row.contact_id === contactId) ?? null;
}

/** Every contact, or none when contacts.csv is not in the store. For the pages and routes
 * that read a lead's own columns when it has no Contact (migration phase 3a): a store without
 * the file is a store from before the migration, not a fault. Any other failure still throws. */
export async function readContactsIfAny(): Promise<Contact[]> {
  const stored = await readStored(CONTACTS_FILE);
  if (!stored) return [];
  return parseCsvObjects(stored.text).filter((row) => CONTACT_ID.test(row.contact_id ?? "")) as Contact[];
}

/** The Contact an owner lead points at, or null: no `contact_id`, or one not in the file. */
export function contactOfLead(lead: Pick<OwnerLead, "contact_id">, contacts: Contact[]): Contact | null {
  const id = (lead.contact_id ?? "").trim();
  return id ? (contacts.find((contact) => contact.contact_id === id) ?? null) : null;
}

/**
 * A pool row's owner as a Contact: through its owner lead's Contact when it has one, so a row
 * linked to a lead after the migration needs no second link, else its own `owner_contact_id`.
 */
export function contactOfProperty(
  property: Pick<PoolProperty, "owner_lead_id" | "owner_contact_id">,
  leads: Pick<OwnerLead, "lead_id" | "contact_id">[],
  contacts: Contact[],
): Contact | null {
  const lead = leads.find((row) => row.lead_id === (property.owner_lead_id ?? "").trim());
  return (lead ? contactOfLead(lead, contacts) : null) ?? contactOfLead({ contact_id: property.owner_contact_id }, contacts);
}

/** A save to a contact may say the person is not a duplicate of the contact sharing a handle,
 * as the agent API's `notADuplicate` does for owner leads: two people can share a phone. */
export type ContactSaveOptions = RowSaveOptions & { notADuplicate?: boolean };

const CONTACT_HANDLE_COLUMNS = ["email", "phone", "line_id", "line_user_id", "status"];

/** Why a contact with these handles is refused against the contacts this attempt read, or
 * null. Target architecture 6.2: a handle an active contact holds is a refusal, not a hint. */
function contactDuplicateRefusal(
  rows: Record<string, string>[],
  candidate: Partial<Contact>,
  except: string,
): string | null {
  if ((candidate.status ?? "active").trim() !== "active") return null;
  const contacts = rows.filter((row) => CONTACT_ID.test(row.contact_id ?? "")) as Contact[];
  const matches = contactsSharingHandle(
    contacts,
    {
      email: candidate.email ?? "",
      phone: candidate.phone ?? "",
      line_id: candidate.line_id ?? "",
      line_user_id: candidate.line_user_id ?? "",
    },
    except,
  );
  if (matches.length === 0) return null;
  const named = matches.map((match) => `${match.contact_id} (${match.shared.join(" and ")})`).join(", ");
  throw new DuplicateContactError(
    `Contact ${named} already holds the same details. Nothing was saved. ` +
      `If they are different people, save again saying this is not a duplicate.`,
    matches.map((match) => match.contact_id),
  );
}

export async function addContact(
  values: Partial<Contact>,
  who: string,
  options: { notADuplicate?: boolean } = {},
): Promise<string> {
  const row = { ...values, status: (values.status ?? "").trim() || "active", created_on: today() };
  return appendWithId(
    CONTACTS_FILE,
    "contact_id",
    "CT",
    row as Record<string, string>,
    (id) => `Contact ${id}, ${inMessage(values.name ?? "") || "no name yet"}, added in the admin by ${inMessage(who)}`,
    options.notADuplicate ? undefined : (rows) => contactDuplicateRefusal(rows, row, ""),
  );
}

/** A record that carries a person's name: the Contact, or a lead or partner pointing at it. */
export type NamedRecord = { kind: "contact" | "owner" | "partner"; id: string };

/**
 * The other records of the same person that carry the same name now, so a name corrected on one
 * is corrected on all. One holding a different name, such as a lead named after its house, is
 * left alone. Read before the save, while the old name is still there to compare.
 */
export async function recordsOfSameName(kind: string, id: string): Promise<NamedRecord[]> {
  if (kind !== "contact" && kind !== "owner" && kind !== "partner") return [];
  const [contacts, leads, partners] = await Promise.all([readContactsIfAny(), readOwnerLeads(), readPartners()]);
  const all = [
    ...contacts.map((row) => ({ kind: "contact" as const, id: row.contact_id, person: row.contact_id, name: row.name })),
    ...leads.map((row) => ({ kind: "owner" as const, id: row.lead_id, person: row.contact_id ?? "", name: row.name })),
    ...partners.map((row) => ({ kind: "partner" as const, id: row.partner_id, person: row.contact_id ?? "", name: row.name })),
  ];
  const self = all.find((row) => row.kind === kind && row.id === id);
  const person = (self?.person ?? "").trim();
  if (!self || !person) return [];
  return all
    .filter((row) => row !== self && row.person.trim() === person && (row.name ?? "").trim() === (self.name ?? "").trim())
    .map((row) => ({ kind: row.kind, id: row.id }));
}

/** Writes a changed name or nickname to the records `recordsOfSameName` found, and answers with
 * the ids it could not write. */
export async function carryName(records: NamedRecord[], changes: Record<string, string>, who: string): Promise<string[]> {
  const names = Object.fromEntries(Object.entries(changes).filter(([key]) => key === "name" || key === "nickname"));
  const failed: string[] = [];
  for (const { kind, id } of records) {
    try {
      if (kind === "contact") await updateContact(id, names, who);
      else if (kind === "owner") await updateOwnerLead(id, names, who);
      else await updatePartner(id, names, who);
    } catch (error) {
      console.error(`[admin/store] the name was not carried to ${id}`, error);
      failed.push(id);
    }
  }
  return failed;
}

export async function updateContact(
  contactId: string,
  changes: Partial<Contact>,
  who: string,
  options: ContactSaveOptions = {},
): Promise<boolean> {
  if (!CONTACT_ID.test(contactId)) throw new StoreError(`Not a contact ID: ${contactId}`);
  const touchesHandles = CONTACT_HANDLE_COLUMNS.some((key) => key in changes);
  const check = (rows: Record<string, string>[]): string | null => {
    if (touchesHandles && !options.notADuplicate) {
      const row = rows.find((candidate) => candidate.contact_id === contactId);
      const refused = contactDuplicateRefusal(rows, { ...row, ...changes } as Partial<Contact>, contactId);
      if (refused) return refused;
    }
    return options.check?.(rows) ?? null;
  };
  return updateCsv(
    CONTACTS_FILE,
    changeRow(CONTACTS_FILE, CONTACT, contactId, { expect: options.expect, check }, () => changes as Record<string, string>),
    editMessage(`Contact ${contactId} edited in the admin by ${inMessage(who)}`, CONTACT, "contact_id", contactId, changes as Record<string, string>),
  );
}

export async function readOpportunities(): Promise<Opportunity[]> {
  const rows = await readRows(OPPORTUNITIES_FILE, "opportunities");
  return rows.filter((row) => OPPORTUNITY_ID.test(row.opportunity_id ?? "")) as Opportunity[];
}

export async function readOpportunity(opportunityId: string): Promise<Opportunity | null> {
  return (await readOpportunities()).find((row) => row.opportunity_id === opportunityId) ?? null;
}

/** A new opportunity opens at `qualified` unless told otherwise, and never at `won`: a win
 * is a move, made with its deal. Held to the stage rules as any save is. */
export async function addOpportunity(values: Partial<Opportunity>, who: string): Promise<string> {
  const row = {
    ...values,
    stage: (values.stage ?? "").trim() || "qualified",
    opened_on: (values.opened_on ?? "").trim() || today(),
  } as Record<string, string>;
  const refused = opportunityMoveProblem("", row.stage) ?? opportunityRowProblem(row, row);
  if (refused) throw new RefusedError(refused);
  return appendWithId(
    OPPORTUNITIES_FILE,
    "opportunity_id",
    "O",
    row,
    (id) => `Opportunity ${id} for ${inMessage(values.contact_id ?? "") || "no contact"} added in the admin by ${inMessage(who)}`,
  );
}

/** Change an opportunity. The stage move is checked against the stage this attempt read, so
 * a move someone else made first is the one this move is judged from. */
export async function updateOpportunity(
  opportunityId: string,
  changes: Partial<Opportunity>,
  who: string,
  options: RowSaveOptions = {},
): Promise<boolean> {
  if (!OPPORTUNITY_ID.test(opportunityId)) throw new StoreError(`Not an opportunity ID: ${opportunityId}`);
  const changed = changes as Record<string, string>;
  const check = (rows: Record<string, string>[]): string | null => {
    const row = rows.find((candidate) => candidate.opportunity_id === opportunityId) ?? {};
    if ("stage" in changed) {
      const move = opportunityMoveProblem(row.stage ?? "", changed.stage);
      if (move) return move;
    }
    return opportunityRowProblem({ ...row, ...changed }, changed) ?? options.check?.(rows) ?? null;
  };
  return updateCsv(
    OPPORTUNITIES_FILE,
    changeRow(OPPORTUNITIES_FILE, OPPORTUNITY, opportunityId, { expect: options.expect, check }, () => changed),
    editMessage(`Opportunity ${opportunityId} edited in the admin by ${inMessage(who)}`, OPPORTUNITY, "opportunity_id", opportunityId, changed),
  );
}

export type DealRecord = {
  deal_id: string;
  /** The file this came from, which carries the slug. */
  file: string;
  values: Record<string, string>;
  body: string;
};

/** README.md and _template.md are not deals. */
function isDealFile(name: string): boolean {
  return name.endsWith(".md") && name !== "README.md" && !name.startsWith("_");
}

function dealIdFromFileName(name: string): string {
  return /^D-\d{4,}(?=-|\.md$)/.exec(name)?.[0] ?? "";
}

/** The frontmatter keys read out of a deal file: the spec's fields and the id. Every other
 * key is left in the file as it is, as with client files. */
const DEAL_KEYS = ["deal_id", ...DEAL.fields.map((field) => field.key).filter((key) => key !== "deal_id")];

async function readDealFile(name: string): Promise<DealRecord | null> {
  const stored = await readStored(`${DEALS_DIR}/${name}`);
  if (!stored) return null;
  let document: Document;
  try {
    document = splitDocument(stored.text);
  } catch {
    return null;
  }
  const values: Record<string, string> = {};
  for (const key of DEAL_KEYS) values[key] = readValue(document.frontmatter, key);
  return { deal_id: values.deal_id || dealIdFromFileName(name) || name.slice(0, 6), file: name, values, body: document.body };
}

/** Every deal file, read, and the names of those that could not be. A folder that is not
 * there yet reads as no deals. */
export async function readDealFiles(): Promise<{ deals: DealRecord[]; unreadable: string[] }> {
  const names = (await listStored(DEALS_DIR)).filter(isDealFile).sort();
  const records = await Promise.all(names.map((name) => readDealFile(name)));
  return {
    deals: records.filter((record): record is DealRecord => record !== null),
    unreadable: names.filter((_, index) => records[index] === null),
  };
}

export async function readDeals(): Promise<DealRecord[]> {
  return (await readDealFiles()).deals;
}

export async function readDeal(dealId: string): Promise<DealRecord | null> {
  return (await readDeals()).find((deal) => deal.deal_id === dealId) ?? null;
}

/** Change frontmatter keys, and the prose, in one deal file. As `updateClient`: no retry,
 * the sha refuses a write over a change made since the read. Held to `dealProblem` once the
 * change is merged in. */
export async function updateDeal(
  dealId: string,
  changes: Record<string, string>,
  body: string | null,
  who: string,
  options: Pick<RowSaveOptions, "expect"> = {},
): Promise<boolean> {
  if (!DEAL_ID.test(dealId)) throw new StoreError(`Not a deal ID: ${dealId}`);
  const deal = await readDeal(dealId);
  if (!deal) throw new StoreError(`No deal ${dealId}.`);
  const path = `${DEALS_DIR}/${deal.file}`;
  const stored = await readStored(path);
  if (!stored) throw new StoreError(`${path} is not in the document store.`);

  const document = splitDocument(stored.text);
  if (options.expect) {
    const changed: string[] = [];
    for (const [key, value] of Object.entries(options.expect)) {
      if (key === "body") {
        if (proseOf(document.body) !== proseOf(value)) changed.push(key);
      } else if (DEAL_KEYS.includes(key) && readValue(document.frontmatter, key).trim() !== value.trim()) {
        changed.push(key);
      }
    }
    if (changed.length > 0) throw staleError(DEAL, dealId, changed, { body: "The record itself" });
  }

  const merged: Record<string, string> = {};
  for (const key of DEAL_KEYS) merged[key] = readValue(document.frontmatter, key);
  Object.assign(merged, changes);
  const refused = dealProblem(merged);
  if (refused) throw new RefusedError(refused);

  let frontmatter = document.frontmatter;
  for (const [key, value] of Object.entries(changes)) {
    if (key === "deal_id") continue;
    frontmatter = setValue(frontmatter, key, value);
  }
  const text = joinDocument({ ...document, frontmatter, body: body === null ? document.body : body });
  if (text === stored.text) return false;
  await writeStored(path, text, `Deal ${dealId} edited in the admin by ${inMessage(who)}`, stored.sha);
  return true;
}

/** `D-0001-somchai-villa.md`, from the deal's name. */
function dealFileName(dealId: string, name: string): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "deal";
  return `${dealId}-${slug}.md`;
}

/** A new deal, copied from `deals/_template.md` as a client is from its template. Held to
 * `dealProblem` before anything is written. */
export async function addDeal(values: Record<string, string>, who: string): Promise<string> {
  const refused = dealProblem(values);
  if (refused) throw new RefusedError(refused);
  const template = await readStored(DEAL_TEMPLATE);
  if (!template) {
    throw new StoreError(`${DEAL_TEMPLATE} is not in the document store, so a deal cannot be started from it.`);
  }
  const { deals, unreadable } = await readDealFiles();
  const existing = [...deals.map((deal) => deal.deal_id), ...unreadable.map(dealIdFromFileName).filter(Boolean)];
  const dealId = nextId(existing, "D");

  const document = splitDocument(template.text);
  let frontmatter = setValue(document.frontmatter, "deal_id", dealId);
  const row = { ...values, created_on: today() };
  for (const [key, value] of Object.entries(row)) {
    if (key === "deal_id") continue;
    frontmatter = setValue(frontmatter, key, value);
  }
  const name = values.name ?? "";
  const heading = (name || dealId).replace(/\s+/g, " ").trim();
  const body = document.body.replace("# <Name>", () => `# ${heading}`);
  await writeStored(
    `${DEALS_DIR}/${dealFileName(dealId, name)}`,
    joinDocument({ ...document, frontmatter, body }),
    `Deal ${dealId}, ${inMessage(name) || "no name yet"}, added in the admin by ${inMessage(who)}`,
    null,
  );
  return dealId;
}

/** Where a record's activity log lives. Throws for anything that is not a record ID. */
export function activityLogFile(recordId: string): string {
  if (!ACTIVITY_RECORD_ID.test(recordId)) throw new StoreError(`Not a record ID: ${recordId}`);
  return `${ACTIVITY_DIR}/${recordId}.json`;
}

/** A record's activity log, oldest first. A record with no file yet has an empty log. */
export async function readActivityLog(recordId: string): Promise<ActivityLog> {
  const path = activityLogFile(recordId);
  const stored = await readStored(path);
  if (!stored) return { record_id: recordId, entries: [] };
  const data = parseJsonObject(path, stored.text);
  return {
    record_id: typeof data.record_id === "string" ? data.record_id : recordId,
    entries: Array.isArray(data.entries) ? (data.entries as ActivityEntry[]) : [],
  };
}

/** Why an entry cannot go into a log, or null. */
export function activityEntryProblem(entry: ActivityEntry): string | null {
  if (!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(entry.on ?? "")) {
    return "An activity entry needs its date, YYYY-MM-DD or a full timestamp.";
  }
  if (!(ACTIVITY_TYPES as readonly string[]).includes(entry.type)) return `Not an activity type: ${entry.type}`;
  if (!(ACTIVITY_SOURCES as readonly string[]).includes(entry.source)) return `Not an activity source: ${entry.source}`;
  if (!(entry.who ?? "").trim()) return "An activity entry needs who it is from.";
  if (!(entry.text ?? "").trim()) return "An activity entry needs its text.";
  if (entry.text.length > 10000) return "An activity entry takes up to 10,000 characters.";
  return null;
}

/**
 * Add one entry to the end of a record's activity log, creating the file when the record has
 * none. Append only (target architecture 6.6): nothing here edits or removes an entry. The
 * shortlists' retry-safe JSON update, so an entry someone else added first is kept.
 */
export async function appendActivityEntry(recordId: string, entry: ActivityEntry): Promise<ActivityLog> {
  const path = activityLogFile(recordId);
  const refused = activityEntryProblem(entry);
  if (refused) throw new RefusedError(refused);
  const clean: ActivityEntry = {
    on: entry.on,
    type: entry.type,
    channel: (entry.channel ?? "").trim(),
    who: entry.who.trim(),
    text: entry.text.trim(),
    source: entry.source,
  };
  return updateJson<ActivityLog>(
    path,
    () => ({ record_id: recordId, entries: [] }),
    (current) => ({
      record_id: typeof current?.record_id === "string" && current.record_id ? current.record_id : recordId,
      entries: [...(Array.isArray(current?.entries) ? current.entries : []), clean],
    }),
    `Activity on ${recordId}: ${clean.type}, by ${inMessage(clean.who)}`,
  );
}

/** Where a change made here lands, for the screen to say out loud. */
export type Activity = {
  sha: string;
  /** When the commit was made, as ISO 8601. */
  when: string;
  /** The commit's first line. */
  subject: string;
  /** The commit on GitHub, or null for a local checkout. */
  url: string | null;
};

const run = promisify(execFile);

/** Where a record's file used to live. Commits from before a rename touched the old path, and
 * neither GitHub's list of the commits to a path nor `git log` for it goes back past the
 * rename. (`git log --follow` would, but not together with `--grep`.) */
const FORMER_PATHS: Record<string, string[]> = {
  [LEADS_FILE]: [`${CRM}/guest-leads.csv`],
};

/** GitHub lists a file's commits a hundred to a page. At most this many pages are read, the
 * file's latest thousand commits, so opening a record never waits on a whole history. */
const COMMIT_PAGE = 100;
const MOST_PAGES = 10;
/** The most commits naming a record that `git log` is asked for in a local checkout. */
const MOST_LOCAL = 1000;

type GitHubCommit = {
  sha: string;
  html_url?: string;
  commit: { message: string; author?: { date?: string }; committer?: { date?: string } };
};

/** A refusal from GitHub, in the words the panel prints. */
class GitHubRefusal extends Error {}

async function githubCommitPage(path: string, page: number): Promise<{ commits: GitHubCommit[]; last: number }> {
  const query = new URLSearchParams({ path, sha: BRANCH, per_page: String(COMMIT_PAGE), page: String(page) });
  const response = await fetch(`https://api.github.com/repos/${REPO}/commits?${query.toString()}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (!response.ok) throw new GitHubRefusal(`GitHub answered ${response.status} listing the commits to ${path}.`);
  // The Link header names the last page; the last page itself, or a list of one page, has none.
  const last = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(response.headers.get("link") ?? "");
  return { commits: (await response.json()) as GitHubCommit[], last: last ? Number(last[1]) : page };
}

/** A file's commits on GitHub, as far back as `MOST_PAGES` reach. The first page says how many
 * there are, and the rest are asked for together. `more` when older ones were not read. */
async function githubCommits(path: string): Promise<{ commits: GitHubCommit[]; more: boolean }> {
  const first = await githubCommitPage(path, 1);
  const last = Math.min(first.last, MOST_PAGES);
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, index) => githubCommitPage(path, index + 2)));
  return { commits: [first, ...rest].flatMap((page) => page.commits), more: first.last > MOST_PAGES };
}

function newestFirst(a: Activity, b: Activity): number {
  return (Date.parse(b.when) || 0) - (Date.parse(a.when) || 0);
}

/**
 * The commits that changed one record's file and name the record, newest first: every save
 * from the admin, which names the ID in its message, and any commit by hand that does.
 *
 * From GitHub's commit lists for the file and for where it lived before a rename, or from
 * `git log` for both in a local checkout. Only the first hundred of GitHub's list used to be
 * read, so once a hundred later saves to the file named other records, the panel was empty
 * and said no commit named this one. Now up to `MOST_PAGES` pages are read, and `more` says
 * when the file has older commits than that, so the page can say the search stopped.
 *
 * A commit that changed the row without naming it is not found, which is why the page says
 * these are the commits that name it. Fails soft: the panel says it could not read the
 * history and the page carries on.
 */
export async function readActivity(
  path: string,
  id: string,
): Promise<{ entries: Activity[]; problem: string | null; more: boolean }> {
  const names = new RegExp(`(^|[^A-Za-z0-9-])${id.replace(/-/g, "\\-")}(?![0-9])`);
  const mode = storeMode();
  try {
    if (mode === "github") {
      const reads = await Promise.all([path, ...(FORMER_PATHS[path] ?? [])].map(githubCommits));
      const seen = new Set<string>();
      const entries: Activity[] = [];
      for (const item of reads.flatMap((read) => read.commits)) {
        if (seen.has(item.sha)) continue;
        seen.add(item.sha);
        const subject = item.commit.message.split("\n")[0];
        if (!names.test(subject)) continue;
        entries.push({
          sha: item.sha,
          when: item.commit.author?.date ?? item.commit.committer?.date ?? "",
          subject,
          url: item.html_url ?? `https://github.com/${REPO}/commit/${item.sha}`,
        });
      }
      return { entries: entries.sort(newestFirst), problem: null, more: reads.some((read) => read.more) };
    }
    if (mode === "local") {
      const root = resolve(/* turbopackIgnore: true */ LOCAL);
      if (!existsSync(join(root, ".git"))) {
        return {
          entries: [],
          problem: "This copy of the document store is not a git checkout, so it has no history to read.",
          more: false,
        };
      }
      // Only the commits whose message carries the ID, so the limit counts this record's own.
      const { stdout } = await run(
        "git",
        [
          "-C",
          root,
          "log",
          "-F",
          `--grep=${id}`,
          "-n",
          String(MOST_LOCAL),
          "--format=%H%x09%aI%x09%s",
          "--",
          path,
          ...(FORMER_PATHS[path] ?? []),
        ],
        { maxBuffer: 4 * 1024 * 1024 },
      );
      const lines = stdout.split("\n").filter(Boolean);
      return {
        entries: lines
          .map((line) => {
            const [sha, when, ...rest] = line.split("\t");
            return { sha, when, subject: rest.join("\t"), url: null };
          })
          .filter((entry) => names.test(entry.subject)),
        problem: null,
        more: lines.length >= MOST_LOCAL,
      };
    }
    return { entries: [], problem: storeProblem(), more: false };
  } catch (error) {
    if (error instanceof GitHubRefusal) return { entries: [], problem: error.message, more: false };
    return {
      entries: [],
      problem: `The history could not be read: ${error instanceof Error ? error.message : "unknown error"}`,
      more: false,
    };
  }
}

export function storeDescription(): string {
  const mode = storeMode();
  if (mode === "github") return `${REPO} on ${BRANCH}, through GitHub`;
  if (mode === "local") return `${LOCAL}, on this machine`;
  return "nowhere: the document store is not configured";
}

// -- Guest reviews ------------------------------------------------------------------------
//
// One file for every property, beside the units it is about rather than in the CRM: a review
// is about a stay, not about winning anybody. Written by the public review form through
// /api/review and decided in /admin/reviews; read by the property pages, through the cached
// reader in src/lib/guest-reviews/published.ts rather than through this module.

export const GUEST_REVIEWS_FILE = "as-operations/guest-reviews/guest-reviews.json";

export async function readGuestReviews(): Promise<GuestReviewFile> {
  const stored = await readStored(GUEST_REVIEWS_FILE);
  if (!stored) return { reviews: [] };
  const parsed = JSON.parse(stored.text) as GuestReviewFile;
  if (!Array.isArray(parsed.reviews)) {
    throw new StoreError(`${GUEST_REVIEWS_FILE} has no reviews list.`);
  }
  return parsed;
}

/** The first review creates the file, which is the one place an absent file is not an
 *  error: there is nothing to lose by starting an empty list. */
export async function updateGuestReviews(
  change: (current: GuestReviewFile) => GuestReviewFile,
  message: string,
): Promise<GuestReviewFile> {
  return updateJson<GuestReviewFile>(GUEST_REVIEWS_FILE, () => ({ reviews: [] }), change, message);
}
