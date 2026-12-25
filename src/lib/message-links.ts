/**
 * The links guests get in messages, for every property, on our own domain.
 *
 * A short link (maps.app.goo.gl, r.grab.com) in a message sent through Trip.com was reported to
 * stop the email rendering, and Booking.com filters shortened links too. So a guest message never
 * carries one: it carries /<property>/map and /<property>/grab from this list, with the address
 * written out beside each in case the link is stripped.
 *
 * Adding a property is one row here, on the day it starts taking bookings and not before: anyone
 * who guesses the address of a row learns where the house is. `path` is the property's page on
 * this site. A house whose location is not already public takes a path with a few random
 * characters after it (`gardenvilla-7k3q`), so the link cannot be guessed from the page.
 *
 * `map` is a full Google Maps address, never a short one. For a house with its own Google
 * listing that is https://www.google.com/maps?cid=<number>; for one without, it is
 * https://www.google.com/maps/search/?api=1&query=<latitude>,<longitude>.
 *
 * `grab` is Grab's own short link, passed on as it is, because Grab publishes no long form and
 * the short one is what opens the app. Leave it out when there is none.
 */
type MessageLinks = { path: string; map: string; grab?: string };

export const MESSAGE_LINKS: readonly MessageLinks[] = [
  {
    path: "lotushouse",
    map: "https://www.google.com/maps?cid=7017306978236204226",
    grab: "https://r.grab.com/o/2iENJzam",
  },
];

/**
 * Not permanent: a browser remembers a permanent redirect for good, and a guest would keep an
 * old pin after it was corrected here.
 */
export const messageLinkRedirects = MESSAGE_LINKS.flatMap(({ path, map, grab }) => [
  { source: `/${path}/map`, destination: map, permanent: false },
  ...(grab ? [{ source: `/${path}/grab`, destination: grab, permanent: false }] : []),
]);
