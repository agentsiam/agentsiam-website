/**
 * A place as Google Maps gives it, read into the `latitude, longitude` a cell holds. Paul,
 * 27/12/2026: what is copied there is pasted as it is, never edited first. Pure.
 */

const PAIR = String.raw`(-?\d{1,3}\.\d+)\s*°?\s*[,;\s]\s*(-?\d{1,3}\.\d+)\s*°?`;
const DEGREES = String.raw`(\d{1,3})°\s*(\d{1,2})['′’]\s*(\d{1,2}(?:\.\d+)?)["″”]\s*`;

/** Six decimals is about 10 cm. A shorter number is left as it came: how many decimals it has
 * says whether it is a place or only a neighbourhood. */
function shorten(number: string): string {
  return (number.split(".")[1]?.length ?? 0) > 6 ? Number(number).toFixed(6) : number;
}

function fromDegrees(text: string): string | null {
  const found = text.match(new RegExp(`${DEGREES}N[,\\s]*${DEGREES}E`));
  if (!found) return null;
  const [lat, lng] = [found.slice(1, 4), found.slice(4, 7)].map(([d, m, s]) => Number(d) + Number(m) / 60 + Number(s) / 3600);
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

/** The place in a Google Maps address. The part after `@` is only the middle of the screen, so it
 * is not read. */
function fromLink(text: string): string | null {
  let link = text;
  try {
    link = decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    // A stray % in the address: it is read as it stands.
  }
  const pin = [...link.matchAll(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/g)].at(-1);
  const found = pin ?? link.match(new RegExp(`(?:[?&](?:q|query|ll|destination)=|/(?:search|place)/)(?:loc:)?\\s*${PAIR}`));
  return found ? `${shorten(found[1])}, ${shorten(found[2])}` : fromDegrees(link);
}

/** What was pasted as `18.713151, 98.935830`, or as it came when no place can be read from it,
 * which the field's own check then refuses. */
export function readMapPoint(pasted: string): string {
  const text = pasted.trim();
  if (/^https?:\/\//i.test(text)) return fromLink(text) ?? text;
  const pair = text.match(new RegExp(`^\\(?\\s*${PAIR}\\s*\\)?[.,;]?$`));
  return pair ? `${shorten(pair[1])}, ${shorten(pair[2])}` : (fromDegrees(text) ?? text);
}
