/**
 * The admin's keyboard shortcuts, read the same way whatever keyboard layout is switched on.
 *
 * `event.key` is the character the layout types, so with the Thai layout on, Ctrl+S arrives as
 * "ห" and a check for "s" misses it, and the browser saves the page as HTML instead. The key's
 * position, `event.code`, is the same on every layout. A Latin letter in `event.key` still
 * wins, so a Dvorak or AZERTY keyboard gets the letter printed on the key, as it expects.
 */

type Keyed = Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "altKey">;

/** The letter a shortcut was pressed with, in lower case, or "" for a key that is not one. */
export function shortcutLetter(event: Keyed): string {
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase();
  const position = /^Key([A-Z])$/.exec(event.code);
  return position ? position[1].toLowerCase() : "";
}

/** Cmd or Ctrl with a letter, and not Alt, which types characters on some layouts. */
export function isCommand(event: Keyed, letter: string): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && shortcutLetter(event) === letter;
}

/**
 * The "/" key. Where a layout types "/" somewhere else, as German does on Shift+7, the character
 * decides; where the key in the "/" position types a letter of another script, as the Thai
 * layout's does, the position decides.
 */
export function isSlash(event: Keyed): boolean {
  return event.key === "/" || (event.code === "Slash" && !/^[\x20-\x7e]$/.test(event.key));
}
