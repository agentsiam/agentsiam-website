import { createHash } from "node:crypto";
import { LINE_API_READY, pushText } from "../line-api";
import { getConversation, listConversations, saveMessage, STORE_READY } from "../line-store";
import { recordTold, syncCancelled, unseen, type Cancelled } from "./cancelled";
import { knownPeople } from "./devices";
import { parseDocument, todayInBangkok } from "./document";
import { englishDay } from "./english";
import { del, getJson, lineKey, readNote, set, withLock } from "./store";
import { asTeamLang, DEFAULT_TEAM_LANG, teamStrings, written } from "./strings";

/**
 * Telling somebody on LINE that a clean she had accepted is cancelled.
 *
 * Paul, 17/12/2026: an automatic message from the AgentSiam account. The app cannot alert anybody,
 * so without this she finds out the next time she happens to open it.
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
function retryKey(person: string, rows: Cancelled[]): string {
  const hex = createHash("sha256")
    .update([person, ...rows.map((one) => `${one.slug} ${one.at}`)].join("|"))
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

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
export async function tellCancelled(person: string, app: string): Promise<"nothing" | "told" | "unlinked" | "failed"> {
  const today = todayInBangkok();
  const rows = unseen(await syncCancelled(person)).filter((one) => !one.toldAt && one.date >= today);
  if (rows.length === 0) return "nothing";
  const link = await lineOf(person);
  if (!link) return "unlinked";

  const slugs = rows.map((one) => one.slug);
  const fail = async (why: string) => {
    await recordTold(person, slugs, why);
    return "failed" as const;
  };
  if (!LINE_API_READY) return fail("sending on LINE is not switched on");
  // LINE accepts a message to somebody who has blocked the account and delivers it to nobody.
  if (STORE_READY && (await getConversation(link.userId))?.following === false) {
    return fail("she has blocked the AgentSiam LINE account");
  }
  const text = await messageFor(person, rows, app);
  const sent = await pushText(link.userId, text, retryKey(person, rows));
  if (!sent.ok && !sent.duplicate) return fail(sent.error);
  await recordTold(person, slugs, null);

  if (sent.ok && STORE_READY) {
    // Beside the conversation it belongs to, like everything else the account sends. It has gone
    // whether or not this is written.
    await saveMessage({
      id: sent.id, userId: link.userId, direction: "out", type: "text", body: text,
      ts: Math.floor(Date.now() / 1000), sentBy: "cleaning app",
    }).catch((error) => console.error("[cleaning/line] sent but not recorded", error));
  }
  return "told";
}
