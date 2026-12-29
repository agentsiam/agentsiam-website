/**
 * A person's name as the admin shows it: the full name, then the nickname in brackets, because
 * Thai people are mostly known and spoken to by their nickname (Paul, 29/12/2026). The two are
 * kept in columns of their own, `name` and `nickname`, on every lead, partner and contact.
 */
export function shownName(row: { name?: string; nickname?: string }): string {
  const name = (row.name ?? "").trim();
  const nickname = (row.nickname ?? "").trim();
  if (!name) return nickname;
  return nickname && nickname !== name ? `${name} (${nickname})` : name;
}

/** Whether the name cell holds a stand-in, such as "Agent on LINE akirinn88 (name not yet
 * known)", so the page offers to add the name rather than to edit it. */
export function nameMissing(name: string): boolean {
  return !name.trim() || /name not (yet )?known|^unnamed\b/i.test(name);
}
