import { createHash } from "node:crypto";
import { LINE_API_READY, pushText } from "../line-api";
import { getConversation, listConversations, saveMessage, STORE_READY } from "../line-store";
import { acceptState, agreedShape } from "./accept";
import { scheduleFor } from "./assign";
import { recordTold, syncCancelled, unseen, type Cancelled } from "./cancelled";
import { knownPeople } from "./devices";
import { builtAtDigits, parseDocument, propertyOf, todayInBangkok, visitSlug, type TeamDocument, type Visit } from "./document";
import { englishDay, visitLine } from "./english";
import { askedKey, del, getJson, lineKey, readNote, set, withLock } from "./store";
import { asTeamLang, DEFAULT_TEAM_LANG, teamStrings, written } from "./strings";

/**
 * Telling somebody on LINE that a clean she had accepted is cancelled, and that new ones wait for
 * her answer.
 *
 * Paul, 17/12/2026: an automatic message from the AgentSiam account. The app cannot alert anybody,
 * so without this she finds out the next time she happens to open it. The same day he asked for new
 * work too, with one reminder after a day without an answer.
 *
 * **Paul picks whose LINE is whose, once.** LINE gives an id only for a person who has added or
 * messaged the account, and nothing in a LINE message says which cleaner that is. He picks from the
 * people in the record on /admin/cleaning/team, by the name and the last message.
 *
 * **One message per person per run, and each cancellation once.** The message does not stand in for
 * her acknowledgement: she still presses the button in the app, and the board shows both.
 */

export type LineLink = { userId: string; name: string; linkedAt: string };
export type LinePerson = { userId: string; name: string; lastBody: string };

export async function lineOf(person: string): Promise<LineLink | null> {
  const link = (await getJson(lineKey(person))) as LineLink | null;
  return link && typeof link.userId === "string" ? link : null;
}

/** Everybody who has messaged or added the account and not blocked it, the latest first. */
export async function linePeople(): Promise<LinePerson[]> {
  if (!STORE_READY) return [];
  return (await listConversations(200))
    .filter((one) => one.following !== false)
    .map((one) => ({ userId: one.userId, name: one.name ?? "", lastBody: one.lastBody.slice(0, 60) }));
}

export async function linkLine(person: string, userId: string): Promise<"ok" | "unknown" | "taken"> {
  const one = (await linePeople()).find((known) => known.userId === userId);
  if (!one) return "unknown";
  return withLock("line-links", async () => {
    for (const other of await knownPeople()) {
      if (other !== person && (await lineOf(other))?.userId === userId) return "taken";
    }
    const link: LineLink = { userId, name: one.name, linkedAt: new Date().toISOString() };
    await set(lineKey(person), JSON.stringify(link));
    return "ok";
  });
}

export async function unlinkLine(person: string): Promise<void> {
  await del(lineKey(person));
}

/** The same request always carries the same key, so a retry after a timeout is not a second message. */
function retryKey(parts: string[]): string {
  const hex = createHash("sha256").update(parts.join("|")).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Send her one message and record it. Null when it went, and otherwise why it did not. */
async function send(link: LineLink, text: string, key: string): Promise<string | null> {
  if (!LINE_API_READY) return "sending on LINE is not switched on";
  // LINE accepts a message to somebody who has blocked the account and delivers it to nobody.
  if (STORE_READY && (await getConversation(link.userId))?.following === false) {
    return "she has blocked the AgentSiam LINE account";
  }
  const sent = await pushText(link.userId, text, key);
  if (!sent.ok && !sent.duplicate) return sent.error;
  if (sent.ok && STORE_READY) {
    // Beside the conversation it belongs to, like everything else the account sends. It has gone
    // whether or not this is written.
    await saveMessage({
      id: sent.id, userId: link.userId, direction: "out", type: "text", body: text,
      ts: Math.floor(Date.now() / 1000), sentBy: "cleaning app",
    }).catch((error) => console.error("[cleaning/line] sent but not recorded", error));
  }
  return null;
}

export type Told = "nothing" | "told" | "unlinked" | "failed";

/** The message: Paul's own sentence, the day and house of each clean, and the way into the app. */
async function messageFor(person: string, rows: Cancelled[], app: string): Promise<string> {
  const lang = asTeamLang(parseDocument(await readNote(person))?.lang) ?? DEFAULT_TEAM_LANG;
  const lines = rows.map((one) => {
    const day = (lang === "en" ? englishDay(one.date) : one.label) || one.date.split("-").reverse().join("/");
    return `- ${day} - ${one.time}${one.house ? `, ${one.house}` : ""}`;
  });
  return [written(teamStrings(lang).cancelledIntro), lines.join("\n"), app].filter(Boolean).join("\n\n");
}

/**
 * Bring one person's cancellations up to date and tell her about any she has not been told of.
 *
 * Nothing goes out about a day that has passed, or a clean she has already acknowledged. A person
 * Paul has not linked is left untold, and told on the first run after he links her.
 */
export async function tellCancelled(person: string, app: string): Promise<Told> {
  const today = todayInBangkok();
  const rows = unseen(await syncCancelled(person)).filter((one) => !one.toldAt && one.date >= today);
  if (rows.length === 0) return "nothing";
  const link = await lineOf(person);
  if (!link) return "unlinked";

  const error = await send(
    link,
    await messageFor(person, rows, app),
    retryKey([person, ...rows.map((one) => `${one.slug} ${one.at}`)]),
  );
  await recordTold(person, rows.map((one) => one.slug), error);
  return error ? "failed" : "told";
}

/** One clean LINE has told her about. `shape` is what it was when it was sent, so a clean that
 * changes and is asked about again in the app is told again here. */
type Asked = { slug: string; shape: string; askedAt: string; remindedAt: string | null };
/** `round` counts the messages that went, so that the same cleans asked about a second time are a
 * second message and not a retry of the first. */
type AskedRecord = { rows: Asked[]; round: number; error?: string };

/** A day, less half an hour, because the daily run may come round a little early. */
const REMIND_MS = 23.5 * 60 * 60 * 1000;
const ASKED_TTL = 60 * 60 * 24 * 400;

async function readAsked(person: string): Promise<AskedRecord> {
  const record = (await getJson(askedKey(person))) as Partial<AskedRecord> | null;
  return { rows: Array.isArray(record?.rows) ? record.rows : [], round: record?.round ?? 0, error: record?.error };
}

/** Whether a clean has still to start. One whose hour cannot be read counts until its day is over. */
function ahead(visit: Visit, now: number): boolean {
  const start = Date.parse(`${visit.date}T${visit.time.replace(".", ":").padStart(5, "0")}:00+07:00`);
  return Number.isFinite(start) ? start > now : visit.date >= todayInBangkok(new Date(now));
}

function newWorkMessage(document: TeamDocument, visits: Visit[], app: string): string {
  const lang = asTeamLang(document.lang) ?? DEFAULT_TEAM_LANG;
  const t = teamStrings(lang);
  const lines = visits.map((visit) =>
    [
      `- ${visitLine(visit, lang)}`,
      propertyOf(document, visit)?.name,
      visit.type === "midstay" ? written(t.lineOccupied) : "",
      visit.note,
    ].filter(Boolean).join(", "),
  );
  return [written(t.acceptHeading), lines.join("\n"), app].filter(Boolean).join("\n\n");
}

/**
 * Tell one person about the cleans waiting for her answer.
 *
 * Once when a clean is new to her, and once more when a day has gone by without an answer. After
 * that it is Paul's to chase: the admin shows it as not answered. Whatever is due goes in one
 * message. A clean that was answered, changed or taken away is forgotten here, so if it is ever
 * asked about again it is new.
 */
export async function tellNew(person: string, app: string, now: number = Date.now()): Promise<Told> {
  const schedule = await scheduleFor(person);
  if (!schedule) return "nothing";
  const { waiting } = await acceptState(person, schedule.visits);
  const open = schedule.visits.filter((visit) => waiting.has(visitSlug(visit)) && ahead(visit, now));
  const record = await readAsked(person);
  const save = (next: AskedRecord) => set(askedKey(person), JSON.stringify(next), ASKED_TTL);

  const rowOf = (visit: Visit) =>
    record.rows.find((row) => row.slug === visitSlug(visit) && row.shape === agreedShape(visit));
  const kept = open.flatMap((visit) => rowOf(visit) ?? []);
  const due = open.filter((visit) => {
    const row = rowOf(visit);
    return !row || (!row.remindedAt && now - Date.parse(row.askedAt) >= REMIND_MS);
  });
  if (due.length === 0) {
    if (kept.length !== record.rows.length || record.error) await save({ rows: kept, round: record.round });
    return "nothing";
  }
  const link = await lineOf(person);
  if (!link) return "unlinked";

  const error = await send(
    link,
    newWorkMessage(schedule, due, app),
    retryKey([person, "new", String(record.round), ...due.map((visit) => `${visitSlug(visit)} ${agreedShape(visit)}`)]),
  );
  if (error) {
    await save({ rows: kept, round: record.round, error });
    return "failed";
  }
  const at = new Date(now).toISOString();
  await save({
    round: record.round + 1,
    rows: open.map((visit) => {
      const row = rowOf(visit);
      if (!row) return { slug: visitSlug(visit), shape: agreedShape(visit), askedAt: at, remindedAt: null };
      return due.includes(visit) ? { ...row, remindedAt: at } : row;
    }),
  });
  return "told";
}

/** Where LINE stands with one person's unanswered cleans, in words for the admin. */
export async function askedWords(person: string): Promise<(slug: string) => string> {
  const [record, link] = await Promise.all([readAsked(person), lineOf(person)]);
  return (slug) => {
    const row = record.rows.find((one) => one.slug === slug);
    if (row?.remindedAt) return `LINE sent, reminded ${builtAtDigits(row.remindedAt) ?? ""}`;
    if (row) return `LINE sent ${builtAtDigits(row.askedAt) ?? ""}`;
    if (!link) return "no LINE linked";
    if (record.error) return `LINE not sent: ${record.error}`;
    return "LINE goes out at the next 09.00 run";
  };
}
