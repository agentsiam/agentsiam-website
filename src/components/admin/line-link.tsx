import { getConversation, STORE_READY, type LineConversation } from "@/lib/line-store";

/**
 * Whose LINE a lead's `line_user_id` is, read from the conversations the webhook records.
 *
 * The ID is pasted by hand from an email, and 33 characters that all look alike are easy to
 * get wrong in a way nothing else would show until a draft was refused. The profile name
 * beside it is the check: the person pasting knows whose lead it is. Says nothing when the
 * lead has no ID or this deployment has no store, and a read that fails is said to have
 * failed rather than read as "nobody".
 */
export async function LineLink({ userId }: { userId?: string }) {
  if (!userId || !STORE_READY) return null;

  let conversation: LineConversation | undefined;
  let failed = false;
  try {
    conversation = await getConversation(userId);
  } catch {
    failed = true;
  }

  const text = failed
    ? "Could not check this LINE user ID: the LINE record did not answer."
    : !conversation
      ? "Nobody with this LINE user ID has added the account or written to it. Check it against the LINE email."
      : conversation.following === false
        ? `On LINE as ${conversation.name ?? "a person with no profile name"}, who has blocked the account. Nothing sent on LINE reaches them.`
        : `On LINE as ${conversation.name ?? "a person with no profile name"}. The sales agent can draft to them there.`;
  const warn = failed || !conversation || conversation.following === false;

  return (
    <p
      className={`mt-3 rounded-[10px] p-3 text-sm ${warn ? "bg-wash-red text-deep-red" : "bg-surface-2 text-text"}`}
    >
      {text}
    </p>
  );
}
