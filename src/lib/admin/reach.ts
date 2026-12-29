/**
 * How to reach a person, one answer for a guest, an owner, a partner or a contact, on every
 * channel (Paul, 29/12/2026: "this should work the same way throughout and regardless of
 * channel. Buzz Agents or Human colleague should be able to identify within a glance").
 *
 * The main channel comes first, with what to use on it, then the other ways we hold. Every admin
 * page and list shows it through components/admin/reach-them.tsx, and the agent API answers the
 * same words as `reach`, so nobody works it out from the columns again.
 *
 * Pure: worked out on every read and never written. Email, phone and LINE ID come from their own
 * columns, and where an owner's or partner's sit in the free text (`contact_info`, or
 * `contact_notes` on a Contact), they are read from there.
 */

type Cells = Partial<
  Record<
    "main_channel" | "contact_channel" | "email" | "phone" | "line_id" | "line_user_id" | "contact_info" | "contact_notes",
    string
  >
>;

export type Way = { label: string; value: string; href?: string };

export type Reach = {
  /** The one channel we use with them, or "" when nobody has set it. */
  channel: string;
  /** What to use on that channel, or null when it is not saved. */
  at: Way | null;
  /** What is missing when `at` is null. */
  note: string;
  /** Whether something has to be added before anyone can write to them from here. */
  missing: boolean;
  /** Every other way we hold. */
  also: Way[];
};

const text = (value: string | undefined | null) => (value ?? "").trim();

const FACEBOOK = /(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook\.com|m\.me)\/[^\s;,)]+/i;

/** Phone numbers in free text, web addresses left out, one number written two ways once. */
function phonesIn(words: string): string[] {
  const found = words.replace(/\S+\.\S+\/\S*/g, " ").match(/(?:\+\d|\b0)[\d -]{7,}\d/g) ?? [];
  const seen = new Set<string>();
  return found.filter((phone) => {
    const key = phone.replace(/\D/g, "").slice(-9);
    return seen.has(key) ? false : Boolean(seen.add(key));
  });
}

/** The ways a row holds, by kind. */
function waysOf(row: Cells): Record<"email" | "phone" | "line" | "facebook" | "wechat" | "other", Way | null> {
  const words = [text(row.contact_info), text(row.contact_notes)].filter(Boolean).join("; ");
  const phones = phonesIn([text(row.phone), words].filter(Boolean).join("; "));
  const lineId = text(row.line_id) || text(/LINE ID[^:;]*:\s*'?([^;']+)/i.exec(words)?.[1]);
  const link = FACEBOOK.exec(words)?.[0] ?? "";
  const facebookName = link ? "" : text(/Facebook:\s*([^;]+)/i.exec(words)?.[1]);
  const wechat = text(/WeChat:?\s+([^\s;,]+)/i.exec(words)?.[1]);
  return {
    email: text(row.email) ? { label: "Email", value: text(row.email) } : null,
    phone: phones.length || text(row.phone) ? { label: "Phone", value: phones.join(", ") || text(row.phone) } : null,
    line: lineId ? { label: "LINE ID", value: lineId } : null,
    facebook: link
      ? { label: "Facebook", value: "profile link", href: link.startsWith("http") ? link.replace(/^http:/i, "https:") : `https://${link}` }
      : facebookName
        ? { label: "Facebook", value: facebookName }
        : null,
    wechat: wechat ? { label: "WeChat", value: wechat } : null,
    // Nothing recognised in the free text: shown as written rather than lost.
    other: words && !phones.length && !link && !facebookName && !wechat && !(lineId && !text(row.line_id)) ? { label: "Note", value: words } : null,
  };
}

/**
 * `row` is the guest lead, owner lead or partner. `contact` is their Contact when they have one,
 * which then holds their details.
 */
export function reachOf(row: Cells, { contact = null }: { contact?: Cells | null } = {}): Reach {
  const channel = text(row.main_channel);
  const held = contact ?? row;
  const ways = waysOf(held);
  const linked = Boolean(text(held.line_user_id));

  let used: Way | null = null;
  let note = "";
  if (!channel) {
    note = "Set the main channel";
  } else if (/^email/i.test(channel)) {
    used = ways.email;
    note = "No email address saved";
  } else if (/^line oa/i.test(channel)) {
    // The LINE OA sends to a linked account and to nothing else.
    used = linked ? { label: "LINE", value: "linked, sent from Drafts" } : null;
    note = "Not linked to the LINE OA yet";
  } else if (/^line/i.test(channel)) {
    // A number finds a person on LINE too, which is how several owners were added.
    used = ways.line ?? (ways.phone ? { label: "LINE by phone", value: ways.phone.value } : null);
    note = "No LINE ID saved";
  } else if (/^facebook/i.test(channel)) {
    used = ways.facebook;
    note = "No Facebook link saved";
  } else {
    used = ways.phone;
    note = "No phone number saved";
  }

  const also = Object.values(ways).filter(
    (way): way is Way => way !== null && !(used && way.value === used.value && way.href === used.href),
  );
  return { channel, at: used, note: used ? "" : note, missing: !used, also };
}

const words = (way: Way) => `${way.label} ${way.href ?? way.value}`;

/** The same in one line, for an agent: "Email (hi@agentsiam.com): name@example.com. Also: LINE ID
 * somchai." */
export function reachLine(reach: Reach): string {
  const first = reach.channel
    ? `${reach.channel}: ${reach.at ? (reach.at.label === "Email" ? reach.at.value : words(reach.at)) : reach.note}`
    : "Main channel not set";
  return `${first}.${reach.also.length ? ` Also: ${reach.also.map(words).join("; ")}.` : ""}`;
}
