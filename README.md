# agentsiam-website

Website for AgentSiam. Next.js 16 (App Router) + TypeScript + Tailwind v4, scaffolded
28/07/2026. Rebuilt against the Claude Design handoff on 14/08/2026.

**Status: live.** `www.agentsiam.com` serves this repo from Vercel, and `agentsiam.com`
redirects to it. Ten routes plus eight neighbourhood pages, all in three languages, the design
system from `design_handoff_agentsiam_portal/`, a contact form delivering over Zoho SMTP, direct
booking with Stripe payment against Beds24, and full metadata with hreflang.

**"Known gaps" below is the live record.** What is unbuilt, unreviewed or deliberately held back
is there and nowhere else in this file.

Verified green on 09/11/2026: `next build`, `tsc --noEmit` and `eslint .` all clean.

## Routes

English lives at the bare path. Thai and Chinese are prefixed. Every route exists in all
three languages.

| Route | State |
|---|---|
| `/` | Real. Guest-led: hero, audience fork, the property, why book direct, review, owner band. |
| `/how-it-works` | Real. The owner conversion page: six services as a menu, routes by owner situation, qualifier, TM30, FAQ. |
| `/properties` | Real. Server-rendered search results, URL-driven filters. |
| `/destinations` + `/destinations/<area>` | Real. Eight neighbourhoods, prerendered per locale. |
| `/lotushouse` | Real. Live Beds24 availability, prices, instant booking and requests. |
| `/lotushouse/local-guide` | Real. The guest guide, filterable. Place prose is English on every locale. |
| `/<house>` | Real. Every other house, one route, `src/app/[locale]/[house]`, whole from the CRM. See "A listed house's page comes whole from the CRM". |
| `/management/<city>` | Real. Owner pages for Phuket and Bangkok, from `src/lib/management-cities.ts`. |
| `/contact` | Real. Asks one question, renting or owning, then opens that side's form: the renter request (`/api/stay-request`) or the owner intake (`/api/contact`). `?for=guest` and `?for=owner` skip the question. Where the header's Contact goes from each page is `src/lib/contact-route.ts`, held by `npm run test:contact-route`. |
| `/journal` + `/host-newsletter` | Real. The two editorial hubs: masthead, lead piece, email sign-up through `/api/subscribe`, a rail into the rest of the site. One article each. |
| `/business-services` | Real. The four non-STR service pillars. Footer-linked only. |
| `/terms-and-conditions` | Real text, **not reviewed by counsel**. |
| `/privacy-policy` | Real text. Describes the fields the contact form actually collects. |

`/about` is gone — the design folds the company story into `/how-it-works`. `next.config.ts`
redirects the old URL permanently, in all three languages.

Routes are declared once in `src/lib/site.ts`. Adding a page there adds it to the sitemap in
every locale, with the hreflang set attached. Flip a route's `placeholder: true` to keep an
unfinished page out of the sitemap and set it to noindex.

## How the three languages work

- `src/proxy.ts` (Next 16's rename of `middleware.ts`) rewrites `/how-it-works` to
  `/en/how-it-works` internally and redirects `/en/...` back to the bare path, so English URLs
  never changed and there is exactly one canonical URL per page per language.
- Everything under `src/app/[locale]` therefore, including the root layout. There is no
  `src/app/layout.tsx`.
- `src/app/[locale]/[...rest]/page.tsx` exists only to 404 properly: without it an unmatched
  URL falls through to Next's own bare `/_not-found` page, with no header, no footer and no
  language.
- Strings live in `src/i18n/dictionaries/{en,th,zh}.ts`. English is the source and the type;
  adding a key there is a compile error until the other two carry it. Lookup falls back to
  English per key, so a missing or blank translation degrades to readable rather than blank.
- **Deliberately untranslated:** both legal pages. They render `<TranslationNote>` on `/th`
  and `/zh`, which names what is still English rather than serving it silently. Property
  descriptions and the `/how-it-works` owner sections are in the dictionaries now, so those
  pages no longer render it; a page whose body is fully translated must not carry the note.
- **Unreviewed translations:** there is no marker convention any more. Every key was reviewed in
  all three languages on 23/08/2026 and the `// NEW` markers were removed on 24/08/2026. Keys
  added since then are unreviewed and nothing in the files distinguishes them, so a review pass
  has to scope itself by date rather than by marker. On 06/12/2026 Codex (OpenAI's model) read,
  at Paul's direction, the Thai of every string no native reader had read, and its corrections
  are in. That is a read but not a native one, and the Chinese of those strings is unread. What
  it was given and what it answered are in `as-work/copy/2026-12-06-thai-review-for-codex/` in the
  consulting repo.

## Metadata and SEO

- `src/lib/site.ts` holds the canonical URL, share copy, and the route list. The domain is
  written down once.
- `NEXT_PUBLIC_SITE_URL` overrides the canonical host, so a Vercel preview advertises its own
  URL rather than production. Falls back to `https://www.agentsiam.com`.
- Every page emits a canonical plus the full hreflang set (`en`, `th`, `zh-Hans`, `x-default`),
  and `sitemap.xml` repeats the same set per URL. The two have to agree; both are generated
  from `languageAlternates()` so they cannot drift.
- `sitemap.xml` also carries image entries for the routes that render a whole photo set,
  which today is `/lotushouse` and its gallery. The mapping is `ROUTE_PHOTO_SET` in
  `src/app/sitemap.ts`; the team portraits are deliberately not advertised.
- `src/app/opengraph-image.tsx` generates the 1200x630 share card at build time from the
  design-system colours and the filed wordmark, rather than a hand-exported PNG that drifts.
- **Structured data** is built in `src/lib/structured-data.ts` and attached with
  `src/components/json-ld.tsx`. `Organization` and `WebSite` come from the root layout on
  every page and carry stable `@id` values; `/lotushouse` adds `VacationRental`, and
  `/lotushouse` and `/destinations/[area]` add a `BreadcrumbList` that mirrors the
  breadcrumb the page actually renders. `/how-it-works` adds `FAQPage` from the same array
  the accordion reads. No rating, no street address, no coordinates, no telephone: the file
  says why for each, and each is a one-line addition on the day the data exists.

## Where the design comes from

`design_handoff_agentsiam_portal/` in this repo — a Claude Design handoff covering a guest
booking portal and an owner conversion path. Read `README.md` there first, then the annotated
wireframe. The `.dc.html` files are design references, not code to copy; they are recreated in
`src/` using this codebase's own patterns.

What was taken from it: the design tokens (now in `src/app/globals.css`), the block sequence
and CTA hierarchy of every page, the owner-page copy, the qualifier's verdict logic, and the
Thai and Chinese dictionaries.

What was deliberately **not** taken:

- **The handoff's 20 invented properties.** `src/lib/property.ts` carries the one real property
  instead. The design's own argument is that nothing on the site is a claim a reader could not
  check; seeding a portfolio with fiction breaks it. The eight *areas* are real places and are
  imported, which is why `/destinations/<area>` can carry honest content long before there is
  anything to list there.
- **`/checkout` and `/booking/confirmed` as separate pages.** The design routes payment to a
  Beds24 iframe on its own page; we take payment with Stripe inside the property page's own
  booking panel, on our own domain, so the guest never leaves and Beds24 is never named. See
  Booking below.
- **Empty legal stubs.** The handoff ships `/terms` and `/privacy` as "not yet written" boxes.
  Ours are written, and keep their existing URLs so published links do not break.
- **Colour blocks standing in for photographs.** Right for a prototype, wrong on a live page a
  guest is deciding on. Brand fills are used only as panels with content on top, which is the
  treatment the handoff sanctions.

The earlier token source, `agentsiam-consulting`'s `as-context/06-design-system/`, is superseded
for colour and type by the handoff. Voice rules and draft copy still live there. Those paths are
on the machine that has both repos checked out side by side and won't resolve for anyone who
only has this repo — copy values in rather than referencing across repos at build time.

## The guest portal

Built to the handoff's Level 0 and Level 1: nav labelled by audience (Guests · Destinations ·
Property Owners), a hero search bar as the homepage's single primary action, a two-panel fork
band, server-rendered results, and per-neighbourhood landing pages.

- `src/lib/areas.ts` — the eight Chiang Mai neighbourhoods and the three cities. Areas are
  real, so an area page is honest with or without inventory. Only Chiang Mai is live; the
  other two cities are selectable and answer with a named "launching soon" page, never an
  unexplained empty result.
- `src/lib/search.ts` — the one place that knows how a query string maps to a set of
  properties. Pure: no fetching, no React. **Availability is deliberately not filtered here** —
  dates ride along in the URL to be prefilled on the property page, but whether a specific
  stay is free is Beds24's answer, given per property in the booking panel.
- `src/app/[locale]/properties` — results, rendered on the server so a filtered list is
  crawlable rather than a client-side illusion. Every search state is a URL.
- `src/app/[locale]/destinations` — index plus `[area]`, prerendered for every area × locale.

Two deviations from the handoff, both deliberate:

- **Result grids use `auto-fill`, not the specified `auto-fit`.** auto-fit is right at the
  design's assumed scale of hundreds of units, but it collapses empty tracks — so with one
  property a single tile stretches across 1440px and reads as a page that failed to load the
  rest. The two behave identically once the grid is full.
- **Default sort groups by area but orders by price within it, not rating.** The handoff says
  rating; there are no ratings, because none exist as verified data. Swap it when they do.

### The results map

Split view at 900px and up: list left, sticky map right. Below that the split cannot hold, so
the list takes the full width and the map becomes a "Show map" toggle.

Leaflet with OpenStreetMap raster tiles — no API key, no account. Pins are div icons carrying
the nightly rate, which is what makes a map worth using over a list, and which sidesteps
Leaflet's default marker images breaking under a bundler.

**The list is not lifted into React state to get the hover linkage.** It stays server-rendered
HTML — that is what makes a filtered search crawlable — and each tile carries a
`data-property-slug`. The map component finds those tiles and attaches the two-way behaviour
to them: hover a tile and its pin inverts, click a pin and the list scrolls to that tile. The
map is an enhancement layered on a page that already works without it.

Two things to know:

- **⚠️ OSM's public tile servers are for low-volume use** and their usage policy is not a
  production SLA. Before real traffic, move to a proper tile provider (MapTiler, Stadia and
  Carto all have free tiers) — it is a one-line URL change in `results-map.tsx`. Attribution
  must stay either way.
- **No clustering yet.** The handoff calls it mandatory, and it is — at hundreds of units,
  where the Old City becomes one unreadable mass. With a handful of pins it would be a second
  dependency doing nothing, so it is deliberately deferred. Add `leaflet.markercluster` when
  the pin count justifies it.

The map does not auto-fit on load: it always opens framed on Chiang Mai, per the handoff, so
the view never jumps between searches. It re-fits only when a search returns more than one
property.

## DNS and transactional email

`agentsiam.com` is registered at Wix, and **Wix does not permit nameserver changes**. It
renews on 23/09/2027. Two services send for it: Zoho carries the mailboxes and the team's
notifications, and Resend the emails the site sends by itself.

`DNS-EMAIL-RUNBOOK.md` has the records for both, and which must never be touched. Read it
before touching DNS or email config.

Note that pointing the domain at Vercel does **not** require moving DNS — Wix handles the
root A record and the `www` CNAME fine.

### Automatic emails

Emails the site sends by itself come from `AgentSiam <hi@agentsiam.com>` through Resend, never
through Zoho. `src/lib/email/` holds them:

| File | Holds |
|---|---|
| `template.ts` | The design system's Email component, byte for byte. Changed there, then copied in with its new hash |
| `render.ts` | Fills it, per reader and language, and writes the plain-text version from the same words |
| `acknowledgement.ts` | The words for a form that arrived, in three languages, written from the Thai |
| `acknowledge.ts` | When the acknowledgement goes, and to whom |
| `send.ts` | The Resend call, and the 30-day record of any send it refused |
| `samples.ts` | One email per head, for the preview and the test |

`/admin/emails` shows each one as it looks on a phone, sends a test to `hi@agentsiam.com` and lists
what Resend refused. It is in the admin's Find box, not in its menu. `npm run test:email` checks
the template, the words and the sending, and sends nothing. The pictures and fonts are in
`public/email/`: an email already sent keeps loading them, so none is ever renamed or removed.

**One email goes to a lead by itself: the acknowledgement.** (A guest who books or asks to book
gets one from the booking routes, below.) `/api/contact` and
`/api/stay-request` send it once the lead is in the CRM and only when the person gave an email
address, the owner form in the language of the page and the renter form in the language they asked
to be answered in. One address gets at most one in 24 hours, and all together at most 50 go in a
day. It writes nothing to the lead and is not our first reply. When the store does not answer, or
Resend refuses, the person sees the same page as always and the team's own notification still
goes. A preview never sends one, because it has no key.

A bounce after Resend has accepted an email is not recorded: that needs a Resend webhook, a later
step of `agentsiam-consulting/as-work/crm/2026-12-23-catch-every-enquiry/build-brief.md`.

## Booking

Beds24 is the system of record for availability, rates and reservations. The site reads it and
writes requests to it; it never keeps a second copy of a calendar to drift out of sync.

The property page offers a guest two things, because they are two different promises:

| Path | What happens |
|---|---|
| **Book now, pay online** | Nights held in Beds24 → Stripe takes the money on our own domain → webhook confirms the booking. Instant. |
| **Request to book** | `POST /api/booking/request` → re-quoted server side → written to Beds24 as a `request` for manual confirmation. No money moves. The guest gets an email in the language of the page saying the request arrived and is not confirmed yet. |

The naming rule is R4 in `CLAUDE.md`. No Beds24 payment gateway is involved either. Payment
runs through our own Stripe account with the Payment Element embedded in the panel, so the guest
never leaves the site and card details never reach this server — they go from the browser
straight to Stripe, which is what keeps the site in the lightest PCI bracket (SAQ-A).

### The ordering is the design

The ordering is R3 in `CLAUDE.md`, and it is the whole reason this section exists.

1. `POST /api/booking/checkout` re-quotes, then writes a hold to Beds24 (`status: new`) with
   `checkAvailability`. If the nights went while the guest was choosing, Beds24 refuses and
   **no card is ever touched**.
2. Only then is a Stripe PaymentIntent created, carrying the Beds24 booking id in its metadata.
3. `POST /api/stripe/webhook` on `payment_intent.succeeded` flips the hold to `confirmed` and
   writes two invoice lines (a `charge` for the stay, a `payment` for the money).

Charging first would mean that every time the house sells on another channel during the ninety
seconds someone spends typing a card number, we have taken money for a room that no longer
exists. A hold costs nothing and can be released; a refund is a bad day for the guest.

**The webhook is the only thing that confirms a booking.** Not the browser — a guest whose phone
dies between paying and the page redirecting must still get their stay. Stripe signs the call
and retries for days, which is the durability a confirmation needs. `STRIPE_WEBHOOK_SECRET` is
therefore load-bearing: without it, payments succeed and nothing is ever confirmed.

**A declined card keeps the hold.** The guest can try another card on the same payment, so the
nights stay theirs until the hold runs out. If a payment ever clears on a hold that was released,
the booking is confirmed only when every night is still free. When they have gone, nothing is
confirmed and Paul gets an email headed "ACTION NEEDED, paid but not booked": refunding is his to
do, in Stripe. `npm run test:paid-hold` holds both.

### Abandoned checkouts

A guest who closes the tab mid-payment generates **no Stripe event at all**, so nothing will ever
arrive to tell us those nights are free. `/api/booking/release-holds` finds them by looking, and
`vercel.json` runs it every ten minutes. Without it, every closed tab would block its nights on
all six channels indefinitely.

It is deliberately paranoid: it cancels only bookings that Beds24 says are ours and awaiting
payment (`custom1` starts `stripe:`) **and** that Stripe confirms did not succeed. Trusting
elapsed time alone would eventually cancel a stay somebody paid for.

It closes the Stripe payment first and gives the nights back second, so a page left open cannot
take money for nights that are on sale again.

### Shape of it

- `src/lib/beds24.ts` — the API v2 client. Server-side only: it reads `BEDS24_REFRESH_TOKEN`,
  which has write scope on the whole account. Mints and caches a 24-hour access token from the
  refresh token. The property and room IDs are not secrets and live in `src/lib/property.ts`.
- `src/app/api/booking/availability` — per-night availability and rates.
- `src/app/api/booking/webhook` — Beds24 calls it when the allotment moves; it drops the
  cache and does nothing else.
- `src/app/api/booking/quote` — the total for one specific stay. This is the **only** number
  the UI is allowed to show as a total; adding nightly rates up in the browser would ignore
  length-of-stay pricing and quote a figure Beds24 would not honour.
- `src/app/api/booking/checkout` — holds the nights, then opens a Stripe payment.
- `src/app/api/stripe/webhook` — confirms, keeps or releases, depending on what the money did.
- `src/app/api/booking/release-holds` — sweeps abandoned checkouts. Cron, every 10 min.
- `src/lib/stripe.ts` — Stripe client and the minor-units conversion. THB is a two-decimal
  currency in Stripe, so ฿7,000 is 700000 satang; getting that factor wrong is a hundredfold
  error in someone's money, so the zero-decimal set is written out rather than assumed.
- `src/components/payment-form.tsx` — the Payment Element, themed from our own tokens.
- `src/app/api/booking/request` — re-quotes, writes to Beds24, then emails us and the guest. In that order:
  a booking without a notification is recoverable from the Beds24 calendar, a notification
  without a booking sends someone chasing a reservation that does not exist.
- `src/components/booking-panel.tsx` — the calendar, the quote and the request form. A page reloaded
  while a payment is open asks Stripe how it stands, then offers that payment again.

The write passes Beds24's `checkAvailability` action, so Beds24 refuses to save a request for
nights that went while the form was open, rather than accepting a booking that collides with
one Airbnb made an hour ago.

### Real-time allotment across six channels

Lotus House is sold on six channels. There is no cross-channel race for this site to lose:
**Beds24 is the channel manager, so every channel books through it and it already holds the
one true allotment.** The only thing that can be stale is our own cached copy of it, and that
is handled in three layers:

1. **Webhook.** Beds24 fires `webhooks.url` whenever a change affects availability — status,
   arrival, departure, room or quantity, but not a surname correction. `/api/booking/webhook`
   drops the `beds24-allotment` cache tag, so a booking taken on Airbnb is off this calendar
   about a second later. Set the URL and a matching `x-webhook-secret` custom header in the
   Beds24 property settings; **it currently has none set**, and it needs a public URL, so it
   can only be wired after deploy.
2. **A 30-second TTL** as the backstop for a missed or unconfigured webhook. Short on purpose,
   but not zero: Beds24 allows about 100 API credits per rolling five minutes (one credit per
   calendar read, reported in `X-Request-Cost` / `X-Five-Min-Limit-Remaining`), so reading
   through on every page view would be self-limiting under any traffic spike. Thirty seconds
   caps this site at ten reads per window however many people are looking. The API itself is
   included in the Beds24 subscription — calls consume rate budget, not money.
3. **`checkAvailability` on every write**, which is the layer that actually guarantees
   correctness. Beds24 itself refuses to save a booking for nights that are gone. A stale
   calendar can waste a click; it cannot double-book the house.

Availability and price share one cache tag deliberately: a price and an availability that
disagreed would be worse than either being briefly stale.

### Two things to know before changing this

- **`REQUEST_STATUS` in `src/lib/beds24.ts`** decides whether a request holds the dates.
  `request` puts it on the calendar and takes the nights off the other channels while you
  decide — which protects against double-booking, but means an unanswered request quietly
  blocks sellable nights. `inquiry` touches nothing and protects nothing. It is one constant,
  deliberately not an env var: it changes what a guest is promised, so it belongs in a diff
  someone reviewed. **The blocking behaviour has not been verified against this account** —
  confirming it means creating a real booking and watching the calendar.
- **`HOLD_STATUS`** is `new`, chosen because it counts against availability while reading as
  visibly not-yet-a-reservation on the Beds24 calendar. As with `REQUEST_STATUS`, the blocking
  behaviour has not been verified against this account.

## Light mode only

The handoff defines no dark palette: the design is built on white ground with solid ink, blue
and gold panels, and every wash and "on-ink" pairing would have to be re-designed for dark.
The previous `prefers-color-scheme: dark` block in `globals.css` was removed rather than left
to guess at values. Bringing dark mode back means designing a dark set of the same tokens
first, not re-adding the media query.

## Photography

**A pool house's photos are not in this repository (Paul, 27/12/2026: one folder per house).** They
are in the document store, `01-crm/property-pool-photos/<P-id>/`, and `page.json` in that folder says
which ones the page shows, in what order and with what description; the CRM README owns that rule.
`scripts/fetch-house-photos.mjs` brings the listed ones into `src/house-photos/` (gitignored) before
every `dev` and `build`, taking the place, the camera and every other note out of each file, because
an imported file is served as it is and a drone photo holds the house's exact position. It keeps
what it fetched in `.next/cache`. The admin and `/api/cron/listing-facts` compare
`src/lib/admin/house-photos.generated.ts`, what is live, with the CRM, and a difference asks for a
build as a changed fact does. If the CRM cannot be read a production build fails and the live site
stays as it is; elsewhere the houses are built without photos, with a warning. `src/lib/admin/page-photos.ts`
holds the rules and `npm run test:page-photos` checks them. A new house gets its `page.json`
when its page words are first saved in the admin.

What follows is Lotus House, which has no pool row, and the sets that are not a house.
Drop files in `src/photos/<property-slug>/` and the gallery, lightbox and homepage card
appear on their own. Until then those slots render brand-colour panels with content on top,
which is the design's own treatment for a fill — not a stand-in for a missing photo.
`src/photos/README.md` is the brief to hand a photographer.

The pipeline, so nobody has to think about image formats:

- **One file in, every size out.** `scripts/build-photo-manifest.mjs` runs before `dev` and
  `build`, scans the folders, and writes `src/lib/photos.generated.ts` as static imports —
  which is what gives Next each file's dimensions and a blur-up placeholder for free. Then
  `next/image` generates the sizes and serves WebP or AVIF by content negotiation. Verified:
  the same URL returns `image/webp` to Chrome and `image/jpeg` to a client that sends
  `Accept: image/jpeg`. There is no export step and no separate upload.
- **Alt text lives inside the photo.** The script reads IPTC Caption-Abstract, XMP
  `dc:description` and EXIF `ImageDescription` — the three places a "Description" field
  writes to — so a caption typed in Photos.app becomes the alt text and the lightbox caption.
  No parallel list to keep in sync with filenames. The build warns by name about any photo
  with no description.
- **Order is filename A→Z, overridden by star rating** (higher first), so promoting a photo
  to the hero slot is a keystroke in Photos rather than a rename.
- **Originals never ship.** They sit under `src/`, not `public/`, so only the re-encoded
  derivatives are reachable, and the re-encode drops the metadata block along with the
  camera's GPS.

`npm run photos` regenerates on demand. Hand-editing a generated file is R5 in `CLAUDE.md`.

## The CRM admin

A private area at `/admin` where Paul and Nils work the CRM: guest leads and their
shortlists, the owner pipeline, the property pool and the client registry. Nothing in it is
public, indexed or in the sitemap.

It was the renter shortlist admin until 12/11/2026 and the document store still calls it that,
which is worth knowing when reading `as-salesmarketing/01-crm/README.md`.

### Keeping the CRM small

Everyone may add records: a lead, a house, an answer, a note. A page, tab, section or field is added
only when a colleague has said yes to that one addition, and the commit answers three questions: who
uses it and when, what they decide with it, and what comes out in exchange.

1. **Use what exists first.** The Lead CRM has five tabs, the ones people open most first: Today,
   Property pool, Guest leads, Which house for whom, Owners and partners. A new page is reached from the one it belongs to, and from Find.
2. **One in, one out.** Whoever adds something names what it replaces.
3. **A page opens on what has to be done now.** What comes later is one folded line, and what is
   empty is not shown.
4. **Each fact is on a page once**, and each row has one button at most.
5. **A field needs a reader.** If no person or agent acts on it, it goes in the notes.
6. **Look at real use before moving or renaming anything**: the page visits (Vercel, Observability,
   Functions, search `/admin`; the menu loads every tab in advance, so compare tabs with each other)
   and what each colleague saves, in the document store's git history. A page people use keeps its
   name and its tab.

`scripts/check-admin-size.mjs` counts the tabs, pages and fields before every build and stops one
that has grown. Its limits are raised only in the commit that carries the yes.

| Screen | Is | Where it lives in `agentsiam-consulting` |
|---|---|---|
| Today, Lead CRM | Every next step that is due, across guest leads, owner leads and partners, and the drafts and registrations that wait for a colleague | Reads `01-crm/renter-leads.csv`, `01-crm/leads.csv`, `01-crm/partners.csv`; writes only a moved date |
| Guest leads | The enquiry, its shortlist, each candidate's decision | `01-crm/renter-leads.csv`, `01-crm/shortlists/G-####.json`, `01-crm/inquiries/G-####.json` |
| Owner leads | The acquisition pipeline, with dated history, as a list or as a board with a column per stage | `01-crm/leads.csv` |
| Property pool | Properties AgentSiam does not manage, found while sourcing. The list draws each house's next 90 days as a bar | `01-crm/property-pool.csv` |
| Availability, on a pool house's page | When the owner said the house is booked or free, kept on the house for every renter after; marked on the guest lead's pool picker and on each house offered | `01-crm/property-availability.csv` |
| Owner clients | Signed agreements, one markdown record each. The owner as a person is their owner lead | `01-crm/clients/C-####-slug.md` |
| Partners | Agents and agencies in the Partner Referral Programme, and each property they registered, with its pre-check | `01-crm/partners.csv`, `01-crm/partner-registrations.csv` |
| Blocked operators | Who AgentSiam will not source through | `01-crm/blocked-operators.json` |
| Guest reviews | Review links for direct bookings, and the reviews guests send back to be published or declined | `as-operations/guest-reviews/guest-reviews.json` |

**A registration is checked before it is written.** The save route refuses one whose partner
is not in `partners.csv`; one moved to `accepted` or `signed` before the partner's agreement is
signed or while the partner is not `active`; one set to `signed` without the client it became,
or with a signing date more than ninety days after it was registered, because by then it has
lapsed and the property earns no commission; and a second registration holding a property
another holds: one partner per property. An agreement dated after today, or on no real day, does
not count as signed, and moving an accepted registration to another partner is checked against
that partner's agreement. A property, owner lead or client the registration names has to exist,
and a signed one needs real registered and signed days, signed no earlier than registered and
no later than today. Its status is read trimmed and in any case, and a blank one as pending. Moving a registration to `lapsed` stays a person's
act, done on its page.
Whether a registered property was already ours is a person's call, so the registration's page
shows what in the pool, the owner leads and the other registrations shares distinctive words with
its owner or address, and decides nothing. Thai names and addresses are read as whole words, with
titles and common words left out, and an address identical to one already registered is always
shown. The agent API does not reach either file.

**A lead's stage is checked against its own row before it is written.** A lead set to `lost`
needs its lost reason and one set to `nurture` needs the date to pick it up again, on the admin
form and through the agent API alike. A date is a real day written `YYYY-MM-DD`, in a year from
2000 to 2100, or the save is refused, because the work queue sorts on it: 2026-02-31 and a
Buddhist-era 2569 are refused. An owner the agent API adds under a new name is still refused when
an email address, phone number or LINE ID in the new row is already on another owner's row.

**Every save is held to what the files can use.** A value that is not text or a number is refused
rather than written as `[object Object]`. A line takes up to 2,000 characters and a block up to
10,000. Nightly price and Monthly price take digits only, and a number written with thousands separators is saved without them. A new record needs
every required field, and a new owner or guest lead starts at `new`. The checks are
`cleanChanges` in `src/lib/admin/records.ts`, which the admin and the agent API share.

**A save is checked against what the page opened with.** `POST /api/admin/rows` takes an
optional `expect`: for each field being changed, the value the page opened with, as text, and
for a client's prose, `body`. If any of them has changed in the file since, nothing is saved: the
answer is 409, `changed` lists the columns, and the form keeps the edits on screen and says to
copy what is worth keeping before reloading. Without `expect` a save works as it always did. A
save that would change nothing answers 400 "Nothing was changed, so nothing was saved.", which
the screens read as nothing to save rather than as a failure; the agent API says "Nothing would
change, so nothing was saved." A request body over 256 KB answers 413, and one that is not a
single JSON object answers 400.

**Both lead lists are a work queue.** Each puts the open leads still at `new` first, whatever
their date, because nobody has answered them; then overdue, due today, then by date, with closed
leads last, and each lead carries what it is still missing: first what it needs
before it can be worked, then for an owner what it needs before a proposal, and for a renter
what it needs before a house is sourced. The same shows at the head of the lead's page. The
minimum is the CRM README's "Minimum data", and `src/lib/admin/readiness.ts` computes it on every
read, the way a shortlist candidate's ready to send is computed. Nothing is written.

**How to reach someone is one answer everywhere.** `src/lib/admin/reach.ts` works it out for a guest,
an owner, a partner, a contact and a house's person: the main channel, what to use on it, then the
other ways. Every page and list shows it through `reach-them.tsx`, and the agent API answers the same
words as `reach`.

**The data is files in the document store, not a database.** Paul's decision of 11/11/2026.
Every save from the admin is a commit to that repository, so git history is the audit trail,
Claude can still read a record, and a person can still edit one by hand.

**What goes where.** A CRM record, anything a person or an agent reads back as the history of a
lead, an owner, a house or a client, is a file in the document store. Upstash Redis holds what
is high-volume, short-lived or shared between server instances and is not a record: the WhatsApp
and LINE conversations, the agent's drafts, sign-in limits and signed-out sessions, and the
cleaning app's schedules and state. Vercel Blob holds uploaded photos. A new kind of data takes
the first of the three it fits; moving the CRM itself into a database is for when files no
longer keep up, such as many people editing at once or reports across records the CSVs cannot
answer.

**Which is why the writing rule is narrow: a cell nobody edited comes back out byte for
byte.** These files are worked by hand and by Claude as well, so the admin writes only the
cells it was asked to change, pads a short row before writing so a value cannot land in the
wrong column, refuses a column the header does not name, refuses an id that is not in the
file rather than quietly appending it, and writes nothing at all when the bytes would not
change. A client's frontmatter is edited line by line for the same reason: parsing it to an
object and serialising it back would reformat a file nobody asked to reformat. Two scripts
hold that to the real files, and both read only:

```bash
npm run check:csv
node scripts/check-frontmatter.mjs
```

`check-frontmatter.mjs` also writes values through the frontmatter editor and reads them back,
line breaks, hashes, backslashes, words YAML reads as something else, a byte order mark and
Windows line endings among them; given a path, it reads that copy of `agentsiam-consulting`
instead. A client file keeps its byte order mark and line endings when saved. One whose
frontmatter block cannot be found is named above the client list rather than left out, and its
ID is never given to a new client.

**Contacts are in the admin; opportunities, deals and activity logs are in the store code
only.** The CRM migration designed in agentsiam-consulting's
`as-work/crm/2026-12-06-crm-target-architecture/` adds `contacts.csv`, `opportunities.csv`,
`deals/` and `activity/`. Their specs are in `records.ts` and their read and write functions in
`store.ts`, with the rules they are held to: a handle an active contact holds refuses another
contact, opportunity stages move only as `OPPORTUNITY_MOVES` allows, a deal needs what its kind
needs, and an activity log is append only. Opportunities and deals are not in `RECORDS`, so
neither the admin rows route nor the agent API serves them, and the agent API leaves out
`opportunity_id`, `converted_on` and `partner_id` until a later phase fills them.

A contact (`/admin/contacts`) holds a person's email, phone, LINE ID, LINE account and the old
Contact cell as `contact_notes`. An owner lead with a `contact_id` shows its contact's details
read only, with a link to edit them on the contact; an admin save of those columns to the lead
is refused, naming the contact. The agent API takes `kind=contact`, and a PATCH of those
columns to a linked owner lead is written to its contact instead (`contact_info` to
`contact_notes`), shown under `contact` in the answer. `contact_channel` stays on the lead. A
new contact, or a new owner lead, that shares a handle with an active contact is refused with
409 and the matching IDs; the admin then offers "They are different people: save anyway", and
the agent API takes `notADuplicate: true`. The owner form finds a returning owner through the
contacts first, fills a missing email or LINE ID on the contact rather than the lead, and still
routes a repeat enquiry to the latest lead, open or not. Readiness counts a linked lead as
reachable from its contact. Two tests hold this, the second over the GitHub backend with a fake
contents API:

```bash
npm run test:crm-records
npm run test:crm-store
```

**A person's name and nickname are edited in the page's heading**, on a guest lead, owner lead,
partner and contact ("Edit name", or "Add name" while the row says the name is not yet known). They
are two columns, `name` and `nickname`, shown together as `Kritsada (Mike)` by `shownName`. A save
there, in the form or through the agent API is carried to the same person's Contact, owner leads and
partner row, only where those held the same name (`recordsOfSameName` in the store).

**A pool property holds no contact details of its own.** They live on the person linked to it,
and `personOfProperty` in `src/lib/admin/property-person.ts` reads them, in this order: the
owner lead's Contact, the owner lead's own cells, the row's `owner_contact_id`, the partner's
Contact, the partner's own cells, or nobody. The property page, the guest lead page, the
candidate form and the agent API (`person` on one property read by id) all show that answer,
with a link to edit it on the person; the property form has no contact field and no contact
date. The guest lead page writes its owner messages for the owner lead's or partner's main channel, or the
person's channels when it has none. A shortlist save writes no contact back to the pool row,
and Add from pool copies none onto the candidate. Accepting the terms writes today's date to
`last_contact_date` on the owner lead or partner. The blocked check reads every handle of
everyone linked to a house (`linkedHandles`), as well as the row's old contact cells while any
of them still hold something. The agent API refuses a write of a removed column by name and says
where the detail belongs. A partner's page and its agent API answer show the renter
introductions through its houses, as an owner lead's do. Where the shortlist entry has no yes or
no, the step reads the owner's own answer for the renter's exact dates from
`property-availability.csv`, so an owner who has answered is not asked again; a listing's calendar
never answers for them. The resolver, the two blocked cases and
a partner's introductions are in `npm run test:crm-store` and `npm run test:crm-s7-steps`.

`scripts/crm-migrate.mjs` reads a local checkout through `CRM_LOCAL_PATH` and proposes the
contacts, pool links and activity entries, listing what it could not decide; its report carries
IDs and counts only, and `--plan <path>` saves the full proposal, handles included, outside
every repository. `--write --approved <phase-2-report.md>` writes the contacts, each owner
lead's `contact_id` and each pool row's `owner_contact_id` into that checkout, one commit per
file, and pushes nothing. It refuses unless the fresh proposal matches the approved report's
lead, pool and review tables, `contacts.csv` is empty and no link is set yet.

**Editing a CSV by hand.** A quotation mark opens a quoted cell only as the first character of a
cell; anywhere else it is text. A cell that starts with a quote and never closes it on its line
makes a save to the rows it covers refuse, naming the line. Two rows that carry one ID are named
on that lead's page, which shows the first of them, and a save to the ID is refused, naming both
lines. IDs can pass four digits: G-10000 follows G-9999. An enquiry file that does not hold one
JSON object is named on its lead's page, and the lead is shown from its row. A store file over
one megabyte is read through GitHub's blobs API, which the contents API stops short of.

**A candidate and a pool property are the same building.** Saving a candidate finds its pool
row by `property_id`, or by its name with punctuation, spaces and case ignored, in any script,
so a Thai name finds its own row; a name with no letters in it matches nothing. It adds a row
only when neither matches, so sending a second renter to the same house does not make a second
row. A save adds to what the row knows and never takes from it: a blank or `unknown` never
replaces a value, so a candidate with a blank area cannot wipe an area somebody filled in from
a later phone call; a channel is added to the row's list rather than written over it; and a
value too long for a candidate is refused, never cut short. The per-stay facts, the price for
these dates, whether it is free for them, the status on this shortlist, stay on the candidate
where they belong. `offered_to` is added to and never emptied. One pool house is one candidate
on a shortlist: the form refuses a second, as Add from pool does. Add from pool writes the
shortlist first and then notes the offer on the pool row; if that second write fails, pressing
Add again finishes it without adding the house twice. `scripts/link-shortlists-to-pool.mjs`
did this once to the candidates written before the link existed; it reports by default and
writes only with `--write`, and it predates the rule that a save never takes from the pool row,
so it is not to be run again as it stands.

**What "ready to send" means, and it is a judgement rather than a fact.** A candidate counts
as ready when its availability reads `yes` rather than merely answered, because a property an
owner has said is not free cannot be sent, while a licence of `unknown` still counts as filled
in, because whether that is good enough to send is for whoever presses send. Both readings are
mine rather than the brief's, and both are on screen rather than buried in a gate.

**Four environment variables, all server-side**, documented in `.env.example`:
`ADMIN_COOKIE_SECRET`, `ADMIN_PEOPLE`, and then either
`CRM_GITHUB_TOKEN` for production or `CRM_LOCAL_PATH` for local development. The sign-in limit
and sign-out also use the site's Upstash store, the same two variables as the conversations: see
"Setting it up on Vercel". Unset, the admin
fails closed: the sign-in page says it is not configured and nothing else answers. The token is
a fine-grained GitHub token with Contents read and write on `agentsiam-consulting` and nothing
else.

**What keeps it shut.** Three things, and only the first two actually stop anybody.
`src/proxy.ts` reads the session cookie and turns a signed-out visitor away before any page
renders. Every admin page and every `/api/admin` route then checks the session again for
itself, because a proxy check that reads a cookie cannot be the only thing between a URL and
the document store. On top of that the pages are `noindex, nofollow, nocache` and `robots.ts`
disallows `/admin` and `/api/admin`, which keeps a well-behaved crawler away and nothing else:
that line also publishes the fact that the path exists.

**Nothing outside the admin acts through it.** The admin, its sign-in page and `/api/admin` are
never shown inside another page, and `src/proxy.ts` refuses with 403 a change sent to
`/api/admin` from any page but the admin's own, a subdomain of agentsiam.com included. curl and
scripts send no browser headers, so they still reach the route's own sign-in check. The sign-in
link follows only a path inside `/admin`.

**The blocked-operator check.** AgentSiam goes to owners directly and never sources through
another management company's channels. Saving a candidate matches its links, its contact and
its name against the list, and, for a pool house, the pool row's own source, map link, handles
and name too, so a house typed in by name alone is still checked. A phone number matches on its
last eight digits wherever they appear; names and handles match in any script, Thai included;
an outlet needs at least four letters, or eight digits for a phone. A match refuses the save and
names the operator and the outlet. Add from pool goes through the same check, and a pool house
it refuses is not offered in a lead's list to add from; while the list cannot be read, no pool
house can be added. An outlet
can be added from `/admin/blocked`; removing one is a decision about who AgentSiam deals with
and is made in the document store with a commit message saying why. One case no check can
catch is on the list and said out loud on screen: a blocked operator co-hosting on an owner's
own Airbnb account produces a listing that reads as the owner's.

**Ready to send** is computed, never typed: available `yes`, a total price above 0, a licence
status, and at least one photo link, each a web address a guest can open. A status that asserts the candidate can go to a guest, `ready to
send`, `sent to guest` or `booked`, is refused while any of the four is missing.

### Working the pipeline day to day

Added 06/12/2026, after a look at what HubSpot and Salesforce give a salesperson that this
admin did not. Every one of these is a reading of the files above or a save through the same
route and the same rules as the forms; none of them keeps anything of its own.

**Today, at `/admin/today`, is where a day starts.** Every next step across guest leads, owner
leads and partners in one list. First the new leads nobody has answered: every open lead at
`new`, whatever its date, oldest arrival first, each saying when it arrived, until its stage
moves on. Then what was missed in the last seven days, most recent first; then the stale, over
seven days overdue, to re-date or close; then due today; then the open leads with no next action
or no date for it, which the CRM README calls dropped; then the next seven days. A long next
action shows its first line, with the rest a tap away. The order is `src/lib/admin/work-order.ts`
and Paul set it on 07/12/2026, so that a new lead is never buried under delayed items. A row's
date moves to tomorrow, in three days or in a week without opening the record,
one commit per click. A reply typed in the LINE Official Account app is not recorded by the site,
and the page says so.

**Guest Service has its own Today, at `/admin/guests`** (Paul, 29/12/2026: the CRM is for before a booking).
The confirmed booking is the line, and nothing after it stands on the CRM's Today. It lists what waits for a
colleague in four groups, before arrival, in the house, after check-out, and what belongs to no single stay:
what Guest Service Agent asks, cars to book within three days, cleans turned down or not answered two days
ahead, open issues and guest reviews. Each row is read from the place that holds it and goes when it is dealt
with there. A source that cannot be read is said in words, never shown as nothing to do. The rules are
`src/lib/admin/waiting-list.ts`, tested by `npm run test:waiting-list`. The agent's part comes in through
`PUT /api/guest-waiting`, behind `WA_BRIDGE_SECRET`: its whole list each time, no guest name, kept a week
(`src/lib/guest-waiting.ts`). The page says so when the last list is over four hours old.

**Readable on a phone, Paul's choice of 07/12/2026.** Small print in the admin is 0.82rem, the
design system's small size, and no text is under 12 pixels; table header labels keep the design
system's uppercase field label. Every date the admin shows is DD/MM/YYYY (`proseDates` in
`src/lib/admin/dates.ts`), the files keep ISO, and date inputs stay the browser's own. On a
phone every drop-down, field and button is at least 44 pixels tall, a row's date moves from one "Move date" button at every width, and a list's filters open from a
"Filters" button. Every colour already met the 4.5 to 1 contrast level for small text, so none
changed. Today and both lead lists show who owns each lead or partner, "Unassigned" in red, with a Mine
or Everyone switch on the name signed in; an owner lead's or partner's owner is `assigned_to`, set in its
Next step. The owner lead list is a work list like Today, with the old table one link away.
The order opens from one line, a view with nothing in it is left out, and in a table a column nobody
has filled in is not drawn. Its seven filters sit behind a "Filters" button on every screen, as any list with more than four
does, and a row that is short of more than two things says how many. The pool list shows a house's
short name with its latest note, matching area, size and the owner's own price, by the month or the
night; an advert's figure is marked "Advert", and a house with neither says "ask the owner". It
filters by area and beds, and leaves the licence, the full name and address to the house page,
which shows six photos with the rest one tap away.

**"Work through" opens what is due one record after another.** Save, and the next one opens;
Skip or Stop from the strip above the record. The queue travels in the address, the IDs still to
come, so nothing is stored, a reload keeps it, and moving a date mid-queue cannot reorder it. A
guest lead's old edit address forwards to its page (Paul, 07/12/2026).

**A guest lead, an owner lead and a pool house share one layout** (Paul, 26/12/2026: the pages were
too cluttered to work from). Under the name, one row of the facts that decide the next call, then one
line saying what is overdue or missing. The wide column is the work in the order it is done, the
narrow one the facts beside it, and what is needed now and then, where the lead came from, Changes,
erasing and closing, is one line each at the foot. Only Next step is boxes from the start. Every
other section is read as text, with what is not filled in named on one line, and Edit turns it into
boxes. The save bar comes up once something has changed, and one save still writes every section. A
new record is the whole form. The columns come from `layout` on `RowForm`, and a section marked `main`
in `records.ts` goes in the wide one. The boxes name their form by id and do not sit inside it, so
a panel with a form of its own can stand between two sections.

| Page | Row under the name | Wide column | Narrow column |
|---|---|---|---|
| Guest lead | Stay, guests, budget, how to reach them | Next step, Houses, History | What they need, Contact, Source |
| Owner lead | How to reach them, last contact, grade, ICP | Renter introductions, Next step, History | Their details, their houses, the rest of the row |
| Pool house | Price, availability, offered to, its page | Availability, price and terms, the home, location, notes, photos | Status, PDF, the owner, links |

A lead's Next step holds the "Add to history" box, so what happened and what happens next are one
save. History is on the page once, newest first, though the file keeps it newest last. A guest
lead's page lists the houses offered to the renter, its shortlist: a pool house is added from a
list, a house found elsewhere through the form, and either way its pool row records the lead in
`offered_to`. Each says what its owner is asked next, from the same `s7Steps` as the owner lead's
page, and the houses that are out are one folded line at the end. The three owner messages, ask if it is free, the terms and
the renter's details, are folded under it with the one due now open. "Where this lead came from"
reads the enquiry in `inquiries/`: the form page, the house asked about, how they found us, the channels
they offered, the language to reply in and the consent to pass it to an owner. Above the houses, "Houses that fit" lists
the pool houses that pass the limits for this guest, best first: what to do next in one line, owner confirmed
free, ask now, asked with no answer yet and, folded, next in line, has a problem, fits if the guest can move, and every house left out and why. A house offered that is
outside the limits says so. The rule is the CRM README's in agentsiam-consulting, "Choosing houses for a guest
lead", and `src/lib/admin/house-match.ts` is that rule as code: change the README first. `npm run
test:crm-house-match` holds it. `/admin/matching`, "Which house for whom", adds the same lists up over every open guest
lead (`src/lib/admin/house-board.ts`): what can be proposed and was not offered yet, which owners to ask and for which guests, and what fits a few
days later. A queue holds
at most 500. A record needing nothing goes on with Next. One that has gone since the queue
started shows the admin's not-found page, with the queue strip to go on or stop.

**Today also says who wrote.** Two lists come before the leads, worked out on every read from the
conversations the LINE and WhatsApp webhooks already store (`src/lib/admin/enquiries.ts`, the rules
in `src/lib/admin/enquiry-match.ts`, tested by `npm run test:crm-enquiries`):

- **Enquiries to sort**, at `/admin/enquiries`: who wrote and is in no guest lead, owner lead,
  partner or cleaner's link. A person opens an add form with the name and channel filled in, joins
  the conversation to a record, or sets it aside as a guest, supplier or other. Nothing becomes a
  lead by itself. A supplier stays set aside; a guest or other comes back if they write more than
  30 days later. A decision can be undone for 30 days. It starts at messages from 23/11/2026.
- **Waiting for a reply**: a known lead or partner whose message is the newest. "Answered" adds a
  dated line to their history and clears it until they write again. A lead closed as lost shows
  only when they write after their last recorded day.

A renter's WhatsApp number is never written to the CRM files: the join is kept in Upstash, under
`enquiry:decided`, and addresses carry a digest of the conversation's key, never the number. **Not
read:** email, Facebook Messenger, the AgentSiam Admin, Nils and Paul LINE accounts, and replies
typed in the LINE Official Account app or on a phone. When the store or a lead file cannot be read,
Today says so in place of the lists.

An owner we found ourselves (`origin` outbound) is not "New, not yet answered": they never wrote.

**Today shows today's work.** What has to be sorted, answered or sent comes first, each only while there
is some, then the new leads, the S3 owners whose pitch is due, the overdue and what is due today. What is
overdue for more than a week, what has no next step, the pitches planned for a later day and the week
ahead are one line each until opened. An S7 owner lead without a date is not listed: it waits for a guest.

**The tabs carry counts.** The CRM's Today shows the enquiries to sort, the new leads, what is overdue or
due today and the drafts to send, red while anything is to sort, new or overdue; Guest Service's shows what its agent asks, red while any of it is urgent; Owners and partners shows the partner registrations to pre-check, and Guest reviews what waits for a decision. Read after the
page loads from `/api/admin/counts`, so a slow store never holds a page up, and read again at
once after a change saved in place: a quick reschedule, a board move, or a draft or review
decided. While a lead file cannot be read, Today shows no number rather than one that leaves
that file out. The tabs have a row
of their own at every width. Partners, Contacts and, once an owner has signed, Owner clients are at the
top of the owners list; Blocked operators is a link on the pool list; Enquiries and Drafts to send
open from Today.

**A lead's stage is a path above its next step.** New to won in order, then the ways off it:
lost, nurture and, for a renter, booked. Picking one shows what the stage means and its exit
criteria, read from the stage table in the CRM README at request time rather than copied here,
so the two cannot drift. Picking lost or nurture says at once what the save will need.

**Find anything with Cmd+K, Ctrl+K or `/`**, or the Find button in the header. A name, part of
one, or an ID finds guest leads, owner leads, pool houses, clients, partners and
registrations, Thai names included, and the admin's own pages and "add" forms. The index is
IDs, names and one line each from `/api/admin/search`; no contact detail goes to the browser.
An ID typed without its hyphen, `L0003`, finds `L-0003`. While Find is open, Tab stays in its
box and Escape closes it. The shortcuts go by key position, so a Thai layout works.

**Both lead lists have views**: All, Open, Due now, No next step, Nurture and Closed, each with
its count, each a link, kept while filtering. A list opens on Open, so closed leads wait behind
their own tab. On the owner list the counts follow the filters in force.

**Both lead lists can be reordered**: To do first, Newest and Oldest on both, Arriving soonest on
guest leads and Longest without contact on owner leads. To do first is the default. Newest and
oldest go by `received_date`, then by ID. A guest's arrival is the first real day written in
`dates_requested`, and an open lead arriving within two weeks says so in red. An owner nobody has
contacted counts from the day the lead came in. The orders are in `src/lib/admin/lead-order.ts`.

**The guest lead board is the Guest leads page as columns**, opened with "See as a board" and at
`/admin?as=board`. Everyone or Mine, the views and the order work as on the list. Each card says who
holds the lead, the dates, how soon the guest arrives, the houses, and the next step, and moves to
another stage as on the owner board. `src/components/admin/stage-board.tsx` draws both boards.

**The owner board, at `/admin/owners/board`.** It opens on the leads whose Service target is S3; S7 and
all are one click away, and it says when an open lead has no goal. A column per stage in the CRM README's order,
each with its overdue count and the stage's meaning, and each card with its grade, ICP, due
date, next action and days since the last contact. A card moves to another stage from the
board: pick the stage, then Move, never on the change of the list alone, and lost asks why
while nurture asks when, as the stage rule does. A move is checked against what the card
showed: a stale move is refused and the board redrawn. Each move is announced, and focus follows
the card.

**A new owner lead is checked for duplicates while it is typed.** The same LINE account, LINE
ID, phone number in any format, email address in any case, or name, Thai names included, shows
the lead it may be a copy of. Only whole handles are compared, so a word in a contact cell is
never taken for a LINE ID, and honorifics such as Khun are not names. The check runs on the server through `/api/admin/duplicates`, so
no other owner's contact details reach the browser, and it is a hint: two owners can share a
first name. The matching is `src/lib/admin/contact-keys.ts`, the same rules the enquiry route
uses to find a returning owner.

**A won or lost owner lead asks for what comes next.** A won lead says which client record it became, or offers to create it with
the owner lead and name filled in, because the README's exit criteria for won is that record.

**Every lead and partner page lists its changes.** Since 06/12/2026 a save's commit says what it
changed: `Owner lead L-0003 edited in the admin by <name>: stage engaged to qualified;
next action`. A stage, a status, a grade or a date is said from the old value to the new; free text
is named and not repeated, because it is already in the file. The page lists the commits to the
record's file that name it, from GitHub in production and from `git log` locally: up to the
file's latest thousand commits on GitHub, including those from before `renter-leads.csv` was
renamed from `guest-leads.csv`. The page says when older ones were not searched. A line written
by hand is shown whole.

**The forms**: Cmd+S or Ctrl+S saves. Leaving a record with changes not saved asks first, whether by
a link in the admin, Back or Forward, signing out, or closing the tab. The candidate form does the
same. **A save stays on the page**, at the same place, and the page is drawn again around the form
(Paul, 27/12/2026). Three saves go somewhere: a new record opens its own page, or for a new
candidate the lead's; "Save and next" opens the next record; and an owner lead saved as lost lands
on its houses question while a house is still open. Quick dates sit under every next action date. A
save says "Saved L-0003." for five seconds. A save is checked against the values the form was opened
with, so a save over a colleague's change is refused with the edits kept, and a save that would
change nothing says so. Back after a save shows the record as it now is. A record that is not there
shows the admin's own not-found page.

**Closing a pool house, and erasing a person** (Paul, 26/12/2026). When each is used is the CRM
README's "Closing a pool house" and "When a person asks us to delete their data". Both are rare, so
both are folded at the foot of a page rather than put on top.

- **Close property** writes `closed DD/MM/YYYY: <reason code>, <note>` in the pool row's `status`,
  the one place it is kept. `src/lib/admin/pool-state.ts` reads it and holds the reasons, and
  `eliminated` still counts as closed. The pool list hides a closed house behind "Show closed", the
  guest lead's picker leaves it out, Add from pool and a new candidate refuse it, `/pdf` answers 410,
  and the agent API gives no PDF link and refuses to close or reopen one. A lead saved as lost lands
  on its own page while its owner still has an open house, and asks about each; the board says which
  houses stay.
- **Erase personal data** is `POST /api/admin/erase`, for the names in `DRAFT_APPROVERS`, with the
  lead's ID typed again. `src/lib/admin/erase.ts` holds the order: conversations and drafts in
  Upstash, then the lead's files, then an owner's Contact, then the row, which goes last because it
  holds the handles the rest is found by. A run that stopped part way is finished by running it
  again. `erase-rules.ts` lists the columns kept; any other column, one added later included, is
  emptied. A conversation joined to another record is left to that record. No commit message names the
  person, and an erased lead does not show its Changes, which quote old values. Git history still
  holds the earlier versions, and the screen says so.

```bash
npm run test:crm-close-erase
```

**Lost reasons are a fixed list**, the CRM README's "Lost reasons": `OWNER_LOST_REASONS` and
`RENTER_LOST_REASONS` in `src/lib/admin/types.ts`, picked as checkboxes on the lead form, the
guest lead's next step and the owner board. A save refuses anything else. A reason written
before the list existed is shown as it is and kept until someone picks a code, which replaces it.

**Left for a decision rather than built**: a number of days after which a quiet lead counts as
going cold, a pipeline value weighted by stage, and a pinned note on a record. Each needs a rule
nobody has set yet.

**Running it locally.** Set `CRM_LOCAL_PATH` to the checkout of `agentsiam-consulting` on this
machine and the admin reads and writes the working tree directly, which is also how it is
tested. Those writes are not committed by the admin: `git status` in that repository shows
them, and a test write is undone with `git checkout --` on the file.

### Setting it up on Vercel

Done once, and none of it lives in this repository: a GitHub token, and three variables in the
Vercel project. Until both exist, `/admin` on any deployment answers a sign-in form that says it
is not configured.

**1. The token.** GitHub, Settings, Developer settings, Personal access tokens, Fine-grained
tokens, Generate new token. Resource owner is the account that owns `agentsiam-consulting`.
Repository access is Only select repositories, and that one repository alone. "Public
repositories" is not a milder version of that, it is the wrong answer: the document store is
private, so a token scoped that way is refused with a 404 on every path, which for a long time
looked from the admin exactly like an empty folder. Permissions is
Repository permissions, Contents, Read and write, and nothing else; GitHub adds Metadata read by
itself and that is expected. Expiry is No expiration, Paul's choice on 13/11/2026: an expiring
token takes the admin down on a date nobody is watching, and every read and every save begins
failing at once. The cost of that choice is that the token never falls out of use by itself, so
it is only ever revoked by hand, at GitHub, Settings, Personal access tokens. Revoke it there
the moment a laptop or a Vercel account is in doubt, and treat the value as live until you do.
Copy the `github_pat_` value while it is on screen, because GitHub does not show it again.

Scoped that narrowly, the worst a leaked token can do is commit to the document store, which has
git history. A token with access to every repository would be a different object entirely, so
this is the one setting not to be generous with.

**2. The secrets.** `ADMIN_COOKIE_SECRET` is any 32 characters or more, and under 32 is
treated as unset rather than as weak:

```bash
openssl rand -base64 32
```

Everyone who signs in is an AS Admin: any AgentSiam colleague. `ADMIN_PEOPLE` is one JSON object
of name to passphrase, one key per colleague, for example
`{"Paul": "...", "Nils": "...", "Ploy": "..."}`. Adding a colleague is adding a key and
redeploying; taking one out is deleting the key and redeploying, and that redeploy also ends any
session they already have, because every request checks the name in the cookie against the
list. Renaming a key signs that colleague out the same way. A name is letters, spaces,
apostrophes, dots and hyphens, at most 40 characters, because it is written into commit messages
and history. Never give two colleagues the same passphrase: which passphrase signed in is what the
admin writes against a save as `added_by` and `updated_by`, so a shared one signs in neither of
them. A value that is not a JSON object lets nobody in through it, and the sign-in page says so
without showing any of it.

**3. The variables.** Vercel, the project, Settings, Environment Variables. Three of them:
`ADMIN_COOKIE_SECRET`, `ADMIN_PEOPLE` and `CRM_GITHUB_TOKEN`.
Tick Preview to test on a branch, and Production when it goes live; the two can hold different
passphrases and the same token. The sign-in limit and sign-out also use `KV_REST_API_URL` and
`KV_REST_API_TOKEN`, the store the conversations already use, on every environment where the
admin runs. Without them each server instance counts wrong passphrases on its own, and a
sign-out ends the session only in the browser it was pressed in. Mark them Sensitive so they cannot be read back out of the
dashboard. Leave `CRM_LOCAL_PATH` unset there: it is a path on a laptop, it means nothing on
Vercel, and the token takes precedence over it anyway.

Sensitive is a one-way door, and the cost is worth knowing before paying it: afterwards nothing
can read the value back, not the dashboard, not the API with `decrypt=true`, not
`vercel env pull`. A passphrase that does not work therefore cannot be diagnosed, only
overwritten. Because the value cannot be read back, adding or removing one colleague means
writing the whole list again, with everyone who should remain in it. Use the script, which asks
for each name and then each passphrase at a hidden prompt, builds the JSON itself, refuses a bad
name or a shared passphrase, and says saved only once Vercel's timestamp has changed. Then
redeploy:

```bash
cd "/Users/paulb/code/agentsiam/agentsiam-website" && python3 scripts/set-admin-people.py
```

Typing the JSON by hand at `vercel env add` went wrong three ways on the first setup: a stray
quote, a value without its braces, and `--force` reporting success while the stored value stayed
as it was. The sign-in page says what is wrong with a value that does not parse, without showing
any of it.

**4. Redeploy.** A deployment carries the variables it was built with, so adding one does not
reach a build that already exists. Deployments, the branch's newest build, Redeploy.

**5. Verify in the browser, in this order.** Each row proves a different half, and a failure in
one tells you nothing about the rows below it.

| Step | Proves | If it fails |
|---|---|---|
| `/admin` shows a sign-in form that does not say it is not configured | The variables reached this deployment | They are on the wrong environment, or nothing has been redeployed since they were set |
| The passphrase signs in, and a wrong one does not | The cookie is being signed and read | `ADMIN_COOKIE_SECRET` is under 32 characters, which counts as unset, or the stored passphrase is not the string you believe it is: it cannot be read back, so overwrite it |
| `G-0003` lists three candidates | The GitHub read path works | The screen says which it is: a token that cannot see the repository is now reported as that, rather than as a file that is not there |
| A saved change to a candidate is accepted | The GitHub write path works, which nothing else proves | Read the message on screen: it names the file and the repository |
| A `poolvillachiangmai.directstays.com` link is refused and names the operator | `blocked-operators.json` is read on every save | That file is not on `main` |

A save that worked puts a commit in `agentsiam-consulting` within a second or two, authored
`agentsiam <hi@agentsiam.com>`, with a message like `Shortlist G-0003: add Villa 89 (Nils via the
admin)`. That commit is the proof. The screen saying it saved is not.

Wrong passphrases are limited to ten in ten minutes per address, counted in the site's Upstash
store so every server instance shares one count. Only a wrong passphrase counts, and a right one
clears the count. Once ten are used, even the right one waits out the rest of the ten minutes,
so a tester who fat-fingers it repeatedly waits rather than concluding it is broken. If the store
is not configured or does not answer, each instance keeps its own count, and the log says so.

Signing out ends that session everywhere, a copied cookie included. Changing a colleague's
passphrase in `ADMIN_PEOPLE` and redeploying ends every session they signed in with the old one,
and no one else's. A session from before 06/12/2026 carries no session ID and is refused, so
everyone signed in then signs in once more. If the store does not answer, a session counts as
not ended, the signed cookie still being needed, and the log says so; a sign-out the store did
not record says so on screen.

**The signed-out check cannot be done with `curl` against a preview.** Every preview sits behind
the Vercel login, so a redirect out of one is Vercel's wall rather than the admin's and the two
are indistinguishable from outside. Do it in a browser that is signed in to Vercel and signed out
of the admin: every admin page must bounce to the sign-in form, and every `/api/admin` route must
answer 401.

**A shareable preview link opens the admin's front door.** The link described in "Showing a
preview to someone outside the team" opens the whole branch to anyone holding it, `/admin`
included, which leaves the passphrase as the only wall. Do not issue one for a branch that
carries the admin.

### The renter request form writes to the store as well

The admin is no longer the only writer. `POST /api/stay-request`, behind the request form on
`/house-for-rent-chiang-mai` and on all eight property pages that are listed for enquiry rather
than bookable, records every submission before it emails anybody: a `G-####` row appended to
`renter-leads.csv`, then `inquiries/G-####.json` beside the shortlist. Until 14/11/2026 it sent
one email and persisted nothing, so the only evidence an enquiry had ever arrived was a message
in a mailbox and whatever somebody retyped into the CSV by hand.

**The order is the design, and a failure is never quiet.** The record goes first. If it cannot be
written the submission is still emailed, because a renter who waited for a reply should get one,
but the subject then says `NOT RECORDED` and the first row of the body says what went wrong. A
row whose structured record did not save is kept, and its subject ends `record incomplete`.
Nothing is kept and nobody is told only if the mail also fails, and that is the one case the
renter is shown an error.

**Two files, because the row and the record answer different questions.** The CSV row is where a
person reads a lead, so the structured answers are composed into its `requirements` cell as plain
sentences. The JSON record holds them as fields, which is what can be matched against
`property-pool.csv`: a budget with its unit and currency, a date flexibility, the guest split with
the children's ages, eight fixed must-haves, pets, smoking, who is coming, a vehicle, the language
to answer in, and the consent answer with the exact words the renter was shown, in the language
they were shown them in.

**An enquiry that did not come through the form is added at `/admin/leads/new`.** Email, phone,
a colleague's forward: the same row form as editing a lead, plus an optional box for the
structured enquiry as one JSON object in the shape of the files in `inquiries/`. `POST
/api/admin/rows` checks that box before writing anything, appends the row, then writes
`inquiries/G-####.json` with the id the store gave it; a `lead_id` in the paste is ignored. A field
of the inquiry shape the paste leaves out is written blank rather than guessed, and extra fields
are kept. A key named like a handle (`email`, `phone`, `contact_handle`, `line_user_id` and so
on) or like the renter's name, an email address, or a phone number written either way (`+66…` or
the Thai `08…`) anywhere in it refuses the save, because handles stay on the lead row until an
owner has accepted the introduction terms and the name stays on the row. So does a column of the
row itself, such as `stage` or `next_action`, which is set on the row. `contact_keys` and
`repeat_of` are dropped like `lead_id`: the site computes them from the handles a request arrives
with, and a hand-entered lead gives it none. If the row lands and the enquiry does
not, the error names the id that was added, so nobody adds the lead twice. Signing in is the same
`ADMIN_PEOPLE` passphrase as every other screen. An agent does not use this screen; see "Agents
reach leads through their own key".

**The record carries no contact handle, and the row carries three.** The row
keeps the renter's email address, LINE ID and one phone or WhatsApp number in `email`, `line_id` and
`phone`, and names the channels they offered, the notification carries every handle and the message as written, and the inquiry record
holds no name and no handle at all. An email address or phone number in the renter's own words is
stored as `[email address removed]` or `[phone number removed]`. That is also what decision 92 needs, since the record is what an owner is shown and
the renter's details cross only once that owner has accepted the introduction terms for the lead.

**One named channel, not email.** Email was required and is not any more: a submission needs a
name, the dates, how they found us, and at least one of email, phone, WhatsApp or LINE. Thai and
Chinese renters often use LINE and nothing else. The dates must be real days and the counts of
adults, children and pets inside the form's own limits: a request outside them can only be
hand-rolled, and is refused rather than recorded as something else.

**Three routing cases, recorded, all landing with AgentSiam.** The form carries a property's route
slug when it sits on that property's page, and `beds24` on the `Property` decides the rest: a
property with a Beds24 room is `managed property`, one without is `listed with AgentSiam`, and no
slug at all is an `open requirement`, which is what most leads actually are. Nothing is sent to
an owner by the site; a person sends from the admin's "Ask pool owners" panel. See "Known gaps".

**Rotating and revoking.** Taking one colleague out of `ADMIN_PEOPLE`, or changing their
passphrase, and redeploying ends that colleague's sessions. Changing `ADMIN_COOKIE_SECRET` and redeploying signs everyone out. Deleting the token on GitHub stops reads and saves together:
sign-in still works and every page then shows a store error, which is the quickest way to shut
the admin without touching a deployment.

### Agents reach leads through their own key

`/api/agent/leads` is how a Buzz agent reads, adds and changes guest leads, owner leads and
property pool rows, and nothing else: no admin page, no client, no review, no cleaning job. Pool
photos have a route of their own, below. It sits
outside `/admin` and the proxy, and checks a bearer key from `AGENT_TOKENS`, one JSON object of
agent name to key, the same shape as `ADMIN_PEOPLE`. A key under 32 characters is ignored, a key
two agents share opens neither, and unset, every request is refused. Every save is a commit
saying "by <agent> through the agent API", so the document store's history tells an agent's save
from a person's.

| Method | Body or query | Does |
|---|---|---|
| GET | `kind=renter`, `kind=owner` or `kind=property` | Every row |
| GET | `kind=...&id=G-0010` | One row, and its inquiry record when there is one |
| POST | `{kind, changes, inquiry?, historyEntry?, notADuplicate?, dryRun?}` | Adds a row; the store assigns the id |
| PATCH | `{kind, id, changes?, inquiryChanges?, historyEntry?, dryRun?}` | Changes the named columns and nothing else |

The field rules are the admin's, from `src/lib/admin/records.ts`. Three are stricter, because no
person is looking at a screen: a column the record does not write is refused by name rather than
dropped; a new lead whose name, ignoring case and punctuation, is already in the table is refused
with the existing ids until `notADuplicate` says otherwise; and `dryRun` validates a write and
answers with what it would do, writing nothing. `inquiry` and `inquiryChanges` carry a guest
lead's structured enquiry and refuse a contact handle exactly as the add form does.
`historyEntry` is a lead's dated history line, owner or renter, on a new lead its first, and is
kept to one line. `id` is text. The enquiry may be an object
or JSON text; its known fields are checked by type, null meaning not known, and pets and smoking
take only the form's words. GET answers `inquiry: null` with `inquiryProblem` when the enquiry
file cannot be read. GET and PATCH answer 409 with `lines` when an ID is on two rows.

A pool property is `kind=property`, a row of `01-crm/property-pool.csv` with its `P-####` in
`property_id`, written under the pool form's own field rules. The answers keep the lead shape,
`leads` and `lead`, so the agent's tools read the three tables one way, and a property's `inquiry`
is null. Its duplicate check ignores spaces as well as case and punctuation, because building
names arrive as "The Base" and "TheBase". `inquiry`, `inquiryChanges` and `historyEntry` are
refused for a property rather than ignored.

A property is refused until it has a name, a type, an area, where it was found and an owner lead
or partner with a way to reach them, and the refusal lists what is `missing`. A change that would
take one of those away is refused as well. One property read by id, and every add or change,
answers `propertyStatus`: the owner lead, the property, its PDF and its page on agentsiam.com,
each with what is missing, and `text`, the same four lines ready to post. The property page shows
them too. They are worked out on every read by `src/lib/admin/property-status.ts` from the bars in
the document store, the CRM README's "Minimum data" and `product-system.md`, "Minimums"; a change
to a bar there is a change here. What no field holds comes back as `toCheck` and is never counted as
met. The "Page on agentsiam.com" line says what the page is
taking, what it does not take and why, and when its text needs reading again. Each empty field the PDF needs is marked while it is needed
(`src/lib/admin/key-facts.ts`, which the status asks too). The public point takes what
Google Maps copies, coordinates or a full address, and stores it as `latitude, longitude`
(`src/lib/admin/map-point.ts`); a short maps.app.goo.gl link is refused, because it holds no place. `npm run test:crm-property-status` holds the rules.

**A property's PDF is built when it is opened.** `/pdf/<token>/<name>.pdf` reads the pool row, its
wording file (`property-pool-sheets/src/<p-id>.json` in the document store) and its photos, and
prints them with a headless Chrome (`@sparticuz/chromium`, `src/lib/pdf/`). It shows every usable
photo on as many pages as they fill, leaving out only repeats and those tagged `exclude`. Nothing is kept, so a
change in the CRM is in the next opening. Its price is the page's, from `allInPrice` in
`public-facts.ts`, shown when the owner agreed the terms or the house has a page. Each property has two
links, one with the price and one without, and neither gives the other away. The property page in the
admin has a button and a link to send for both. A button that cannot be used yet is grey and says
under it what to do, with a link that opens the field; `#field-<key>` does that anywhere around the
form. The status line says when only the PDF with a price is held. The agent API answers them as `pdfUrl` and
`pdfUrlWithoutPrice`. The
token is an HMAC of the ID under `ADMIN_COOKIE_SECRET`: changing that secret changes every link
already sent. A property with no wording file gets a plain title made from its facts. Locally it
prints with the Google Chrome installed on the Mac. `npm run test:property-pdf` holds the rules.

**A listed house's page comes whole from the CRM (Paul, 24/12/2026 and 27/12/2026: automatic).** Every
house but Lotus House is one row and one file in the document store: its facts are its property pool
row, and `page.json` in its photo folder holds the rest, which is whether it is shown, its address,
its words in three languages, answers, rules, rating, map circle and photo list. The shape of that
file is `src/lib/listed-house.ts` and `src/lib/admin/house-page.ts`. No house has a file here: one
route, `src/app/[locale]/[house]`, serves them all, and search, the map, the sitemap and the admin
read the same list. `cosmoshouse/local-guide` is the one page of a house that is still its own.

- **Changing a page** is the admin's "Page on agentsiam.com" on the property, for a signed-in person
  only; the agent API cannot. **Show on agentsiam.com** needs words in all three languages, a photo
  and a checked name and map point. It never asks about the owner's permission: a house is listed only
  when we have it. Taking a page off is always allowed.
- `scripts/build-listed-houses.mjs` writes `listed-houses.generated.ts`, `house-pages.generated.ts`
  and `admin/site-house-rows.generated.ts`, live from the CRM in a production build and from the
  committed copy everywhere else. `/api/cron/listing-facts` compares the CRM with the live pages every
  ten minutes and asks Vercel for a build when they differ, through `LISTING_DEPLOY_HOOK_URL`; without
  that variable a change waits for the next deploy.
- **One bad value never stops a build.** A detail that cannot be used is left off; a house that cannot
  be read whole keeps the page the last build gave it; a new house stays off until it can. The admin
  says which. Only a CRM or a fee that cannot be read at all fails the build, and the live site stays.
- The public name and the map point are the ones a person last checked (`checked` in the file). A
  changed one waits for the next check, because either could say where the house is. A public address
  never changes.
- Run `npm run houses` and commit the result now and then: previews and the tests use that copy, and it
  is the fallback for a house that cannot be read when Vercel's build cache is empty.

`npm run test:house-page` and `npm run test:property-facts` hold the rules.

**A pool house's landmarks fill themselves (Paul, 27/12/2026: automatic).** `/api/cron/landmarks` runs
every ten minutes and fills `landmarks` on each open pool house that has a public point and none: one
place for daily shopping, one sight, and the airport or the Old City, whichever is nearer by road. A
walk is given when it is 20 minutes or less. The places are `src/lib/admin/landmark-places.ts`, the
choice and the measuring `src/lib/admin/landmarks.ts`. It never replaces what someone typed, even if
they typed it while it measured; emptying the field has it measured again. A point with fewer than
three decimals is a neighbourhood rather than a place, and one under 100 m from the map pin is the
house, so neither is measured from, and the run skips them without an error. Times come from
OpenStreetMap's routers, a free shared service (one request a second), so it does two houses a run;
Google's terms do not let route results be kept. `npm run test:landmarks` holds the rules.

`POST /api/agent/photos?property=P-0046&room=bedroom&kind=photo&dryRun=true`, behind the same
key, saves one picture, sent as the body, to `01-crm/property-pool-photos/<P-id>/`, or with
`kind=owner-reply` to its `owner-replies/`. The store names it, refuses anything that is not a
picture and answers `duplicate` when the folder already holds the same file. 4 MB at most, since
Vercel refuses a request over 4.5 MB. It only adds.

`/api/agent/availability`, behind the same key, is when pool houses are booked or free,
`01-crm/property-availability.csv`. `GET ?from=YYYY-MM-DD&to=YYYY-MM-DD` answers every pool house
with what its record says about that stay, `booked`, `free`, `recheck` or `unknown`, and why; `to`
is the check-out day. `GET ?property=P-0015` answers one house's calendar from today, every answer combined
(`periods`), then the answers behind it, newest first. `POST
{property_id, from_date, to_date?, state, source?, channel?, told_on, note?, dryRun?}` adds one,
without `to_date` when the owner gave no end; rows are never changed, and a later answer for the same nights is read over an earlier one.
A `note` with a date in it is refused, from here and from the house's page (`noteHoldsDate`).
Correcting an answer or taking it back is a person's, from the Correct link beside the answer on the house's page, and
is refused here; an answer that was corrected or taken back is left out of everything this route answers. The
rules, a booked night anywhere in a stay, a free answer current for 7 days, and the owner's booking
standing over a listing that shows the nights free, are in `src/lib/admin/availability.ts`, which
combines the answers into one calendar per house for the admin pages too. Past nights are left out
of the pages; the file keeps every row.

`/api/agent/shortlist`, behind the same key, is a guest lead's Houses offered. `GET ?lead=G-0022`
answers the shortlist. `POST {lead_id, property_id, dryRun?}` puts a pool property on it and records
the offer on the pool row, through the function the admin's button uses
(`src/lib/admin/pool-to-shortlist.ts`), so a blocked operator is refused the same way; a closed lead
or a closed house is refused too. `PATCH {lead_id, property_id, asked_on?, available?, told_on?,
total_price_thb?, dryRun?}` records what the owner was asked and answered for that stay, `offered_on` the
day the guest was offered the house, and `guest_declined` the guest's no with its reason. Rejecting for any other reason,
marking ready, sent or booked, the owner's terms and taking a house off stay with a person.
`npm run test:crm-agent-shortlist` holds the rules.

`GET /api/agent/house-match?lead=G-0022`, behind the same key, answers which pool houses fit that lead: what
was matched on (`need`), `next_step`, then `confirmed`, `ask_now`, `asked`, `next_in_line`, `has_problem`,
`if_guest_moves` and `left_out`, the list on the lead's page, by the same
functions. `GET /api/agent/house-board` answers the list for every open guest that `/admin/matching` shows: `propose`,
`check` with one entry per owner, `if_guest_moves` and `guests`. It only reads, and refuses a closed lead. When any file it needs cannot be read it answers an error
rather than a list worked out without it.

`POST /api/agent/availability/listing-check {from, to, property_ids?, dryRun?}`, behind the same
key, reads pool houses' Airbnb calendars for one stay instead of a person opening each listing,
and adds what they say to the same file as `source = listing calendar`, `channel = Airbnb`. It
reads the Airbnb link in a pool row's `airbnb_url`, `source` or `notes`; a house without one
comes back under `not_checkable`. It calls the public query Airbnb's own listing page uses, with
the web key that page carries: no login and no browser, but outside any agreement with Airbnb,
so it can be refused or changed at any time. A check that fails is reported as failed and never
read as free. Airbnb gives no prices, and a blocked night may be the owner's block rather than a
booking. When Airbnb changes the query's hash every check fails as `changed`; the new hash goes
in `AIRBNB_CALENDAR_QUERY_HASH` in Vercel, then a deploy. The reading and its limits are in
`src/lib/admin/airbnb-calendar.ts`, tested by `npm run test:airbnb-calendar`.

`/api/cron/airbnb-calendar` runs every day at 01:40 UTC, 08:40 in Chiang Mai, and reads one
pool house's Airbnb calendar, trying up to three. When none can be read it emails the team
inbox "The Airbnb calendar check is failing", with what Airbnb answered and the fix, so a
changed query is found before an agent needs it. It writes nothing to the CRM.

The agent's side is the `sales-crm` MCP server, kept in the bridge at
`/Users/paulb/code/whatsapp-bridge/buzz/sales-support/` and started only from Sales Support
Agent's own settings folder, `/Users/paulb/.buzz-sales-support/claude`, never from the shared Buzz
files. Its key is in `~/.config/agentsiam-crm/key`, and the key script in the same bridge folder
creates, checks and rotates it. Mali runs on the same folder with a key of its own, `key-mali` beside it, so a
save names the agent that made it. Rotating is that script, then `AGENT_TOKENS` in Vercel, then a deploy; until
the deploy the old key still works, because a variable reaches the site only in a build made
after it was set. Revoking is deleting the agent's entry from `AGENT_TOKENS` and redeploying.

## LINE messages for the sales agent

What people send the LINE Official Account `@555ampnu` is recorded here, so the sales agent can
read an owner's or a renter's last message before it drafts a follow-up, and a follow-up a person
has approved can be sent and recorded in one step. Same store and same shape as the WhatsApp guest
messages: `src/lib/line-store.ts`, under `line:` keys in the same Upstash database.

| Route | Does | Called by |
|---|---|---|
| `POST /api/line/webhook` | Records messages, follows, blocks and unsends, and emails each to the team | LINE, signed with the channel secret |
| `GET /api/line/messages` | Lists conversations, or one of them with `?userId=` | The bridge, with `WA_BRIDGE_SECRET` |
| `POST /api/line/messages` | Pushes one text to one person and records it | A terminal send by a person, with `LINE_SEND_SECRET`; normally nothing, because drafts are sent from `/admin/drafts` |

**Reading and sending take different secrets.** The sales-support agent drafts and holds nothing
that sends, but its connector has to read conversations, so reading takes `WA_BRIDGE_SECRET` and
sending takes only `LINE_SEND_SECRET`. Leave that one unset: follow-ups are sent from the admin,
under "Follow-ups the sales agent drafts", which needs no secret beyond a sign-in. Unset, or set to
the same value as the read secret, this route sends nothing.

**Sending refuses two people:** anyone with no conversation in the store, and anyone who has
blocked the account. LINE has no reply window like WhatsApp's 24 hours, so a follow-up can go at
any time to someone who has the account added; what limits it is the account's monthly message
quota, which every push counts against.

**A follow is where a person's LINE user ID comes from.** LINE gives the ID only once the person
adds the account, and the notification email for that follow carries it. It goes on their owner or
guest lead, never on a pool row: an owner is followed up as their owner lead, and each house they
own is a pool row pointing at it.

**Each lead keeps one email address and one LINE ID in fields of their own**, `email` and
`line_id`, on owner and guest leads alike. A second address or ID goes in Contact on an owner
lead. The owner form fills both and puts a phone number in Contact; a returning owner is found by
any of the three, an empty Email or LINE ID on their row is filled in, and one that differs is
named in the history line. The renter request form fills both, and puts
a phone or WhatsApp number in `phone`. The columns have to be in the CSV headers before a site that
writes them is deployed.

**A lead is linked to its LINE conversation by hand.** `line_user_id` on a renter or owner lead is
pasted by Paul or Nils from the `LINE: <name>` email, because they know whose lead it is and nothing
in a LINE message says so. The field refuses anything not shaped like a LINE user ID, a LINE ID such
as `somchai123` included, which goes in LINE ID; LINE ID likewise refuses a LINE user ID. Both lead pages say whose LINE the ID is, read from the record here, so a
wrong paste shows before a draft is refused. The sales agent drafts on LINE to the ID it reads off
the lead. The column has to be in the CSV header before an ID is saved; `01-crm/README.md` says what
it is.

**What the record cannot hold.** A reply typed in the LINE Official Account app never reaches the
webhook, because LINE sends a webhook what users do and not what the account does. A conversation
answered from that app reads here as the person talking to nobody, so a reply the agent should
see has to go through `POST /api/line/messages`.

**Switching it on.** Once, outside this repository. The console labels are from memory of LINE's
documentation, which is not reachable from the sandbox, and were not checked against the console.

1. LINE Developers console, the provider that owns `@555ampnu`, its Messaging API channel. If
   there is none, enable the Messaging API in LINE Official Account Manager, under Settings,
   which creates it. Basic settings: copy the Channel secret. Messaging API tab: issue a
   long-lived Channel access token and copy it.
2. Vercel, Settings, Environment Variables: `LINE_CHANNEL_SECRET` and
   `LINE_CHANNEL_ACCESS_TOKEN`, Production, Sensitive. Redeploy.
3. The Messaging API tab again: Webhook URL `https://www.agentsiam.com/api/line/webhook`, Use
   webhook on, Webhook redelivery on, then Verify.

| Check | Proves | If it fails |
|---|---|---|
| Verify in the console succeeds | The secret and the store reached this deployment | 401 is a secret from another channel; 503 is a missing variable or no redeploy since it was set |
| A message sent from a phone arrives by email as `LINE: <name>` | The store and the mail paths | The email, or the alert that replaces it, names what failed |
| The same message still shows in the LINE Official Account app | Switching the webhook on did not switch chat off | Turn chat back on in the account's response settings before anyone relies on the app |
| `/privacy-policy` shows the LINE paragraph | `LINE_RECORDING` is true on this deployment | Redeploy |

## Follow-ups the sales agent drafts

The sales-support agent writes follow-ups to owner and guest leads and sends none of them. Paul
or Nils sends each one from `/admin/drafts`, which Today links to while a draft waits, on a phone as easily as at a desk,
and the record says who sent it because it reads the sign-in rather than a typed name.

**Only the names in `DRAFT_APPROVERS` send or discard.** Every colleague in `ADMIN_PEOPLE` can sign
in and read the drafts, so the sign-in alone would let any of them write to an owner from the
AgentSiam account. `DRAFT_APPROVERS=Paul,Nils` on Vercel, spelled as the keys in `ADMIN_PEOPLE`,
is what holds the rule; anyone else sees the drafts with Send and Discard switched off, and the
route refuses them with 403. Unset, nobody can send, and the screen says so. Ariya's
replies to guests do not pass through here. `src/lib/drafts.ts` holds the rules.

| Route | Does | Called by |
|---|---|---|
| `POST /api/drafts` | Stores a draft and emails the team a link to it | The agent's connector, with `WA_BRIDGE_SECRET` |
| `GET /api/drafts` | Lists drafts, so the agent sees which were sent, changed or discarded, and names any entry it could not read in `unreadable` | The same |
| `DELETE /api/drafts?id=` | Withdraws a draft nobody has sent | The same |
| `POST /api/admin/drafts` | Sends or discards a draft | The Drafts to send screen, behind an admin session |

**Each draft is shown under the last six messages of its conversation**, because a follow-up is
right or wrong against what the person last said. The message box is editable: what is in it when
Send is pressed is what goes, and the record keeps both the draft and what was sent.

**A draft is refused when it could never be sent:** a LINE user who has blocked the account or
never added it, a WhatsApp conversation whose last inbound message is more than 24 hours old, and
a WhatsApp contact who writes under a username with no number on record. The site sends no
WhatsApp templates, so a lead silent for a day is followed up on another channel.

**Nothing is sent twice.** Two people pressing Send at once meet a lock. On LINE the draft's id is
LINE's retry key, so a send that timed out can be pressed again and LINE refuses the repeat. Meta
has no such key, so a WhatsApp draft is marked "outcome unknown" before Meta is asked, and stays
that way unless Meta answers; the site never sends an unknown draft again. Check WhatsApp itself.
A draft cannot be discarded while it is being sent: the discard is refused with 409, try again in
a moment, because the message may already have gone. An entry the store holds but cannot read is
named on the Drafts to send screen, and the rest are still listed.

**Three variables for WhatsApp sending**, server-side, from the WhatsApp app at Meta:
`WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID` and `WA_GRAPH_VERSION`. The version falls back to `v23.0`,
which is an assumption rather than a checked value: set it to the one the bridge uses. LINE sending
needs only the two LINE variables above.

Drafts are kept thirty days after they are decided, or after they were written if nobody decided.

## The cleaning team's schedule app

A private area at `/cleaning` where Da, Aun and Ting read their own cleaning and laundry
schedule on their own phones, and their own door codes behind a PIN. Installed from the web,
not from an app store, and readable with no signal. Nothing in it is public, indexed or in the
sitemap.

**What it is for.** It replaces a LINE message that had to be pasted, read and trusted. The
housekeeping team are freelancers: they are offered work, they take it or they turn it down,
and somebody has to know which before the day arrives. So the app answers four questions a
message cannot. What is my next clean, which house is it at and what does it ask for. Has she
agreed to it. What did I do last month, because that is what she is paid for and the payslip
arrives in the thread on that clean. And, for Paul, who has not answered, who said no, and who
has the job now.

**It is live and in use.** The whole of what follows is built and running at
`agentsiam.com/cleaning`, with four people published to it. What is not finished is listed under
"Known gaps" and nowhere else: the biggest are that the LINE Note and the app now disagree on
purpose where a clean was declined or moved, and that a cleaner's map link is a search rather
than a share link. Those are changes in `/Users/paulb/code/agentsiam/agentsiam-consulting`, not here.

**The shape of a day in it.** New work reaches her on a screen of its own that she cannot walk
past, one clean per blue panel, accept or decline on each. What she accepts joins her schedule;
what she declines leaves her screens and lands in a red block on `/admin/cleaning` for Paul to
hand to somebody else, or to give back to her. Her first screen leads with today's work, the
house, the hour, anything asked for on that clean, and the door codes on the day itself. Behind
one tap are the cleans she has already done, which the app keeps for ninety days of its own
accord because the published schedule starts at today.

**It holds no schedule of its own, and that is the whole design.** The `cleaning-schedule`
skill in `agentsiam-consulting` owns every rule about which clean happens when, who gets it
and what a line says, and it publishes one finished document per person into the Upstash store
on every run. This app reads one key and renders what is in it. It has no roster, no Beds24
access, no scheduling rule and no Thai date formatting, so the Note Paul pastes into LINE and
the screen she opens cannot disagree: they are two renderings of one run.

**The app never composes, formats or translates a Thai string.** The document carries the
queue title, every job line, the contact block, the access block and the change lines, all
finished. The skill owns Thai dates because the day of week is the
easiest thing in that system to get wrong and the hardest to spot, and an app that formats its
own job lines is a second schedule arriving as a formatting library. What this app decides is
order, weight and position.

**What it does decide is which published fields a screen prints**, and since 19/11/2026 a job
line is not one of them. Paul: the cleaner's name should not be in brackets after the date,
because the clean does not belong to her yet, and the special request belongs in the note and
not in the title of the clean. A published line is four things at once, `พุธ 18 พย - 10.00 (ดา)
มีแขกพักอยู่ เพิ่มเตียงเด็ก`, which is right in a LINE Note and is four things in one sentence on a
screen, three of them already drawn beside it. So a screen prints the day label and the hour,
two other published fields of the same visit, and the house, the occupied figure and the
request are drawn in their own places. `plainLine` in `src/lib/cleaning/english.ts` is the one
function that builds it and it parses nothing. **The LINE Note is unchanged**, because the
skill renders that: if the request should come out of the line there too, that is a change in
the skill.

**It does compose English**, and only English, in the same file. Paul,
18/11/2026: work out the English text as well, because some of it is showing in Thai. A
document is published in one language and that language is Thai, so a phone set to English was
reading English prompts over a Thai schedule. What that file composes it composes out of the
structure the skill publishes beside the finished text, the ISO date, the hour and the house,
and it parses no published string, so a change in the skill's wording cannot break a screen.
The Thai path is untouched: a phone set to Thai gets the document's own text exactly as before.

**Thai or English, on a switch at the top of every screen, and the Thai carries no English.**
Paul, 18/11/2026. The control is on the enrolment link, on the PIN gate and on every screen
behind it, because the person who needs it is the one who cannot read the screen she is looking
at. What it sets is an unsigned cookie on that phone and not a path: a locale in the URL, which
is how the public site does its three languages, would mean a second address for the same
schedule and a second saved copy of it in the service worker, so a phone with no signal would
open whichever of them it last happened to save. What it switches is the app's own words, which
are the two tables in `src/lib/cleaning/strings.ts`: the prompts, the headings, the markers, the
buttons and the seven weekday columns on the calendar. `npm run test:cleaning-strings` fails if
any Thai string carries a Latin letter or any English one carries a Thai character, so that half
of the instruction is a test and not a promise.

**What English reaches, and what it does not.** The job lines and the day headings are
composed, so they read `Wed 18 Nov, 10.00` and `Wednesday 18 November` on an English phone and
the document's own Thai on a Thai one. The heading over the contact block, the codes and the
change lines is the app's in English, because a panel's heading says what the panel is and that
is furniture rather than content. **The prose inside them is not**, and stays in the language it
was published in: the names and roles in the contact block, the words beside each door code, the
change lines, and anything true of one clean. Those are the skill's sentences, and the honest
fix is a document published per language, which is a change in the skill and not in this
repository. It is in the known gaps. Three things are Latin in
both languages and are nobody's to translate: the house names, which are the names on the doors
and in LINE, the brand, and Ting's name. The word English on the switch is the fourth and is
deliberate: a language is named in its own language, or the person who needs that option cannot
find it. `/cleaning/check`, the service worker diagnostic, is English in both and is Paul's
screen rather than the team's; it says so on itself and nothing links to it.

| Screen | Needs | Is |
|---|---|---|
| `/cleaning` | the device cookie, then her PIN | Her schedule: her visits in date order with the next one filled in ink, a marker on anything new or moved since she last looked, the contact block and the change lines. It sends her to `/cleaning/new` while anything ahead of her is unanswered |
| `/cleaning/new` | the same two | The new work, in blue, one clean per panel with accept and decline on each. The one screen she cannot walk past, and it stops existing the moment nothing is waiting |
| `/cleaning/day/<date>` | the same two | One day and what it asks of her, in time order, reached by tapping a date on the month grid, which pages forward a month at a time from this one to the furthest she has work in, and three months at the least |
| `/cleaning/job/<slug>` | the same two | One job: the line, the house, the address, the people on it, the codes on the day, and the thread about it |
| `/api/cleaning/codes` | the same PIN, never asked for twice | Her gate and door codes as data, fetched into the schedule and the job screen rather than rendered into them. Kept by the service worker alone, on a deadline, and by no other cache |
| `/cleaning/enrol/<token>` | the link, plus her PIN | The one URL that answers without a cookie. A GET greets her and asks for her code; the POST behind the button enrols that browser. One link enrols as many browsers as she opens it in |
| `/cleaning/check` | the device cookie, deliberately not the PIN | The service worker diagnostic: what this browser thinks of its own worker, and no schedule, address or door code. Paul's screen, in English, and linked from nowhere |
| `/cleaning/no-access` | nothing | The one thing a phone with no working access is ever told: ask Paul for a new link in LINE. Where a wrong code is the trouble she is sent back to the link instead, which says so in her own language |
| `/admin/cleaning` | the admin session | Paul's board: the next fourteen days, one card per job with the cleaner and the laundry run on it and how each answered, a button to record a yes given out loud, a folded control on each to give it to someone else or move its day and hour; above it every clean somebody turned down, and below it what is still unanswered later and every clean he has moved, with a way to give it back. `?view=calendar` and `?view=list` are everybody's cleans a month at a time, coloured by whether each job is accepted, not answered or declined, and filtered by answer, person and house; `src/lib/cleaning/month.ts` reads it |
| `/admin/cleaning/transfers` | the admin session | Airport pickups and drop-offs ahead, read live off the lines of each booking's invoice, with the flight, the car and the driver typed in beside each and what is still missing. A transfer line in any other wording than the skill's is listed as unreadable. Nothing here reaches the team's phones or the booking. `cleaning:transfer:<invoice line id>` holds what was typed and deletes itself 30 days after checkout |
| `/admin/bookings` and `/admin/bookings/<booking id>` | the admin session | Stays ahead and 60 days back; one stay on one page, with its invoice extras, its cleans and answers, its transfers, what the team wrote and its issues. Read live, stored nowhere |
| `/admin/issues` | the admin session | The issue log, open ones first. Once a month `/api/cron/buzz/kpi-count` sends last month's to #general for Ariya's count: house, day, what, where, open or closed, and nothing else. `guests:issue:<id>` has no expiry and nothing deletes one; its photographs are under `issues/` in the private store, outside the monthly sweep, and answer only to the admin session |
| `/admin/cleaning/team` | the admin session | The team's phones: each person, her enrolled browsers with a name and a revoke on each one, a PIN each, a fresh link each |
| `/admin/cleaning/<person>` | the admin session | One person's cleans still ahead of her, whether she accepted or declined each and when, the control to give her a clean, and the thread about each clean, which is the other end of the one on her phone |

**The sign-in, which is the largest piece.** Three people who will not manage passwords, so
there is no password and no account. Paul sends a link in LINE and she opens it with the
four-to-eight digit PIN he set and told her; that binds the browser she opened it in and mints a
signed `as_clean` cookie that lasts a year. Her schedule then needs that cookie alone, because
she opens it at a gate with her hands full and the schedule is not the secret. Her codes need
the cookie and the PIN, held as a PBKDF2 hash, with the failure counter in the shared store
rather than in `src/lib/rate-limit.ts`: that one is a bucket per warm instance by its own
admission, which is fine in front of a contact form and useless in front of a door code.

**What a link binds is one browser, not one phone.** LINE's in-app browser and the phone's own
browser keep separate cookies, so a cleaner who taps the link in LINE is enrolled in LINE and
nowhere else, and opening `/cleaning` in Chrome afterwards shows her the PIN gate with no
cookie behind it. The same handset in both is two enrolments, each revoked on its own, and
`/admin/cleaning/team` takes a typed name per enrolment because the agent strings differ by a
version number. **Only her own browser can hold the offline copy**: an in-app browser
registers no service worker, which `/cleaning/check` reports as "service worker NOT SUPPORTED",
so the codes she reads at a gate with no signal exist in her own browser and not in LINE's.

**The link is not the secret, her PIN is.** That is the change of 20/11/2026 and it is what
makes the paragraph above survivable. A single-use link had to die on its first open, because
possession of it was the whole proof, so it enrolled whichever browser she happened to tap it in
and the other one was a second link away; the link that had worked looked spent. One link now
enrols every browser that opens it with the right code, for thirty days, and **five wrong codes
delete the link** rather than locking it, counted against the link in the shared store because
at that moment there is no phone to count against. The cost is stated rather than hidden: a
stranger holding a forwarded link can burn it by guessing, which costs Paul one press of a
button, and a link plus an overheard code is an enrolment, which is why every one of them is
listed on his screen with a revoke. Two things follow. `/admin/cleaning/team` **refuses to mint a
link until her PIN is set**, since a link minted first can only tell her no code exists. And the
enrol route hands out the PIN cookie with the device cookie, so the gate she would have met on
the next screen is not asked a second time: it moved one screen earlier rather than being added
to. `npm run test:cleaning-devices` holds all of it: one link enrols two browsers, a wrong code
enrols nothing, five wrong codes kill the link while an unset PIN does not, a name survives the
stamp a visit puts on the record, and revoking one browser leaves the other and its name alone.

**Revocation is deleting the device record**, which stops that cookie resolving on the next
request and reprograms no lock. That is what the brief asks for: per-person door codes exist so
that a lost phone costs one lock slot, and an app session is a second thing that can be lost.
A cookie's signature is checked first in `src/proxy.ts`, and the device record is checked
again inside every page and every route, because the proxy makes no store lookup and a
revoked cookie is still correctly signed. **There is no recovery flow and that is the feature.**
A lost phone is re-enrolled with a new link. Nothing mails or texts a way back in.

**Today's work is said, and said once.** Paul, 19/11/2026: when today is in the black card it
should say today's work, and the same clean should not be in the list underneath, where it was
duplicated. So the card carries a heading on a day she is working and none on any other, which
is how the absence of it says the next clean is further off, and the clean in the card is taken
out of the list below it. A day holding a second clean still shows that one under its heading.

**The cleans she has already done are kept by the app**, in `cleaning:history:<person>`, because
the document does not keep them. Paul, 19/11/2026: she has to be able to look back over the past
month, because AgentSiam pays her for that work and the payslip goes into the comments on the
clean itself. A published document is built from the bookings ahead, so the clean she did on the
Thursday is gone from it by Friday morning, and with it the way back to its thread. The ledger
is written when she opens the app, out of the schedule she is being shown, and it is read by her
past-jobs fold, by the day screen, by the job screen and by Paul's own screen, which otherwise
had no row to put the payslip on. **It is a ledger and never a schedule**: nothing ahead of her
is ever drawn from it, a clean that left her schedule before it happened is dropped from it,
when Paul gives it to somebody else as well as when she next opens the app, and ninety days is
as far back as it goes. Her job screen opens a clean from the ledger only once its day has
passed, and her past cleans take comments, from her and from Paul, which is where the payslip
goes. `src/lib/cleaning/history.ts` carries the reasoning and
`npm run test:cleaning-history` holds it to those rules.

**The calendar runs three months back and three forward at the least**, both floors
unconditional, so the arrow is never alive in one direction and dead in the other. Three back
because the ledger keeps ninety days and a calendar that stopped short of it would hide rows the
list still has.

**What changed since she last looked** is the one thing this app does that the LINE Note
cannot. `cleaning:seen:<key>` holds when she last opened it and the lines she was shown;
matching is by Beds24 booking id where the job carries one. That answer is not the same as the
change lines at the foot of her schedule, which say what changed since the schedule was last
**posted**, and on a week she did not open the app both are true. They are kept visually apart
for that reason.

**She answers a clean, yes or no, and the marker is not enough on its own.** Paul, 18/11/2026: a
new clean, and a clean that has moved, should reach her as something to accept, and she has to be
able to reject it as well. The marker told her something had changed and could not tell him she
had read it, and a cleaner who has not read a move is a house nobody turns up to. So
`cleaning:accept:<person>` holds the cleans she has agreed to and the cleans she has turned down,
each with the line it read when she answered, and `/admin/cleaning/<person>` says accepted and
when, declined and when, or not answered yet, against every clean still ahead of her.

**Paul can record a yes she gave him out loud.** Paul, 27/12/2026: the admin has to be able to pass
over the confirmation when they are already in touch with the cleaner and have confirmed it verbally.
A clean not answered carries a "said yes" button on the board, the job page and her own page. It
writes the same yes into the same record, with the admin's name as a fourth part, so she is not
asked again, LINE does not chase her, and a later change or cancellation reaches her as if she had
tapped it. The admin reads "confirmed by" and the name, so it is never taken for her own answer. It
never overrides one: a clean she turned down has to be asked again first, and a clean that moved
since the page was opened is refused. "Ask her again" undoes it. `confirmFor` in
`src/lib/cleaning/accept.ts` holds the rules.

**The new work is a screen of its own, and it is the one screen she cannot walk past.** Paul,
18/11/2026: the accept screen has to be a different screen from the calendar and the list, so
that she answers all of the new work before she goes into her schedule. It was a card at the top
of the schedule for one day, and a card can be scrolled past. So `/cleaning`, the day screen and
the month grid all send her to `/cleaning/new` while anything from today onwards is unanswered,
and that screen sends her straight back the moment nothing is. **Only cleans from today onwards
hold her**: a clean last Tuesday that was never answered would otherwise shut her out of her own
schedule for good. One pair of buttons per clean and never one pair over a list, because she is
agreeing to turn up at a particular house on a particular day. It is the brand blue rather than
the ink the rest of the app is built on, at Paul's instruction in the same message, and the blue
is also what says this is not a schedule before she has read a word.

**A clean she accepted cannot just disappear.** Paul, 16/12/2026: they are freelancers who plan around
it. When a clean she said yes to leaves her schedule before its day, because the booking was cancelled
or changed dates or Paul gave it to somebody else, `/cleaning/new` holds her until she acknowledges
it, and it stays in a cancelled list on her schedule for ninety days after its date.
`cleaning:cancelled:<person>` holds them, `/admin/cleaning` lists who has not acknowledged, and a
cron writes them down for a person who has not opened the app.

**She is told on LINE.** Paul, 17/12/2026. The same cron, once a day at 09.00 in Chiang Mai, sends
one message from `@555ampnu` naming the cancelled cleans, through `src/lib/cleaning/line.ts`. It needs
`LINE_CHANNEL_ACCESS_TOKEN`, and each person linked once on `/admin/cleaning/team`, where Paul picks them
from the people who have messaged the account (`cleaning:line:<person>`). The board says whether it
went, and why not. If the clean comes back after she was told, she is asked to accept it again.

**New work goes out the same way.** Paul, 17/12/2026. The same run sends one message naming every
clean waiting for her answer that she has not been told about, and one reminder when a day passes
without an answer. `cleaning:asked:<person>` holds what was sent; the admin's List says it beside each
unanswered name.

`src/lib/cleaning/cancelled.ts` says how one is told from a clean that was done.

**Answering is never a reassignment.** Nothing in this app decides who does what: that is the
skill's, and the rule is still Monday to Friday Da, the weekend Aun, Ting on every laundry.

**A clean she turns down leaves her screens entirely**, which is Paul's instruction a few hours
after the first version shipped and reverses what that version did. It shipped staying, marked
with a red pill, on the argument that nothing here can take a clean off a published document and
that a schedule holding fewer jobs than the LINE Note in her other hand is a second schedule. He
watched Aun turn three down and still see all three, and said plainly that a clean she has
rejected is not her schedule. So it is gone from the list, the next-visit card, the month grid's
counts, the day behind a tapped date and the job screen behind a kept link, through one filter,
`hidingDeclined`, applied once per screen rather than as a condition on every row. Its door
codes go with it: `/api/cleaning/codes` answers 404 for a clean she turned down.

**It is then on Paul's screen and nowhere else.** `/admin/cleaning` carries every declined clean
still ahead of it at the top, in red, with who turned it down and when, because a clean that is
invisible to the person it was published to and buried on an admin screen is a clean nobody
does.

**Or he gives it back to her.** Paul, 19/11/2026: it does not have to be reassigned to another
person. Her own name is at the top of the list on that control, and picking it moves nothing:
it forgets her answer, so the clean reaches her again as new work and she accepts or declines
it afresh. A no on the Tuesday and a conversation on the Wednesday is the ordinary way this
ends, and the answer to it is the same cleaner being asked again. Only Paul can do it: a
cleaner who could clear her own no would be a cleaner being asked until she said yes.

**The control is on every clean still ahead of her, not only on one she turned down.** Paul,
19/11/2026: ป้า is the backup cleaner, she has no prioritisation, and she is assigned the work
by hand. A backup exists to be given work nobody refused, so the control cannot wait for a
refusal: it stands under each of her cleans on `/admin/cleaning/<person>`, and the block on the
first admin screen stays what it was, the queue of cleans that came back and need somebody.

**A clean can be moved on, and who loses it does not change.** The record keeps the person it
was **published** to, however many hands it passes through, because the schedule run keeps
publishing that clean to her on every run and she is the one it has to be taken off. Recording
the last holder instead would hand the clean back to the first one the next time anybody looked.

**And he gives it to another cleaner from that block.** Paul, 18/11/2026: the cleaners are
freelancers, so turning a clean down is an option they have, and the admin reschedules it for
somebody else. `cleaning:assign` holds one row per moved part of a clean, keyed by its slug and
the person it was published to, so the cleaning and the laundry run on one job are given away
separately, and a move that would leave one person holding two parts of one job is refused with
a sentence saying so. The app lays the rows over the published documents on every render, and
`scheduleFor` in `src/lib/cleaning/assign.ts` is the one function that applies it. Everything that reads a schedule goes through that function, her
five screens and the four routes that write about a visit, or a route would refuse the
acceptance of a clean she can see. The move survives the next run of the skill, and the ten
after it.

**And he moves a clean to another date or hour.** Paul, 20/11/2026. `cleaning:when` is the
second override and `src/lib/cleaning/when.ts` owns it, laid over the document by the same
`scheduleFor` before anything else reads it. The two are separate records because they are
separate facts: who does a clean reaches one person, when it happens reaches everybody on the
job, so a moved hour moves the laundry run with the cleaning. The new date has to be a day on
the calendar, from today to a year ahead, which keeps every move inside the four hundred days
the record is kept; a stored move with a day or an hour the calendar does not have is read as
no move.

Four rules, and three of them fall out of one decision. **A moved clean keeps the slug it was
published under**, because a slug is the date, the hour and the house, and it is the identity
that the thread, the answers, the ledger row and the job's own URL all hang off; `date` and
`time` on the visit say where the work actually is. The hour was therefore never in the
accepted shape, so **the hour it moved to is what goes into that shape**, and only when there
is one. That is Paul's rule that a moved hour is accepted again by both of them, and his rule
that a change of cleaner alone leaves the laundry run's answer standing, which was already
true. It is also his rule that moving a clean asks him again who it goes to: an assignment is
held against that same shape, so moving the hour ends it and the clean goes back to whoever
the skill published it to, waiting to be given out. And **the move lapses rather than
lingers**: a clean that gains a cot returns to its published hour, and a booking whose own
hour changes publishes a different slug that this record does not answer to. A stale override
would stand a cleaner in front of a house at an hour nobody else believes in.

**The new day is said in Thai out of the skill's own words.** A new hour on the same day needs
nothing, because her published Thai day is still true. A new day is composed by
`src/lib/cleaning/thai-date.ts` from the seven weekday words and twelve month words the
document carries in `day_words`, in the script's own format, `{weekday} {day} {month}` with no
leading zero and no year. **This is the one place in the app that writes a Thai date and it
invents nothing**: the words are the skill's and what this adds is arithmetic, which is the
half a script does not get wrong. Before any of them is used they are composed against every
label the document already carries and compared; one disagreement anywhere and nothing is
composed at all, because a date that is nearly right would read as the skill's and be the
app's. A document from before the words existed composes nothing and says so on the admin
screen.

**Paul can still word it himself**, in a box beside the date, and what he types wins over what
would be composed, stored as he wrote it with the ends trimmed and nothing else touched.
Nothing checks those words against the date, which is the cost of him writing them and is said
on the screen. With neither words nor a typed day the clean reads as the hour alone under no
heading; it still sorts, lands on the right day screen and marks the right square on the
calendar, and an English phone reads the whole new date in every case. The words are not part
of what the two of them accepted, so correcting a typo in a date does not put the clean back in
front of anybody. `npm run test:cleaning-when` holds all of it against a throwaway store, 65
checks, including the composer against the script's own docstring example.

Three things about a clean moved to another cleaner are worth knowing. **The line stops naming the first cleaner**:
a job line is finished Thai text with her name inside it, so a moved clean prints the day label
and the time instead, which are two other published fields of the same visit. **The house
travels and the door codes do not**: an access block carries that person's own code for that
house, and per-person codes exist so a lost phone costs one lock slot, so the new cleaner sees a
code only where her own document already has one, and the admin says so before the move. **It
arrives as new work**, whatever she answered about that clean before, so she accepts or
declines it like anything else, and she can turn it down too. A clean given back to her arrives
the same way. The person it leaves loses her answer to it and, while the clean is still ahead,
its row in her ledger.

**The admin warns off a field and not a sentence.** Each access block carries `own_code`, true
when a code of hers is in its lines and false when the block is the property's shared gate
alone. A cleaner on the roster before her slot on the lock exists gets the gate and nothing
else, and from this side the two blocks are identical: one line of finished Thai or two, which
this app may not read. **Missing means true**, because every document published before the field
existed belongs to somebody who has her codes.

**The LINE Note is unchanged** by any of it, because the skill renders that from its own run.
Hers still lists the clean she turned down and his still names her against a clean somebody else
now has, until the skill reads this record at build time. The app and the Note disagree on
purpose for the first time, which is the price of both halves of this and is in the known gaps.

**What counts as the same clean is the slug plus the shape of the work**, which is the kind of
clean and anything asked for on it, and never the job line. It was the line until 19/11/2026,
and a line carries who else is on the clean: `พฤหัส 19 พย - 10.00 (Ting) กับ ดา`. Paul that day:
moving the cleaning between Da and Aun does not move Ting, and a laundry run Ting has accepted
stands until she cancels it. Comparing lines put the laundry back in front of her for an answer
every time the cleaner beside her changed. A cot added to a clean still asks again; a colleague
swapped does not. A record written the old way is still compared the old way, so nothing was
migrated and nobody was asked twice for a change of format.

**An accepted clean says how to get out of it**: cancelling goes through us and we reschedule,
which was true from the first day and said nowhere, so the card simply ended. It now says so on
a clean still ahead of her, where the pair of buttons would be.

The record is keyed on the **visit slug**, the date, the time and the property, and deliberately
not on the `visitIdentity` the changed marker uses. That one falls back to the date when a job
carries no booking id, which was safe while a person had at most one clean a day and stopped
being safe in November when a second house arrived: accepting the morning at one house would have
accepted the afternoon at the other. The line is stored beside the slug, so a cot added to a
clean asks her again, and a clean that moves is a new slug and asks her again for the same
reason, a clean she declined included: that is a different clean from the one she said no to.
One clean carries one answer, so declining and then accepting leaves her having accepted and
not both. `npm run test:cleaning-accept` drives all of that against a throwaway file store, and
`npm run test:cleaning-assign` does the same for a moved clean: that it leaves one schedule and
joins the other, that the line stops naming the first cleaner, that the house travels and the
door codes do not, and that a move lapses when the clean it was made against changes.

**Installable and offline.** `public/cleaning/manifest.webmanifest`, icons generated by
`npm run cleaning:icons` and committed, and `public/cleaning-sw.js`, which keeps the last
schedule she loaded and serves it when the network does not answer. The worker is served from
the root rather than from inside `/cleaning` because a worker's maximum scope is the directory
it is served from. It deletes its cache the first time a navigation comes back redirected to
the "ask Paul" page, which is how a revoked phone loses its saved copy once it next has
signal. An error from the server is not that: it is answered from the saved copy, the way no
signal is, and wipes nothing. It refuses to save the PIN gate, which `/cleaning` answers with to a phone that has
not given it, because one load of the gate would otherwise overwrite the saved schedule with
a form whose submit cannot reach the network. **It saves no answer that arrived having been
redirected**, which is the same failure from the other direction: since `/cleaning` redirects to
the new-work screen while anything is unanswered, a redirected response written under the
schedule's own URL would be both the wrong page and one a browser refuses to accept for a
navigation at all, so the schedule would stop opening offline altogether.

**The door codes are kept too, and that is a reversal.** Until 17/11/2026 they were the one
thing the app refused to write down anywhere. Paul's decision: the one moment this app exists
for is a woman at a gate needing the number for the lock, and that gate is exactly where the
signal is not, so giving her the dates offline and not the code sent her back to LINE, which
is the thing the app was built to replace. What makes the copy carryable is that it is not
unconditional. `src/proxy.ts` puts a deadline on that response and only when a live PIN
session is behind it, so a codes page fetched any other way is served and never saved; the
deadline is the shorter of her remaining PIN session and seven days, so a phone lost and
never online again holds the codes for a week at the outside rather than the month the session
runs; a copy past its deadline is deleted rather than served; and a revocation wipes it with
everything else. The header is named in `src/lib/cleaning/routes.ts` and the window is in
`src/lib/cleaning/session.ts`.

**The answer is still set to `no-store`, which is not a contradiction.** The rule has not
become "the codes may be cached", it has become "the codes may be cached by us". No cache
this app cannot reach is meant to hold them: not the browser's own HTTP cache, not a proxy in
between. The service worker's copy is the single exception, and it is the exception precisely
because it takes a deadline and answers to a kill switch. That is the whole difference
between a cache we can wipe and one we cannot. `/api/cleaning/codes` sets that header
itself, which a route handler can and a page could not: the page the codes used to be rendered
into answered `no-cache` whatever the proxy set, which is part of why it is gone.

`npm run test:cleaning-sw` drives that file outside a browser and covers all of it,
thirty cases with a non-zero exit on any failure; run it after touching the worker, that
header or that window. Eight of the cases are the door codes, which is where the risk now is,
two of them the retired codes page: a copy a phone saved from it is cleared when the worker
activates, and nothing under it is saved again.
What it cannot cover is a browser, which is the known gap below.

**One host, and deliberately no subdomain.** The team's app is served at
`agentsiam.com/cleaning` and nowhere else, and nothing in the codebase reads a host. A
subdomain was built and taken out again, so the reason is worth keeping: it bought a tidier
URL for three people who reach the app from a link Paul pastes into LINE, and it cost a
rewrite that silently dropped every header the gate set, a host where the service worker
never registered at all so there was no offline copy of anything, and a code path that
nothing had ever exercised. Those are not three risks. They are one risk three times, which
is that the app the team would have got was not the app anyone had tested.

**More than one house, and the screens that come with it.** The published document can name
the properties she works at, put one on each visit, carry one access block per house and hand
over the date as a label of its own. When it does, the schedule becomes days with jobs under
them rather than a flat list, each job carries its house, a job screen appears behind every
card holding the address as a tappable map link and the way into that house's codes, and the
codes screen lists every house with the one she is going to next at the top. When it does not,
which is every document the skill publishes today, all of that quietly disappears and the
screens are exactly what they were: one house, implied, with no chip, no address and one set
of codes. That fallback is not theoretical, it is the only shape in production, and it is
checked by pointing the local fixture at a document built before any of this existed.

The codes screen takes `?house=`, and it is ordering and never filtering. The worker matches a
saved page ignoring the query string, so one saved copy answers every one of those links and
it has to hold every house or a phone with no signal would open the wrong gate.

**Four environment variables**, documented in `.env.example`: `CLEANING_COOKIE_SECRET`, then
either the `KV_REST_API_*` pair for the real store or `CLEANING_LOCAL_PATH` for development,
and `BLOB_READ_WRITE_TOKEN` for the photographs on a comment thread. Without the first the
app fails shut: no link opens and no cookie resolves. Without the last, everything works
except a photograph: an upload answers 503 and says `unconfigured`, and so does the route
that reads one back, because a private store cannot be read without it either.

**A store that does not answer is said to be one.** Until 06/12/2026 a read that failed came
back as an empty record, so a blip read as a revoked phone, a schedule with nothing in it or a
wrong PIN, and the next write went over the real record with the empty one. A failed read is now
an error and nothing writes after one. Her screens render `src/app/cleaning/error.tsx`, which
says the schedule could not be loaded and tries again every ten seconds; a
phone that has opened the app before is answered from its saved copy instead. Her routes answer
503, Paul's actions say "The store did not answer, so nothing was changed. Try again.", and the
board names any read that failed. `npm run test:cleaning-store` drives a store that fails,
stalls and races.

**A record the app writes back whole is changed by one request at a time.** Answers, moves and
comment threads are read, changed and written back as one value, so two requests at once each
wrote back a copy missing the other's change: six answers tapped at once kept one or two. Each
such change now holds a lock in the store, `cleaning:lock:<name>`, for at most ten seconds, and
a request that has waited five seconds answers that the record is being changed by another
request and to try again.

**Tries are counted before they are checked.** Twenty PIN tries sent at once used to have
nineteen wrong ones checked against a limit of five. The count now comes first, for PINs and
enrolment links alike, and every counter in the store is created with its window, or given one
if it has none, so a lockout always lifts.

**The door codes are not on a screen of their own and there is no screen that lists them.**
A house's codes appear inside the schedule, and on that job, on the day she is at that
house, and nowhere else. They are fetched from `/api/cleaning/codes` rather than rendered
into the page, because the service worker saves the schedule with no deadline so she can
read her dates at a house with no signal, and a code in that saved copy would still be
there next week. That one answer carries its own deadline, the end of the day, and is the
only path under `/api/` the worker keeps. Three things hold it off every other disk: the
route's own `no-store`, the same header in `next.config.ts`, and the worker refusing to
serve a copy past its deadline.

**Photographs live in a private Vercel Blob store and are deleted after a month.** Private
is Paul's decision of 18/11/2026 and it is the reason none of this looks like ordinary image
hosting. A public store answers its own URLs to anybody holding one, and what travels here
is a bank transfer screenshot at one end and the inside of a guest's bedroom at the other.
So no URL is ever handed out: the phone shrinks the photo before it is sent, the upload
answers with the blob's **pathname**, the comment carries that pathname, and the only thing
that can turn it back into bytes is `/api/cleaning/photo`, which checks the same two gates as
her schedule, or the admin session, before it streams one. There is no link to leak and
nothing with an expiry to keep fresh.

**The shrink aims at a weight, not at a quality.** Paul, 18/11/2026: compress them, the
quality does not matter, he does not want storage eaten. A fixed quality setting cannot
promise a size, because what a JPEG weighs depends on what is in it, and the heaviest thing
that travels here is the one with the most detail in it, a screenshot of a transfer slip. So
`src/lib/cleaning/shrink.ts` scales to a longest edge of 1280, encodes at quality 0.6,
weighs the result, and encodes again at 0.45 and then 0.35 until it is under
`PHOTO_TARGET_BYTES`, which is 150KB. Measured on three real property photographs of
2560x3523 and around 700KB each, that is 131KB, 91KB and 69KB, against 245KB, 174KB and
140KB under the longest edge of 1600 and the single quality of 0.75 it replaced: a little
under half, and a worst case that is now a number rather than a hope. `MAX_PHOTO_BYTES`
stays at 6MB and is nowhere near the target on purpose, because it is the backstop for a
browser whose shrink failed, and a failed shrink costing bandwidth is better than a refused
upload costing her the proof.

**A comment carries up to six photographs, shown as tiles**, which is Paul's instruction of
18/11/2026 after the first one landed: a finished house is a bedroom, a bathroom and a kitchen,
and sending it was a comment each. They are picked in one go, shrunk as they are picked and
uploaded one at a time, because six uploads at once on mobile data in somebody's house is six
that all slow down. Both ends of the thread render them through the same component,
`src/components/cleaning/photo-tiles.tsx`, as a three-wide grid of cropped squares with the
whole picture one tap away, so a thread full of evidence still scrolls like a conversation.

A comment stores `images`, a list. Comments written before that afternoon carry `image`, a
single pathname, and `photoList` reads both, which is why the first two photographs Paul sent
still render. Nothing migrates and nothing needs to: the old shape is read, never written.

The pathname is the boundary that replaced the URL check, and it is a stricter one. A
pathname has been to a phone and back and is handed to the store, so `isOurPhotoPath` accepts
only the shape this app writes, the prefix, a calendar date and a name, and the read route
puts the prefix on itself after the segments arrive, so a request cannot name a blob outside
`cleaning/` whatever else the store holds. `npm run test:cleaning-photos` is what proves it:
traversals, sibling prefixes, a second slash, an absolute URL, a null byte, each composed
exactly as the route composes what it is given. It compiles the modules it tests, so it is
the real functions under test and not a copy of the rule.

**The month is enforced three times and none of the three depends on another.** `ttlDays` on
the upload means the store deletes the blob on its own clock, which is the only mechanism
that still works if this app stops running. `/api/cron/cleaning-photos` runs daily, lists the
one prefix this app writes to, and deletes by what the store says rather than by what a
comment says, so a photo whose comment has already expired is still swept;
`scripts/check-cron.mjs` refuses a build whose `vercel.json` has lost that entry, because a
sweep that silently stops running looks exactly like one that is working. And the read route
refuses a blob older than the month even while the store still has it, so the rule is exact
rather than approximate in the hours between a photo turning thirty days old and either of
the other two noticing.

### Running it locally, without a live door code on this machine

The fixture is what `build_note.py --publish` writes, built from a payload whose codes and
phone numbers are invented. Both example files are in `scripts/`. From a checkout of
`agentsiam-consulting`, with `<fixture>` a directory outside both repositories:

```bash
python3 .claude/skills/cleaning-schedule/scripts/build_note.py \
  <website>/scripts/cleaning-fixture-payload.example.json \
  --previous <website>/scripts/cleaning-fixture-previous.example.md \
  --publish <fixture>/documents.json > /dev/null
```

**Two houses is two runs merged.** `scripts/cleaning-fixture-lotus.example.json` and
`scripts/cleaning-fixture-cosmos.example.json` are that pair: a `property` block in each and
`note_titles.<role>.all_houses` in both, because the per-house title is wrong on a screen
holding both houses. Build each with `--publish` to its own file, then merge them:

```bash
python3 .claude/skills/cleaning-schedule/scripts/publish_note.py   <fixture>/lotus.json <fixture>/cosmos.json --dry-run
```

Never drop `--dry-run` here. The fixtures use the real roster keys, `da` and `aun`, so
without it the script writes these invented schedules and codes into the store the live app
reads, over the ones Da and Aun open at work. Merge them into one local file instead, by
calling `documents_from` in that script. The pair is the only way to see the multi-property screens,
since one house publishes a document that deliberately does not mention houses at all, and
their jobs are arranged to collide on two days so that the day screen, the house marks and the
time ordering all have something to show.

Then set `CLEANING_LOCAL_PATH` to `<fixture>/documents.json` and `npm run dev`. The state the
app writes, device records, PINs and last-opened timestamps, lands in
`<fixture>/documents.state.json` beside it. The dates in the example payload are fixed, so move
them forward or the whole fixture renders as a schedule that has already happened. Sign in to
`/admin`, open `/admin/cleaning/team`, mint a link for one person and open it: that is the whole
flow, end to end, with nothing live anywhere near it.

## Known gaps

- **`/chiang-mai-for-remote-work` is English only and unreviewed (07/12/2026).** The Thai and
  Chinese wait for one R9 pass. Its visa paragraph uses only what the Royal Thai Embassy in
  Washington's DTV page states; stay per entry, extension length and the fee in baht are left
  off because no official page read gave them. Inbound links are the two journal articles,
  the remote-worker stay card on `/properties`, `llms.txt` and the sitemap; the homepage and `/house-for-rent-chiang-mai` do not link to it
  yet, because both are dictionary pages and the label needs all three languages.
- **The sales agent cannot yet follow up on LINE, WhatsApp or Messenger (03/12/2026).** A
  sales-support agent, separate from the Buzz agent Ariya, who stays on guests, is to read each
  owner's and renter's conversation and draft follow-ups. It sends nothing itself: Paul or Nils
  approves every message to a lead, on every channel, WhatsApp included, while Ariya's guest
  replies go out as before. The split is by agent rather than by contact, because the CRM keeps
  no phone number to tell a lead from a guest. It runs on connectors built here and in the
  bridge rather than bought: the website receives and stores each channel, and the bridge at
  `/Users/paulb/code/whatsapp-bridge` becomes the one connector both agents use.
  Email needs none of this, because the Zoho mailbox is already reachable from Claude. Built
  here: LINE receiving and sending, under "LINE messages for the sales agent", and the drafts
  and the screen they are sent from, under "Follow-ups the sales agent drafts", none of it
  switched on yet. Built in the bridge, not yet pointed at `/api/drafts`: read and draft tools
  for both channels, which keep their drafts on Paul's Mac until they are. Not built: the Buzz
  agent for sales support itself, whose configuration Ariya applies once Paul has read it; any
  WhatsApp template, so a lead silent for over 24 hours cannot be followed up on WhatsApp; and
  a Messenger receiver, where Meta allows a Page to answer only within 24 hours of the person's
  last message, or for up to 7 days by a person using the Human Agent tag once Meta has
  approved it. WhatsApp still waits on the number moving to the Cloud API app, in the entry on
  that number below.
- **Garden Pavilion and Thai Garden House are built and not shipped (03/12/2026).** Two
  enquiry-only S7 pages for one owner's garden compound in Don Kaeo, Mae Rim, on the branch
  `s7-don-kaeo-houses`. Three things hold them. The owner has not yet confirmed that the rent
  passes through AgentSiam, which the all-in price on Garden Pavilion depends on. The stairs and
  pool-fencing question is open in both houses' open-items files, so the pages make no claim
  either way. And the Thai and Chinese of their dictionary keys (`gp*`, `tgh*`, `donKaeo*`,
  `oneKingBed`, `oneQueenOneSofaBed`), and the Thai of the renter-paid line in `termsMessage` in
  `src/lib/admin/owner-delivery.ts`, have had no native read. The photographs are the owner's
  Airbnb frames at 2560px, taken with the owner's consent; frames Airbnb only held small were
  left out.
- **Guest reviews: the Thai and Chinese text of the review form, the request message and the
  review display was written without a native read (28/11/2026).** The form, the admin and
  publishing were run end to end on 28/11/2026 against a scratch copy of the document store in
  Playwright WebKit, iPhone 13 and desktop. Not yet tried: a review sent from production, which
  is the first write the site makes under `as-operations/`, and the mail notice, which needs
  SMTP or Resend and was not configured locally.
- ~~**Photographs cannot be uploaded in production, because there is no Blob store (18/11/2026).**~~
  Resolved the same day. The store is `agentsiam-cleaning-photos`, private, in `iad1`, linked
  to production, preview and development, and production was redeployed for it, because a
  variable added after a deployment is built never reaches that deployment. The whole path was
  then run against the real store: a photograph stored, read back byte for byte through the
  gated route's own reader, carrying an expiry 31 days out, a traversal refused, the sweep
  leaving it alone the same day and deleting it with the clock a month on, and the store left
  empty. Paul's first two photographs from `/admin/cleaning` landed at 09:50 UTC. What the
  rest of this entry said is kept below because it is still what a missing store looks like.
  `npx vercel storage status` lists `upstash-kv-chestnut-ribbon` and `agentsiam-whatsapp`, both
  Upstash for Redis, and `npx vercel env ls` carries no `BLOB_READ_WRITE_TOKEN`, so
  `photosConfigured()` is false on every environment. From a phone that looks like this: the
  camera button is there, the photo is picked and shrunk on the device, and the upload answers
  503 `unconfigured`, which the thread shows as a send that failed. In the logs it looks like
  this: `/api/cron/cleaning-photos` refuses once a day at 03:20 UTC saying
  `BLOB_READ_WRITE_TOKEN is not set`, which is the sweep declining to run rather than a sweep
  that broke. Words on a comment are unaffected and are the whole of what a thread carries
  today. The fix is creating a Blob store in the Vercel dashboard and connecting it to this
  project including development: the routes read that one variable and no code changes for it.
  The one thing still unproven is the one that needs a phone rather than a store: a
  photograph taken on an actual phone, through its own camera sheet, on mobile data in a
  house. That is the same gap as the service worker's below and it needs the same thing.
- ~~**The cleaning app cannot say how old a schedule is, in production (17/11/2026).**~~
  Resolved the same day in `agentsiam-consulting`, commit `af1a9e7`: `documents()` in
  `build_note.py` now puts `built_at` on every person's document as well as on the file, so
  what `publish_note.py` stores under each key carries it and the line renders from the store.
  It was worth finding because of how it hid: the local fixture is the whole file, so the line
  rendered in development and would have gone missing only in production, on the one screen
  that tells a cleaner whether what she is holding is current. Nothing in this repository
  changed for it; the app read `built_at` off the document already.
- ~~**No document carries `day_words` yet, so a moved day has no Thai date until one does
  (20/11/2026).**~~ Resolved by 24/11/2026: `build_note.py` writes them since commit `f28798e`
  in `agentsiam-consulting`, and every document in the store, built that day, carries them.
  What follows is what a document without them does. The app composes the day from the seven weekday words and twelve month words
  a document publishes, and checks them against that document's own labels first. Nothing
  publishes them: `build_note.py` in `/Users/paulb/code/agentsiam/agentsiam-consulting` holds
  the tables in `L10N["th"]`, Monday first and 1 to 12, and has to write them into each
  document beside `day_label`, after which a schedule run fills them in. Until then a clean
  moved to another day reads as the hour alone unless Paul types the day himself in the box on
  the admin screen, and words he types are never checked against the date. A clean moved to
  another hour on the same day is unaffected throughout, because the label it was published
  with is still true.
- **The accept flow cannot say what moved or why (18/11/2026).** A clean that has moved reaches
  her as something to accept, which is the half the app can do alone, and the card says nothing
  about where it moved from or why it moved, which Paul asked for in the same breath. Both need
  the skill: `history_diff.py` already words the move as finished text, `ย้ายจาก{frm} ไป{to}`, but
  it words it into the block at the foot of the Note rather than onto the visit, so the app has
  no per-visit field to render. The reason exists nowhere at all and is a habit as much as a
  field: four values and an optional line, chosen when a clean is moved. Until both land, a moved
  clean and a new one look the same on the card.
- ~~**The run publishes no houses, so no row can name one (19/11/2026).**~~ Resolved by
  24/11/2026: every document in the store, built that day, names one house and every visit in it
  names its house. What follows is what the app did without one. The app draws a house
  on every row that has one, as a name and a shape, and production publishes documents whose
  `properties` list is empty and whose every visit has a null property: the house exists in that
  document only inside the queue title the skill wrote. The app falls back to printing that title
  under the heading on her first screen and on the new-work screen, so the house is at least on
  the screen, and that is all it can do. **The fix is one `property` block in the payload** and a
  re-run, which is a change in `/Users/paulb/code/agentsiam/agentsiam-consulting`. Two things
  follow when it lands: every row gets its own house, and **every slug changes**, because a slug
  is the date, the hour and the house, so every clean is asked for again once and every comment
  thread opened before it stays under the old slug.
- ~~**A backup cleaner cannot be reached at all until the run publishes her (19/11/2026).**~~
  Resolved by 24/11/2026: since commit `ff78949` in `agentsiam-consulting` the run publishes a
  document for every roster member, and the backup's is in the store with no visits in it. ป้า is
  on the roster as the backup, with no place in the rota and her work given to her by hand. The
  skill builds a document per roster member **who appears in a job**, so a person with no jobs
  gets no document, and without one she cannot be enrolled, cannot be given a PIN, does not
  appear in the admin at all and cannot receive a moved clean, because a moved clean is merged
  into a published document. **The fix is in the skill**: publish a document for every roster
  member, with no visits in it where there are none. It has to carry her access blocks, or the
  first clean given to her arrives with no door code, since the app will not copy a colleague's
  codes across. That is a change in
  `/Users/paulb/code/agentsiam/agentsiam-consulting/.claude/skills/cleaning-schedule/`, in
  `documents()`, which skips a roster member whose `parts` are empty.
- **A map link is a Google search, not a share link (19/11/2026).** The job screen opens whatever
  `map` the document carries, and the property file carries a `maps.google.com/search?query=` URL
  built from the address text, which drops the pin wherever the search lands. Paul, 19/11/2026:
  it has to be a real Google location share link. That is one value per house in the property's
  own file in the document store, and it needs the two links from him.
- **The schedule itself is published in one language (18/11/2026).** The switch and
  `src/lib/cleaning/english.ts` between them put the app's words, the job lines, the day
  headings and the headings over the blocks into English. What stays Thai on an English phone is
  every sentence the skill wrote: the names and roles inside the contact block, the words beside
  each door code, the change lines at the foot, and anything true of one clean. None of it can be
  composed from structure and none of it may be parsed out of a finished line, so the fix is the
  skill publishing a document per language rather than per person, which is a change in
  `/Users/paulb/code/agentsiam/agentsiam-consulting` and not here. Nobody on the team reads
  English today, so this is Paul's own screen in practice.
- **The LINE Note and the app now disagree, on purpose (18/11/2026).** Until today they were two
  renderings of one run and could not differ. Two things this evening broke that, both at Paul's
  instruction: a clean somebody turns down leaves her screens, and a clean he moves to another
  cleaner leaves the first one's screens and appears on the second one's. The skill knows about
  neither, so the Note from the last run still lists a clean she declined under her name, and
  still names her against a clean somebody else now has. **The fix is the skill reading
  `cleaning:accept:<person>` and `cleaning:assign` at build time**, which is the first thing to
  flow back from the app to the skill, and it is a change in
  `/Users/paulb/code/agentsiam/agentsiam-consulting`. Until it lands, the app is right about who
  is doing what and the Note is right about what the schedule run decided, and the team reads the
  app.
- **A decline cannot be undone from her phone (18/11/2026).** The job screen let her take one
  back for a few hours and no longer can, because the clean is gone from her screens before she
  can reach it. A mis-tap on the cross is a message to Paul, who gives it back to her from the
  admin by moving it to her, or by leaving it where the skill put it.
- ~~**Reassigning a clean is a file edit and a re-run (18/11/2026).**~~ Resolved the same day.
  `/admin/cleaning` moves a declined clean to another cleaner, the app applies it over the
  published documents on every render, and the move survives later runs. What it does not change
  is the Note or the next run, per the gap above: the skill still publishes that clean to the
  person its file names, and it is the record in the store that keeps the clean where Paul put
  it. **A cleaner who has no published document of her own cannot receive one**, because a moved
  clean is merged into a document and there is nothing to merge it into; the admin refuses that
  move rather than losing the clean.
- ~~**Three controls on the cleaning screens have no name a screen reader can say (06/12/2026).**~~
  Resolved 06/12/2026: the two tabs, the camera button and the cross on a picked photo are named
  from `src/lib/cleaning/strings.ts`, in Thai Codex wrote at Paul's direction and no Thai speaker
  has read. What follows is what the gap was. The list and calendar tabs are icons alone, and the
  camera button is named with the message box's placeholder. Naming them needs Thai words Paul
  has reviewed.
- **A moved clean can land without a door code (18/11/2026).** Codes are per person and per
  house: they live in the access block of each person's own document, so a clean moved to
  somebody who has none for that house arrives with no code behind it. The admin warns before
  the move, off the `own_code` field on that block, and nothing else happens: the app will not
  copy a colleague's code across, because per-person codes exist so that a lost phone costs one
  lock slot. Fixing it properly is her own code reaching that house, which is a line in the
  codes file and a re-run. **What the warning cannot tell you is whether that code is programmed
  into that lock.** The roster holds one code per person for the whole portfolio, so a second
  house she has never been given to reads the same as one she works at every week. The codes
  file has a "Live in lock" column the skill does not read; reading it is what would close that,
  and it is a change there rather than here.
- ~~**`/cleaning/codes/<slug>` is still mounted and nothing links to it (18/11/2026).**~~
  Resolved 06/12/2026: the page is deleted, and the worker clears any copy a phone saved from
  it when it activates and never saves one again. What follows is what the gap was. The codes
  moved onto the schedule and the job screen on 17/11/2026, fetched from `/api/cleaning/codes`
  with a deadline on the copy, and the page they replaced was left in the tree. It still answers
  behind the same cookie and PIN, renders the codes into the HTML rather than fetching them, and
  carries no keep-until header, so the service worker would save that copy with no deadline on
  it. Only one of the three could reach it, on her own phone, by typing a URL nothing has ever
  shown her. It should be deleted; it is left standing because deleting a route is a decision and
  it is not the one Paul asked for tonight.
- ~~**The cleaning app's Thai is mine and has had no native read (18/11/2026).**~~ Resolved
  the same day. A Thai speaker read every line and eleven came back corrected; they are in
  `src/lib/cleaning/strings.ts` exactly as they were given. Two of the corrections turned on
  how the app works rather than on Thai and were answered from the code: the enrolment link
  binds whichever phone opens it rather than being tied to one in advance, so it now asks her
  to open it on the phone she will use; and the marker on a changed visit compares the whole
  job line, a new per-clean note included, so it says the job details changed rather than
  naming the date and the time. The sheet that carries every slot, what it has to say and what
  it must not, now records what was read and what moved:
  `/Users/paulb/code/agentsiam/agentsiam-consulting/as-work/2026-11-16-cleaning-app-scope/thai-strings-to-write.txt`.
  **What is still unread is the nine strings added the same evening** for accepting and
  declining, the title at the top of her first screen among them: they are drafts of mine, they
  are on the sheet, and they want the next native read. **And the English table**, which is mine
  and was moved only where a correction moved the meaning; nobody on the team reads it, so it is
  the lesser half. **And a
  slot nobody has written still ships as silence rather than as English**: an unwritten string
  renders as nothing and takes its element with it, at Paul's instruction of 17/11/2026, so
  nothing in the running app says a sentence is missing. `npm run test:cleaning-strings` is
  what finds one, and the same run refuses a Latin letter in the Thai.
- ~~**The app reads a multi-property document the skill does not write yet (17/11/2026).**~~
  Resolved the same day in `agentsiam-consulting`, commit `b945243`. The payload names the
  house it is for, every visit carries it along with the date as a label of its own, access is
  a list of one block per house, and `publish_note.py` takes several of those files and merges
  them into one document per person. One run is still one house, because a Note names its
  house in its own title; the merge is what makes two runs one schedule. Nothing in this
  repository changed for it: the screens already read those fields, and a payload with no
  property block still publishes what it published yesterday, which is the single-house path
  production is on.
- **The cleaning app's service worker has never run in a real browser (17/11/2026).** Its
  logic is covered: `npm run test:cleaning-sw` drives `public/cleaning-sw.js` outside a browser
  with its globals stubbed and its clock movable, thirty cases, non-zero exit on any
  failure, and it proves the branching that matters. The API and the enrolment link pass
  through untouched whatever they answer, a schedule saved from a good load is served when
  fetch throws, a cold cache fails rather than inventing a page, a navigation coming back
  redirected to the no-access page wipes the cache, the PIN gate is served without being saved
  over her schedule, and a door code is saved only on the app's say-so, served with no network
  only while its deadline holds, and deleted rather than served once it has passed. Every one
  of those was watched to fail against a worker broken on purpose. So the caching and the
  offline fallback are no longer unproven. What is still unproven needs a browser: that one registers the script at all, that
  it installs, that it serves the saved copy after a real network failure rather than a thrown
  fetch in a harness, and the install prompt on either iOS or Android. The browser available
  while it was built refuses registration outright, for any script on any origin, returning
  `TypeError: Failed to register a ServiceWorker ... An unknown error occurred when fetching the
  script` while a HEAD for that same URL answers 200 with `application/javascript; charset=utf-8`,
  so the refusal is the browser and not the file. It needs one real phone, which on this project
  means production.

- ~~**The codes page does not actually answer `no-store`, and the browser cache claim above
  rests on it (17/11/2026).**~~ Resolved 06/12/2026 by deleting the page. The codes come from
  `/api/cleaning/codes`, a route handler, which sets `no-store` itself; what production
  answers for it has not been read. What follows is what the gap was. `src/proxy.ts` sets `Cache-Control: no-store, must-revalidate`
  on `/cleaning/codes`, and what the page answers is `Cache-Control: no-cache,
  must-revalidate`. Observed against the dev server on this tree, with a live device cookie
  and PIN cookie, by reading the response headers directly; Next's own header for a dynamic
  render wins over the one the proxy sets. The difference is not cosmetic: `no-store` means a
  cache may not keep the response at all, and `no-cache` means it may keep it as long as it
  revalidates before reusing it, so a door code may be sitting in the browser's own HTTP
  cache on disk, which is the one place the design says it must not be. The service worker's
  copy is unaffected and is still the only copy this app can reach, delete or put a deadline
  on. Unverified in production: whether a production build answers the same way was not
  checked, and it is worth the first real deploy looking at before anything else. The fix, if
  it is needed, is not in the proxy, because a header set there is what is being overridden.

- ~~**The CRM admin has never saved to GitHub (11/11/2026).**~~ Resolved 13/11/2026 by the
  first real save. Paul added a candidate to `G-0003` from the live domain and it landed as
  two commits in `agentsiam-consulting` at 08:56, authored `agentsiam <hi@agentsiam.com>`:
  `9770951` for the pool row the candidate needed, then `ab73168` for the shortlist itself.
  That is the token's Contents write, the contents API write with its `sha` check, and the
  candidate-to-pool link, all proven in production rather than against a local checkout. One
  thing in that path is still untried: the three-attempt conflict retry only fires when a file
  changes between the read and the write, and nothing has contrived that. A save that changes
  nothing is refused from 13/11/2026 with "Nothing was changed, so nothing was saved". Until
  then it answered 200 having written nothing, because the form posts only the fields it
  changed and `updateCsv` declines a write that would produce the same bytes, so it left
  exactly the absence a token without Contents write leaves and the screen called it a save.
- ~~**Nils cannot open a preview deployment (12/11/2026).**~~ Resolved 12/11/2026 by going to
  production rather than by giving him an account. Deployment Protection on the Vercel project
  is SSO on every deployment except custom domains, with no password protection and no bypass,
  and the team has two members: `agentsiam` and the PunProfile bot `punprofilecareer-droid`.
  Nils holds neither, so no preview URL can reach him. The live domain is the one surface that
  does not ask, which is why the admin went to `main` without a preview review.
- ~~**Both production passphrases were wrong on the first attempt (12/11/2026).**~~
  Resolved 12/11/2026 by overwriting both from the command line and by trimming whitespace
  at both ends of the comparison in `src/lib/admin/session.ts`, so a value carrying a
  newline, or a phone keyboard's trailing space, can no longer shut anyone out. Sign-in on
  the live domain works, which is the proof this entry was waiting for. Why the first pair
  failed cannot be established and never will be: both variables are Sensitive, so nothing
  can read back what they held. The two were created at 15:23 and the live deployment at
  16:01, so it was built with them, and the live `/api/admin/session` answered 401 rather
  than 503, which means it read non-empty values that simply did not match the strings
  handed over. A trailing newline and a stale pair from an earlier round both fit everything
  observed. The lesson is the one now in the setup section: Sensitive buys secrecy at the
  price of ever diagnosing it.
- ~~**The GitHub token's expiry is not written down (12/11/2026).**~~ Resolved 13/11/2026:
  the token carries no expiry, on Paul's word. So the admin will not stop on a date nobody is
  watching, and the entry closes rather than waiting for one. What it leaves standing is in
  the setup section above, not here: a token that never expires is only ever revoked by hand,
  so the day a laptop or a Vercel account is in doubt, revoking it at GitHub is a step
  somebody has to remember. If it is ever replaced rather than revoked, the command and the
  redeploy are under "Setting it up on Vercel", because a Vercel variable binds when a
  deployment is created.
- **The site delivers nothing to a property owner by itself (22/11/2026).** Stage 1 of owner
  delivery is a person sending by hand: the "Ask pool owners" panel on each guest lead in the
  admin matches the pool, writes the owner message in Thai or English, and records `asked_on`
  and `g2_terms_agreed`; the renter's details are offered only after the owner accepts the terms
  and the renter consented. Design: `as-work/2026-11-22-owner-delivery/` in the consulting repo.
  Open: the Thai owner messages have had no native read; there is no introduction terms document
  for an owner to accept; and stage 2, sending through the LINE Official Account `@555ampnu`,
  needs each owner to add the account first so the `userId` from that follow event can be stored
  on their owner lead, plus a one-time code to the renter before anything is forwarded. The
  follow is recorded and its `userId` emailed, and a person pastes it into the owner lead's LINE
  user ID (see "LINE messages for the sales agent"); the one-time code does not exist. A form
  lead's owner messages follow its row where a person has changed
  the dates, nights, guests, area or budget since the form wrote them; the bedroom minimum, pets,
  smoking and must-haves still come from the enquiry record as sent, which the admin cannot
  edit.
- **A spam submission now reaches the document store, not just a mailbox (14/11/2026).** The
  protection is still what it was for a mailbox: one honeypot field and six submissions per ten
  minutes per address, in module scope on a serverless platform, so one bucket per warm instance.
  A bot that gets past both now leaves a lead row and an inquiry file, which in production is two
  commits in `agentsiam-consulting`. That is cheap to undo and noisy to live with, and it gets
  worse the day an inquiry is forwarded to an owner's phone on a metered channel. The normal
  answer is a one-time code to the renter's email or phone before anything is forwarded, and
  nothing like it exists here.
- ~~**Two guest leads carrying the same person and the same dates make two records.**~~
  Resolved 22/11/2026: a request sharing an email address, phone or WhatsApp number, or LINE ID
  with a request from the last 90 days is flagged "Repeat of G-####" in its `requirements` cell,
  its inquiry record and the email, and is still recorded. Matching uses keyed fingerprints
  (`src/lib/lead-match.ts`) and needs `LEAD_MATCH_KEY` set; without it the email says the check
  did not run. Leads recorded before it shipped carry no fingerprint and never match. The Email
  and LINE ID fields of the rows are compared as well, without the key, so a row whose record did
  not save is still found.
- **The Thai and Chinese of the request form have had no native read (14/11/2026).** Sixty keys,
  the `sr*` block in the three dictionaries: the four contact channels, the date flexibility, the
  guest split, the budget unit and currency, the eight must-haves, the four questions behind the
  disclosure, the consent sentence and its explanation, and the confirmation body. Written in one
  scripted pass per R9 and rendered at 375px in both languages with no truncation and no
  horizontal scroll, which is a layout check and not a language one. The consent sentence is the
  one to read hardest, because it is the string stored on the record as evidence of what the
  renter agreed to.
- **The privacy policy does not describe what the request form now collects (14/11/2026).** Its
  "What we collect, and why" section has an `Enquiries` paragraph written for the contact form,
  naming the name, the email address, a phone or LINE handle, a property type, a neighbourhood
  and the message. The renter request form now also collects a budget with its unit, a date
  flexibility, the number of adults and children **and the children's ages**, eight must-haves,
  pets, smoking, who is coming, whether they will have a vehicle and the language to answer in.
  The children's ages are worth their own look: the same policy says the site is not directed at
  children and that we do not knowingly collect their personal information. Nothing was changed
  there, because the paragraph and the recipient list the owner delivery needs are one edit to a
  page that has to be legally exact, and that is Paul's call rather than a side effect of a form.
  **Drafted 21/11/2026 on Paul's instruction, not signed off and not read by counsel:** a
  "Requests for a place to stay" paragraph naming every field, the children's ages with their
  purpose, and the owner introduction as the consent box words it; and two recipients under
  "Who else sees it", the GitHub repository that holds the enquiry records and an owner where
  the box is ticked. The GitHub line is true of the contact form too, which never named it.
- **Bugs the CRM stress test found and left (06/12/2026).** Each was seen and not fixed:
  - Two saves of the same new house name at once can both add a pool row, because nothing locks
    across the pool and shortlist files.
  - A hand-entered lead's dates and guests reach the owner message as the row has them, notes
    in brackets included.
  - History lines are dated YYYY-MM-DD by the admin and DD/MM/YYYY by hand. Which one the CRM
    keeps is a question for whoever owns its format.
  - The readers take a Buddhist-era year, so 2569-11-02 is read as a day 543 years ahead. Only
    the save refuses a year outside 2000 to 2100.
  - A file over 1 MB is still written through the GitHub contents API, untried at that size.
  - The pool photo route answers a store that cannot be read with 404 "No such photo.", and the
    candidate and owner-delivery saves answer a leads file that cannot be read with 500.
  - A duplicate ID is answered 400 by the admin and 409 by the agent API.
  - Any change to guest reviews rewrites `guest-reviews.json` in the writer's own layout.
  - `normalisedName` folds neither accents nor Thai digits, so "Café" and "Cafe" are two houses.
  - A house kept out by a rate that cannot be read shows that reason nowhere on the lead page.
  - HEIC photographs do not show in Chrome or Firefox.
  - The one-off `scripts/link-shortlists-to-pool.mjs` still writes a candidate's facts over the
    pool row: give it `poolChanges` before it is run again.
  - In the cleaning app, `POST /api/cleaning/seen` takes the device cookie without the PIN, and
    writes only her own ledger and seen state; a failed photo upload counts towards the hourly
    limit; her comment route takes a comment on a clean she declined, though no screen offers
    one; and a move row written before 06/12/2026, keyed by the slug alone, can still put two
    parts of one job on one schedule, which a new move cannot.
  - The cleaning store's lock waits five seconds at most, so many writers to one record over a
    slow store are told to try again. Seen in the harness, not measured in production.
- ~~**The lead list reads every shortlist file on every page load.**~~ Resolved 13/12/2026, at
  14 guest leads and 4 shortlist files: it asked GitHub for one shortlist per lead in view,
  most answered 404. `readShortlists` in `src/lib/admin/store.ts` now lists the folder
  once and reads only the files that exist. Nothing is cached.
- ~~**`renter-leads.csv` has no `notes` and no `history` column.**~~ Resolved: it has carried
  `history` since 07/12/2026 and the admin reads and adds to it, and the CRM README asks a
  guest lead for no `notes`, the requirement living in `requirements`. **The consent answer
  still rides in `requirements`**, as the clause "Consent to pass this to a property owner or
  their co-host: yes" or "no", and as a field in `inquiries/G-####.json`. A column of its own is
  a header change to `renter-leads.csv` in the document store.
- **The owner copy pass, and its unreviewed Thai and Chinese (10/11/2026).** The pass that took
  the stated management fee off the site and removed the claims a one-house portfolio cannot
  support was written on 06/11/2026 in all three languages, and both of its commits say the Thai
  and Chinese need a native read. They have not had one, so the English is the reviewed half and
  the other two are not. What it changed: the hero leads on the core claim, the fee answer names
  no percentage, per decisions 55 and 79 in the consulting repo's decisions log, and "most owners
  take two or three", "most owners have never been told" and "the service most owners come for"
  are gone. The first of those also survived in `mgmt2ServicesIntro`, which is the copy a reader
  actually sees on `/management/phuket` and `/management/bangkok`, and was removed separately.
  One claim of the same class is still standing on purpose: `hwExtra5Body` says most owners'
  photographs were taken to remember a room rather than to let it. That is a claim about amateur
  photography rather than about AgentSiam's owners, so it wants a decision rather than a deletion.

- **The two editorial outlets, and what is unreviewed in them (09/11/2026).**
  `/journal` (Journal of Chiang Mai, guests) and `/host-newsletter` (Chiang Mai Host Newsletter,
  owners) publish editorial prose from `src/lib/editorial.ts` rather than the dictionaries; that
  file carries the full reasoning and the chrome/editorial split. Both are published in all three
  languages. The ordering in `publishedIn` differs and is not cosmetic: the guest journal leads
  with English because it was written in English, the owner outlet leads with Thai because it was
  written in Thai and because Paul set the owner audience on 09/11/2026 as Thai, then English, then
  Chinese, largest to smallest. The sitemap, the hreflang set and the canonical all read it.
  Two things are open. A review came back on 09/11/2026 and was applied as one scripted patch:
  it found four of the five published occupancy figures in the owner article stale, and every
  figure in that table was then re-read off the provider's own page before it shipped. **Whether
  that review was a native read is not established, so the Thai and Chinese have no confirmed
  native sign-off.** The review file is
  `as-work/copy/2026-11-09-editorial-copy-review/copy-review.md` in agentsiam-consulting, 135 strings
  regenerated from the live module after the patch, with a `PB:` line under each, and its README
  records which of the reviewer's changes were not taken. The owner article is the
  one to read hardest: it was written in Thai as primary copy, so there is no English original
  behind it to check it against. The licence page, `/how-it-works`,
  `/house-for-rent-chiang-mai` and four neighbourhood pages each link to one article through
  `src/components/article-link.tsx`, which takes its words from the article's own headline. And **the
  owner outlet is called a newsletter while no list, no signup and no sending path exists**; the
  index says so in its standfirst rather than implying one, but the name still promises a cadence
  that nothing delivers. Either an email capture is built or the name is reconsidered.
  ~~The capture half of that last point was resolved on 15/11/2026~~: both indexes carry a one-field
  sign-up through `POST /api/subscribe`, and the host standfirst no longer says there is no mailing
  list, because there now is one. **What is still open is everything after the capture**, and it is
  listed separately below rather than left inside this entry. The same change closes the outward
  half of the routing gap above: each index now carries a rail of the pages on this site that
  belong beside it. The inward half, links from `/short-term-rental-licence-chiang-mai`,
  `/house-for-rent-chiang-mai` and the neighbourhood pages back into the outlets, is still open.

- **The newsletter list is a mailbox, and the promise on the page is kept by hand (15/11/2026).**
  `POST /api/subscribe` mails each sign-up to the enquiry address and that mail is the whole record:
  there is no list, no provider, no scheduled send and no record of who has already been written to.
  The consent line on the form promises one email when something new is published, so until a
  sending path exists a person keeps that promise, and a reader who signed up in November and hears
  nothing in March has been told something untrue by this site. Three things come with a real
  sending path and none of them is built: double opt-in, an unsubscribe link, and a suppression
  list. Unsubscribing today is replying to an issue, which works only because a person reads the
  mailbox. Resend is verified for this domain (`DNS-EMAIL-RUNBOOK.md`), so it could carry an issue
  once those three exist.
- **The privacy policy's newsletter paragraph is drafted and not signed off (15/11/2026).**
  Written the same day on Paul's instruction, after the gap was raised: a paragraph under "What we
  collect, and why" naming the address, which hub it came from and the language read in, the single
  purpose, and consent withdrawn by replying; a sentence under "How long we keep it"; and
  `PRIVACY_UPDATED` moved to 2026-11-15, which the policy's own "Changes" section promises. **It has
  not been read by counsel and Paul has not signed it off.** Three claims in it are true only while
  the list stays a mailbox: that no mailing-list provider holds the address, that it is not used to
  market the services, and that replying is how consent is withdrawn. The day a sending provider is
  chosen, that paragraph changes and "Who else sees it" gains a bullet naming the provider. No
  recipient bullet was added now, because the sign-up goes out through the transactional email and
  mailbox providers the first bullet already names. What this entry does **not** cover is the
  renter request form's own gap, two entries above: that one is still open and the two were not
  written in one pass after all.
- **The hub chrome's Thai and Chinese have had no native read (15/11/2026).** Forty-five keys, the
  `hub*` and `sub*` blocks in the three dictionaries: the masthead facts, the reading-time label,
  the three "How this is written" lines, the six rail cards, and the whole of the sign-up form
  including its consent sentence and its confirmation. Written in one scripted pass per R9 and
  rendered at 375px in Thai and Chinese with no truncation and no horizontal scroll, which is a
  layout check and not a language one. The consent sentence is the one to read hardest, for the
  same reason the request form's is: it is the promise the reader agrees to. Register was split
  where it had to be, `subBodyJournal` taking คุณ and `subBodyHost` taking ท่าน, and every key
  shared by the two outlets is written without a pronoun in Thai. That split is the thing a native
  read is most likely to find fault with.
- **The reading time is calibrated, not measured (15/11/2026).** `readingMinutes` in
  `src/lib/editorial.ts` counts English in words at 225 a minute and Thai and Chinese in characters
  at 1,000 and 400. The three rates were set so the three versions of one piece report roughly the
  same length, which is the only check available: the same article now shows 8, 8 and 7 minutes.
  Thai shipped at 350 a minute for an hour on 15/11/2026 and announced a 24-minute read against the
  English page's 8. If a piece is ever published in one language and not translated, that check is
  gone and the rate behind its number is a guess.

- ~~**The homepage hero's desktop scrim no longer carries the standfirst (15/11/2026).**~~
  Resolved 15/11/2026 by rebuilding that scrim on px stops instead of percentages. The lantern
  photograph replaced the Lotus House living room in the hero the same day, and the horizontal
  scrim at 900px and up had been tuned over a flat white wall. Against a night frame the
  standfirst measured 3.4 to 1 at 900, 3.3 at 1024, 4.4 at 1152 and 4.4 at 1440 against the 4.5
  WCAG AA asks for body text, per glyph on the running site, with about 3 percent of its own
  pixels under the line at the two narrow widths. It was worst at 1024, not at 1440, because the
  text column is a fixed width, 48px of padding plus at most 470 for the standfirst, while the
  panel grows with the viewport: the narrower the panel, the further along the gradient's falloff
  the copy's right end sits. Raising the percentage stops cleared the numbers and emptied the
  picture, since 0.50 at the 58 percent stop lands on the temple at 1440 and leaves a near-black
  panel. The stops are now `0.88 0px, 0.84 300px, 0.72 520px, 0.10 800px, 0.06 100%`, which holds
  the ink over the text column at every width and spends it by 800px. Per glyph the standfirst
  now measures 8.5 at 900, 7.6 at 1024, 7.7 at 1152, 6.3 at 1440 and 8.2 at 1920, the headline
  5.1 at worst against its 3.0, and the right of the frame carries less ink than the percentage
  scrim ever gave it. A percentage gradient behind a fixed-width text column is the shape of this
  bug.

- **Channel strip shows symbols, not wordmarks (owner-page-s3-1106, 06/11/2026).**
  `src/components/channel-marquee.tsx` uses Simple Icons symbols beside each name, and Agoda and
  Vrbo have no symbol at all. Paul decided the official wordmarks replace them, sourced from each
  platform's own brand or press page with its usage terms checked (decision 84 in the consulting
  repo). Not yet sourced.
- **Left behind by the renter homepage (homepage-renter branch, 03/11/2026).**
  `src/components/hero-search.tsx` is no longer rendered anywhere. The fork, owner-band and
  service-card keys the homepage used (`guestPanelTitle`, `guestPanelBody`, `ownerPanelTitle`,
  `forGuests`, `ownerBandSub`, `ownerBandFoot`, `closingOwner`) are orphaned in all three
  dictionaries; `guestPanelBody` still carries the "local number that answers" promise, so it
  must not be reused while no number is published. The homepage review is shown as stored in
  `src/lib/property.ts`, which is itself cut off with an ellipsis: the full text is not on file.
- **Homepage Chinese strings unreviewed.** The renter homepage keys (`heroEyebrow`, `heroTitleA`,
  `heroTitleB`, `heroSub`, the eight `homeChoice*` keys, `metaHomeTitle`, `metaHomeDesc`) and
  `metaHowTitle` in `zh.ts` have had no native read. Thai approved by Paul 03/11/2026.

- **WhatsApp guest messages are a second store beside Beds24.** `/api/whatsapp/webhook`
  receives Meta's WhatsApp Cloud API webhook and keeps messages in Upstash Redis
  (`src/lib/whatsapp-store.ts`); `/api/whatsapp/messages` is the bridge's read and record
  endpoint, behind `WA_BRIDGE_SECRET`. The bridge itself is outside this repo, at
  `/Users/paulb/code/whatsapp-bridge`. ~~Open: the privacy policy does not yet say guest
  WhatsApp messages are stored with Upstash, and nothing expires old conversations beyond the
  500-message cap per guest.~~ Both closed 13/11/2026 in `52e096c`: the policy carries a
  WhatsApp paragraph naming Upstash and Singapore, a line for Upstash under "Who else sees
  it" and a retention sentence, and `RETENTION_SECONDS` in `src/lib/whatsapp-store.ts`
  expires a conversation 365 days after its most recent message, which is the twelve months
  the policy promises, and prunes the index on the read path. Checked on the live site in all
  three languages 16/11/2026.
- ~~No photography yet.~~ Resolved. Real Lotus House photography landed 15/08/2026. As of
  24/08/2026 the published set is 46 Lotus House frames across seven rooms, plus five team
  portraits. Three carport shots are held back in `_excluded/` for showing the house number.
  The old generic stock library stays removed, per the design system's "no stock, no fake
  mockups" rule.
- ~~**No `src/photos/team/team-on-site.jpg`.**~~ Resolved. The homepage fork panel asks for
  `team-group-portrait` instead, and `src/photos/team/agentsiam-team-group-portrait.jpg` exists,
  so the panels render photographs rather than flat brand fills.
- ~~No icon set.~~ Resolved 06/09/2026. `src/components/icon.tsx` is the set: the four route
  glyphs moved there out of `how-it-works/page.tsx` when the property page wanted amenity
  icons, and it now carries 26. The spec is in that file's header and is the one Paul
  authorised on 25/08/2026: stroke only, `currentColor`, 24x24, always in a chip, chip
  `aria-hidden`, literal rather than metaphorical. `design-guardrails.md` in the consulting
  repo still says the design system carries no icons and is stale on this point.
- ~~**No phone number or LINE ID published.**~~ Out of date, found 21/11/2026. The LINE
  Official Account is linked from the footer since 15/11/2026 (`b2879f5`, `LineFooterLink`),
  and the business line `CONTACT_TELEPHONE` is in the `LocalBusiness` node since 01/11/2026
  (`80f051e`). Still true: no phone number is printed on any page, and name, address and email
  have to match the Google Business Profile character for character.
- ~~The company address in the footer is the Bangkok registered office.~~ Resolved
  06/09/2026 on Paul's instruction: the registered office is and always was Chiang Mai, and
  the Bangkok block was simply wrong. `POSTAL_ADDRESS` now reads 42 Soi 1, Wiang Ping Road,
  Chang Khlan, Chiang Mai 50100, which is the DBD record mirrored in the consulting repo's
  `as-context/00-company/company-identity.md`. The footer's "where we work" line went with
  it, because the mismatch it existed to explain no longer exists, and `footWhereWeWork` was
  deleted from all three dictionaries. `organizationSchema()` became
  `["LocalBusiness", "Organization"]` in the same change: the type local search actually
  reads, honest only now that the address points at the right city.
  **Two things follow and neither is done.** The Google Business Profile still carries the
  old address and has to be corrected to match this one character for character, or the two
  records compete. And the registered office is the Lotus House building, so the property's
  street address is now published on every page rather than released at booking
  confirmation. That is a deliberate trade, written up in `src/lib/site.ts`.
- **The `LocalBusiness` node has no `geo`, `openingHours` or `sameAs`.** (`telephone` is set,
  see the entry above.) Each is
  a one-line addition on the day it has a verified value. `geo` and `openingHours` are the two
  a LocalBusiness rich result most wants. ~~`logo` is also absent.~~ Set 12/09/2026:
  `public/agentsiam-logo.jpg`, wired into `organizationSchema()`, copied from the consulting
  repo's brand assets, which stay the source.
- ~~**No cancellation policy exists anywhere on the site.**~~ Resolved 02/11/2026: windows
  30 / 7 / 50% and a THB 1,000 rebooking fee, with a line that terms stated in a booking
  confirmation take precedence. Wording in the `cx*` dictionary keys, version in
  `src/lib/cancellation-policy.ts`. Shown in full with a checkbox before the nights are held,
  required by `/api/booking/checkout`, stored on the Stripe PaymentIntent metadata and the
  Beds24 booking notes, sent in the guest confirmation email from the Stripe webhook, and on
  `/terms-and-conditions` in English. Still open from the draft's section 4: deposit versus
  full prepayment, Direct Sale Act s.33, and Booking.com rate parity.
- **The paid-booking half of the cancellation flow is untested end to end.** Checked live
  02/11/2026: terms box and checkbox gate on the pay path. Not yet seen: the "You accepted"
  panel on the payment step and the guest confirmation email from the Stripe webhook. Paul
  chose to verify on the first real paid booking rather than a preview test: the host email
  for that booking should show a "Cancellation terms" row with a version, and the guest
  should receive the confirmation. If the guest email is missing, check the Vercel logs for
  `guest not emailed`.
- **The live chat is built and switched off.** `src/components/crisp-chat.tsx` renders
  nothing until `NEXT_PUBLIC_CRISP_WEBSITE_ID` is set, which needs a Crisp account that does
  not exist yet. Two things have to be true before it is set: Total Privacy Mode enabled in
  the Crisp dashboard, or the site needs the cookie banner it has never needed, and the
  desktop app installed on the laptop that answers. Setting the variable also turns on
  `privacyChatCookie` in the privacy policy and shifts the WhatsApp launcher up to
  `bottom-24` so the two floating buttons do not collide. `.env.example` carries the full
  warning.
- **Nobody has confirmed the LINE account receives anything (15/11/2026).** `LINE_BASIC_ID` in
  `src/lib/site.ts` is `@555ampnu`, published by the footer link and by the add-us panel under
  the two forms that carry a real enquiry, contact and renter request, once they are sent. The
  panel serves the account's own QR from `public/line-qr.png`. The newsletter signup carries
  neither, deliberately: an email address is not an enquiry, so LINE follows a requirement or
  it does not follow at all. Verified live: the footer link is on the English, Thai and Chinese
  pages and the QR answers 200, and the ID and the QR are the same account, proven by opening
  the add-friend link and comparing the QR LINE itself serves for it. Not verified: that a
  message sent to the account reaches anybody, and the panel on the live site, which needs a
  real submission to see. `page.line.me/555ampnu` returns no public profile, so the account is
  either not searchable in LINE or not finished, and a channel nobody can find by name is half
  a channel. The Thai and Chinese of the five `line*` strings have had no native read.
- **Google Analytics 4 has two parts still unreviewed.** It runs only while
  `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set in Vercel: `src/components/analytics-consent.tsx`
  loads it on page view outside the EEA, UK and Switzerland and asks first inside them, and
  the privacy policy's GA paragraphs and on/off switch render only while the variable is set.
  The property is agentsiam.com, on Thailand time and Thai baht; its data retention (14 months
  event, 14 months user) is what the privacy policy states, so a change there is a change to
  the policy. **Exercised 20/09/2026**, write-up in the consulting repo at
  `as-work/2026-09-20-website-pre-merge-checks/findings.md`.

  ~~Whether a visitor outside Europe loads gtag correctly cannot be exercised locally
  because the country header only exists on Vercel.~~ It can. `x-vercel-ip-country` is a
  request header, so `/api/consent-region` was driven locally with it set: no header, `TH`,
  `US`, `DE`, `GB`, `CH`, `RE`, `AX` and a lowercase `th` all answered correctly, and a
  missing header answers "ask". Pressing Accept in the browser then loaded gtag at the right
  id with `ad_storage`, `ad_user_data` and `ad_personalization` denied in the Consent Mode
  default, which is the same code path a non-European visitor takes. ~~What is still untested
  off Vercel is only whether Vercel sets the header at all; if it stops, the site over-asks
  rather than over-tracks. Worth one look in the Network tab on the first production deploy
  anyway.~~ Checked on the live site 26/10/2026 and all of it holds: a Thai visitor gets
  `{"required":false}` and no banner, gtag loads at the live id, and a real `page_view`
  reaches Google with `gcs=G101`, meaning ads storage denied. Vercel also overwrites the
  header rather than trusting it, so a visitor cannot pick their own country: requests sent
  with `x-vercel-ip-country: DE` and `GB` from Thailand both still answered `false`. The
  route comes back `private, no-store` and uncached, so one visitor's answer is never served
  to another.

  The Thai and Chinese banner strings (`consentLabel`, `consentBody`, `consentAccept`,
  `consentDecline`) were read for accuracy and rendered at 375px in both languages: accurate,
  correct register against the strings around them, no truncation and no missing glyphs. That
  was a non-native read and it missed one thing: ~~the Chinese puts spaces around "Google
  Analytics" and "cookie", against the spacing convention the first copy review settled.~~
  Fixed 03/10/2026: both strings now close the spaces. The four values are still in the round
  two review brief in the consulting repo,
  `as-work/copy/2026-09-21-website-copy-review-delta/`, with 508 other values nobody native has read.

  ~~**One defect, reproduced, not fixed.** `analytics-consent.tsx` clears `_ga` cookies inside
  an effect that returns early when `window.gtag` is not a function, so a visitor carrying
  `_ga` cookies from an earlier session with no stored choice could press Decline and keep the
  cookies.~~ Fixed 03/10/2026: `clearAnalyticsCookies()` now runs on `denied` before the gtag
  check, and only the Consent Mode update sits behind it.

  ~~**Five outcome events are sent, all five are key events, and not one has ever fired.**~~
  Resolved 12/12/2026: six key events fired between 14/11 and 11/12/2026, and each matches a
  real submission in hi@agentsiam.com, four stay requests and two owner enquiries, with no test
  among them. What follows stays as the record of how the zero was read at the time.
  `src/lib/analytics.ts` is the only thing that speaks to gtag: `contact_form_sent` from the
  contact form, `stay_request_sent` from the monthly stay request on
  `/house-for-rent-chiang-mai`, and `booking_requested`, `booking_paid` and
  `booking_unconfirmed` from the booking panel's three terminal states. Each carries an
  event name and no parameters, so nothing a visitor typed, and no amount, reaches Google;
  that is what keeps the privacy policy's description of what Google receives true, and
  adding a parameter is a change to the policy. All five are starred as key events in the
  GA4 property under Admin, Data display, Events, checked there 03/11/2026.

  **The zero is real, not a wiring fault**, and it is the finding rather than the gap. Over
  06/10 to 03/11/2026 the property recorded 95 active users and 276 views and zero key
  events. Collection is working: `page_view`, `session_start`, `first_visit`, `scroll`,
  `click`, `user_engagement` and `form_start` all arrive from the agentsiam.com stream, and
  the deployed JavaScript on `/contact` contains `contact_form_sent`, checked by fetching
  the live chunk. `form_start` arriving without any completion is the shape of the problem:
  people reach a form and leave it. In the same window `/contact` took 6 views from 5
  people against 61 on `/lotushouse`, so most of the loss is before the form, not inside it.

  The contact path was exercised end to end with the POST stubbed in the browser, so no
  enquiry was sent: the event reached Google on Accept, and on Decline the form still
  submitted while no gtag, no `dataLayer`, no cookie and no request existed at all. The
  booking panel's three were not exercised, because reaching them means holding real nights
  in Beds24 or taking a real payment.
- ~~**No Search Console or Bing Webmaster property is verified.**~~ Google resolved
  31/10/2026. `https://agentsiam.com` is verified as a **URL prefix** property by the HTML
  tag method, and `sitemap.xml` is submitted. `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` is set
  in Vercel production, as a Config value rather than a Secret, since the token renders into
  the page. **Deleting that variable drops the tag on the next deploy and silently
  unverifies the property.** A Domain property for `agentsiam.com` also exists and is
  deliberately left unverified: it needs a DNS `TXT` record in a zone that still sits at Wix,
  and it is the better property to finish the day the zone moves, because it covers the apex,
  `www` and every subdomain at once.
  **Two things remain.** Verification by Google Analytics was tried first and cannot work here:
  `analytics-consent.tsx` decides client-side after the region check, so the HTML Google
  fetches carries no gtag and the attempt failed with "we could not find any Google Analytics
  tracking codes on the index page". That is the privacy design working, not a defect, but it
  rules the method out permanently. ~~And **Bing is still unverified**;
  `NEXT_PUBLIC_BING_SITE_VERIFICATION` is wired and unset, and Bing can import the verified
  Google property rather than being verified separately.~~ Checked 12/12/2026: Bing Webmaster
  Tools already holds `https://www.agentsiam.com/` as a verified site, with `sitemap.xml`
  submitted 02/11/2026 and last crawled successfully 10/12/2026. Search Console also holds a
  verified `https://www.agentsiam.com/` URL prefix property, and that is the one linked to the
  GA4 property on 12/12/2026, because `src/lib/site.ts` makes www canonical.
- **Bot traffic inflates GA4 from 02/12/2026.** About 2,300 of 2,683 views over 14/11 to
  11/12/2026 hit `/lotushouse/local-guide` as direct traffic from China (Shenzhen, Guangzhou,
  Zhuhai) and the US: one view per new user and zero engagement time. Real traffic in the same
  window is about 60 engaged users. Paul's call 12/12/2026: keep collecting, and read real
  traffic through the GA4 exploration "Real visitors (engaged sessions)", a session segment on
  the `user_engagement` event, rather than block at Vercel, because a firewall rule would risk
  real Chinese guests. Totals in the standard reports are unusable while it lasts.
  Property settings changed the same day, all in Google's admin rather than this repo: event
  data retention raised from 2 to 14 months, Search Console linked, and `stripe.com` added to
  unwanted referrals so a redirect payment does not start a new session credited to Stripe.
  Google has upgraded the Google tag to a Tag Manager container, so tag settings such as
  unwanted referrals now publish as container versions; the referral change is version 3. The
  container's "Urgent" quality rating flags a 0% ad consent rate, which is the intended Consent
  Mode default, not a fault.
- **No aggregate rating and no review count.** One quoted Airbnb review, no verified figure
  behind it. The homepage and the property page both render a single review as a quote
  rather than as a rail of one, and neither states a count. The figure has to come off the
  platform before anything on the page or in the markup can carry it.
- **The 404 boundary is client-rendered in production.** Verified 06/09/2026 against
  `next build` plus `next start`: `/nope` returns a correct 404 status and, with JavaScript,
  the full localised page inside the normal layout. With JavaScript off the body is empty.
  Every real page server-renders correctly. The admin's not-found page, drawn when an admin
  page calls `notFound()` for an ID that is not in its file, is rendered the same way:
  checked 06/12/2026 under `next start`, `/admin/owners/L-9999` is a 404 with the whole admin
  page with JavaScript and an empty body without. Next
  renders a `notFound()` boundary this way; forcing the catch-all dynamic was tried and
  changed nothing. Fixing it properly means the proxy matching the route table and rewriting
  to a real page with a 404 status, which is more machinery than the problem is worth today.
- **Guide place names and host notes are English on every locale.** They come
  from `src/lib/guide.generated.ts`, built from an English sheet and never hand-edited. Since
  06/09/2026 the guide carries its own note saying so, and the copies on `/destinations/*`
  are wrapped in `lang="en"` so a Thai voice engine does not read English aloud in Thai. The
  real fix is in the sheet. **Categories left this gap on 10/11/2026**, Paul's call: they are
  a closed set of fifteen values rather than sheet prose, so they moved into
  `src/lib/guide-vocabulary.json` with Thai and Chinese labels, came out of the note, and lost
  their `lang="en"`. Tags, added the same day, carried all three languages from the start. The
  English name stays the key in both cases, so a `?for=` or `?tag=` link means the same thing
  in any locale. The fifteen category labels and the forty-one tag labels in Thai and Chinese
  were written by a session and have had no native read, like the other unreviewed strings
  recorded in this section.
- **The vacation rental rich result is forfeited, not broken.** Google requires `geo` on a
  `VacationRental`, and exact coordinates are booking-confirmation material under the same
  rule the property page and the results map already follow. Checked against the Rich Results
  Test on 01/09/2026: the missing `geo` is the only critical issue left on the item, every
  other field validates, and `/lotushouse` still earns a valid Local business result
  alongside it. `approxLocation()` already publishes an offset point for public maps and
  would satisfy the field, but it would hand a booking product a location that is
  deliberately wrong. Open, and a decision rather than a bug.
- **`/lotushouse/local-guide` now plots the house at its real coordinate, not the
  neighbourhood centroid.** Paul's decision, 11/09/2026, reversing the page's earlier
  position. Before this the map pin used the area centroid from `src/lib/areas.ts`, about
  1.4km from the real house for Chang Khlan specifically, labelled with the area name rather
  than "Lotus House". That read as a broken pin on a page meant to orient a guest, not as a
  deliberately fuzzed one. The street address in `property.ts` (`address`) stays
  booking-confirmation-only; only the lat/lng pair is now published, which changes nothing
  the `VacationRental` `geo` gap above does not already weigh, since that item is about a
  different node (`propertySchema()` on `/lotushouse`) and is still open on its own terms.
- ~~The share cards for `/lotushouse/local-guide` and `/destinations/*` used to fall back to
  the site-wide owner pitch.~~ Resolved. The guide, 11/09/2026; `/destinations` and
  `/destinations/[area]`, 12/09/2026. Each has its own `opengraph-image.tsx`, wired through
  `pageMeta`'s `image` argument the same way `/lotushouse` already was. The area cards have
  no photo to lead with, unlike the property and guide cards, so they use the same flat
  brand panel the property page itself falls back to when its own photo set is empty:
  neighbourhood name, `vibe` line, and the guide place count for that area.
- ~~The guide was missing places that existed in two separate, unmerged spreadsheets.~~
  Resolved. Massage and wellness, 12/09/2026: ten places (Calm Massage's four branches,
  Sense Garden, Sense Massage Nimman, Sense Onsen Suandok, Lila Thai Massage, Daydream Sleep
  Salon, Everyday Nails). Restaurants and cafes, 12/09/2026: twenty-eight places. 148 places
  total, up from 110. Not by editing the sheet: `scripts/guide-extra.csv` is a local,
  git-tracked file in the sheet's own column shape that `build-guide.mjs` merges in before
  the coordinate-resolution and routing pipeline runs, per CLAUDE.md R11. Three restaurant
  rows were dropped, not added: "Dash" and "B Sam Cook" were already in the guide under
  their full names (`Dash Teak House`, `B Samcook Home16`, confirmed by matching
  coordinates), and "San Mai" carried the same Google Maps link as "B Sam Cook", the same
  copy-paste shape as the Sense Massage and Lila Thai mixup earlier, so its real location is
  unknown and it was left out rather than guessed. Two candidates, Ferment Space and
  Friend's Table, resolved correctly but route more than 12km from the house and are
  excluded by the guide's own cutoff, not an error.
- ~~The guide library researched in August was never merged.~~ Resolved, 10/11/2026, and
  re-implemented on `main` in three pieces rather than cherry-picked: the branch predates the
  08/11 routing rewrite and conflicts in seven files, and one of its commits would have undone
  routing from the public start point. The build guards landed first, then the tag vocabulary,
  then the data: thirteen places (six bars, two Sanmai Ramen branches, two viewpoints, a sauna,
  a zipline booking office and an archery range) and twenty-two websites. 162 places in the
  data, up from 149; 149 on the page, up from 138. Two of the thirteen, Chiang Mai Sauna Ice
  Bath Eudemonia at 13.6km and Huay Tueng Thao Reservoir at 15.6km, route past the 12km cutoff
  and sit in the data without appearing, the same as Ferment Space and Friend's Table. "San
  Mai", left out on 12/09/2026 because it shared a Maps link with "B Sam Cook" and its location
  was unknown, is back as `Sanmai Ramen Nimman` and `Sanmai Ramen Suriwong`, each with its own
  link. The branch's price bands were not imported: no other note in the guide carries a dollar
  sign and nothing on the page explains the scale, so the descriptive half of each note was
  kept and the band dropped, which leaves five of the thirteen with an empty note. Forty of the
  other 149 already have one. The sheet stopped being a build input the same day, which closed
  the branch out: `scripts/guide-places.csv` is the library, `npm run guide:import` proposes
  rows from the sheet and writes nothing without `--apply`, and `GUIDE-RUNBOOK.md` is the
  procedure. Nothing in the repository fetches a spreadsheet any more.
- **`/lotushouse/local-guide` drops any place more than 12km away, and paginates the rest.**
  Both Paul's decisions, 11/09/2026. Before this the guide showed every place in
  `GUIDE_PLACES` regardless of distance, sorted into the "Further out" filter rather than
  excluded, and rendered the entire filtered list in one `<ul>`, which read as an endless
  scroll on the default "Everything" view. `MAX_DISTANCE_M` in
  `local-guide/page.tsx` now drops anything past 12km using `GUIDE_DISTANCES`' routed
  `metres`, and the list renders `PAGE_SIZE` (24) cards at a time behind a "Show more" link
  that carries the count in the URL (`?n=`), the same URL-state pattern as every other
  filter on the page.
- **The `FAQPage` block on `/how-it-works` produces no rich result.** The markup is correct:
  zero errors and zero warnings at validator.schema.org on 01/09/2026, and all eight questions
  and answers appear verbatim in the rendered page, so markup and visible text agree. Google no
  longer returns FAQ rich results for a site like this one, so the block earns nothing in Search
  and is there for the other engines and the language models. Nothing to fix, and no FAQ
  snippets to expect. Since 06/09/2026 `/lotushouse` carries a second, separate `FAQPage` for
  the seven guest questions, which is subject to the same limit.

- ~~The Chinese webfont loaded on every page in every language.~~ Resolved 06/09/2026. The
  language switcher's 中文 label pulled 1.14MB of Noto Sans SC onto every route, because no
  Latin or Thai face carries those glyphs and all four font stacks ended in the SC variable.
  The variable is applied on `zh` only, the stacks read it as `var(--font-noto-sc,
  sans-serif)` so they stay valid without it, and the weight list dropped from four to two.
  A Chinese page went from 4.6MB of webfont to 2.3MB. `preload: false` on that face is
  load-bearing and must stay.
- ~~All three dictionaries shipped in the shared client chunk.~~ Resolved 06/09/2026. The
  404 boundary was a client component, which made `getDictionary` a client import. The
  layout passes it six strings through a context instead. Two other approaches were tried
  and are recorded in `src/components/not-found-strings.tsx`.
- ~~The whole dictionary was serialised as a client prop.~~ Resolved 06/09/2026 on the home
  page and the local guide, which were shipping 778 keys so that a search bar could read
  twelve and a map could read one. `PropertyFilters` (23 keys), `ContactForm` (31),
  `Qualifier` (52) and `BookingPanel` (89) still take the whole dictionary; each is a
  genuinely wide consumer and the same narrowing would be worth doing if `/properties` or
  `/contact` ever matters as much as the home page.
- **Photo `alt` text is English on every locale.** It comes from
  `src/lib/photos.generated.ts`, which reads the image files' own metadata, so it cannot be
  fixed in the dictionaries. Every `<img>` carrying it declares `lang="en"`, which stops a
  Thai or Chinese voice engine reading an English sentence in the wrong language, but the
  text itself is still English. The real fix is captions in the file metadata, or a
  translated layer over the manifest.
  ~~The gallery's own "Open photo" buttons in `photo-gallery.tsx` were the one path this
  missed.~~ Resolved 12/09/2026: `aria-label` is a flat string, so `labels.openPhoto.replace(
  "{alt}", ...)` spliced the English caption into a Thai or Chinese phrase with no way to
  mark the join, the exact case the `lang="en"` fix elsewhere could not reach. Two `sr-only`
  spans and `aria-labelledby` now, one per language, same pattern as the visible figcaption
  a few lines below it already used.
- ~~`whyC` on the homepage promised "Phone or LINE, 24/7"~~ and the site published neither a
  number nor a LINE ID. Resolved 12/09/2026: reworded to name email, the one channel
  verified live on the running site.
- ~~**`NEXT_PUBLIC_WHATSAPP_NUMBER` is unset in production**~~, found while fixing the item
  above, so every WhatsApp call to action was hidden and the homepage "Book a video viewing"
  button opened the monthly rental form instead of a chat. Resolved 05/12/2026: set to
  `66983318083` in Vercel production and redeployed. Checked live in English, Thai and
  Chinese: the launcher on both guide pages and the homepage button open `wa.me/66983318083`.
  The same number is `CONTACT_TELEPHONE` in `src/lib/site.ts`, shown as text in the footer and
  on the contact page and declared in the `LocalBusiness` node, matching the Google Business
  Profile. **Not yet verified:** that a message from a phone which has never contacted the
  number reaches the team through `/api/whatsapp/webhook` rather than only the handset.
- ~~`robots.txt` disallowed `/opengraph-image`, the `og:image` URL of nearly every page.~~
  Resolved 04/11/2026: nothing is disallowed now. Facebook's and X's crawlers are reported to
  honour robots rules, so a Disallow on the card could blank the preview of any link pasted
  into a group. **That impact is inferred from third-party reports, not confirmed**: Meta's
  own documentation says its crawler may bypass robots.txt. Run the Facebook Sharing Debugger
  on `https://www.agentsiam.com/` once to settle whether previews were ever broken.

- ~~The homepage, `/properties` and `/house-for-rent-chiang-mai` shared the owner-pitch card.~~
  Resolved 04/11/2026. The homepage turned renter-first on 03/11/2026 and kept the site-wide
  card ("Know if it's worth it before you commit to it. Feasibility study, vacation rental
  permission, and management."), so pasting it into a guest group showed an offer to someone
  who came to rent. `/properties/opengraph-image.tsx` is the renter card, and the homepage
  names it explicitly: a file-based card cannot sit at the locale root beside the site-wide
  one. `/house-for-rent-chiang-mai` has its own. Both use the Lotus House living room, not
  the terrace tub shot, and read their words from the English dictionary (`heroEyebrow`, `heroTitleA`, `heroTitleB`, `hfrEyebrow`, `hfrH1`), so they
  cannot drift from the pages. The owner pages (`/how-it-works`, `/business-services`, the
  licence page) keep the owner card on purpose. `src/lib/og-photo-card.tsx` is the shared
  renderer. The five older cards still carry their own copy of the wordmark and could adopt it.

- ~~**The hero photograph is atmosphere on a phone, not a picture (15/11/2026).**~~ Resolved
  08/12/2026. One frame now serves both layouts, `src/photos/_hero/host_warm_welcome_doorway.png`, the
  host receiving a visitor at her open door. Below 900px it is a 220px band above the copy, zoomed
  2.1x on her, and the three choice cards are title-only buttons there. At 900px and up it sits
  behind the panel with its foot anchored to the panel's foot. Contrast of the copy over this
  frame on a wide screen has not been measured; the horizontal scrim is unchanged.
- **The photo viewer's touch gestures and its Thai and Chinese labels are unchecked by a
  person (28/11/2026).** The viewer in `src/components/photo-gallery.tsx` was measured at 13
  widths from 320 to 1366px, every Lotus House photo at each: caption directly under the photo,
  nothing off screen. Every input in that test was a mouse click or a key, so pinch, double-tap
  and swipe-down-to-close have not been tried on an actual phone or tablet; they are
  PhotoSwipe's own, not ours. The five labels `photoPrevious`, `photoNext`, `photoZoom`,
  `photoLoadError` and `photoSingle` in `th.ts` and `zh.ts` were reviewed by Codex (OpenAI's
  model) at Paul's direction on 28/11/2026, which signed off seven and corrected three; no native
  speaker has read them. The grid and single-photo toggle, and the back step from the viewer to
  the grid, were tested with clicks and `history.back()` in Chrome and in Playwright's WebKit
  with iPhone and iPad emulation; Android's back gesture and iOS Safari's edge swipe on a real
  device have not been tried. WebKit is worth the extra run for anything in that overlay: it
  is where the CSS columns grid left 3,000px of empty space below the last photo, which
  Chrome never showed.

## Getting started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `/th` and `/zh` for the other two.

Environment variables are listed in `.env.example`.

## Showing a preview to someone outside the team

Every branch push builds a preview on Vercel, and every preview is locked: opening one without
a Vercel login for the `agent-siam` team returns a redirect to Vercel's sign-in. Previews also
carry a `noindex` header, so they stay out of Google.

To let a partner, a designer or anyone else outside the team see one, issue a shareable link.
In the Vercel dashboard open that branch's deployment, click Share, and set the dropdown to
"Anyone with the link". The link that comes back carries `?_vercel_share=<token>` on the branch
address, `https://agentsiam-website-git-<branch>-agent-siam.vercel.app`. It opens with no
account, no password and no Vercel login, and the visitor can browse the rest of the branch
from there. Every link issued is listed at Team Settings, Deployment Protection, External
Access, with a Revoke button beside it.

Verify before sending it. The dashboard saying a link is shared is not evidence:

```bash
curl -s -o /dev/null -w "%{http_code}\n" "<the shared link>"
```

200 means it is open. Fetch the same path without the token and confirm it still returns 302,
so the wall is intact for anyone who does not hold the link.

Three things not to do instead. Do not turn off Require Log In: that opens every preview and
every generated production URL at once, for good. Do not turn on Password Protection: it costs
20 US dollars per project each month, and scoped to All Deployments it puts a password in front
of `www.agentsiam.com`, which 401s the Stripe and Beds24 webhooks. Do not fall back to an
access request: the partner has to create a Vercel account before they see anything.

Two cautions. A shared preview is readable by anyone the link reaches, so do not issue one for
a branch carrying something that should not be forwarded. And the booking panel on a preview is
live, because the Stripe keys are shared between Production and Preview while
`BEDS24_ALLOW_WRITES` is unset, so a payment made on a preview takes money without producing a
booking. Tell the visitor to look and not to book.

Whether a link survives a fresh push to the same branch is unverified. Vercel's documentation
describes a shareable link as belonging to one deployment, while the dashboard issues it against
the branch address, which always points at the newest build. Check after a push and issue a new
link if the old one has gone stale.

## What went live unverified

The positioning question this section used to hold open is settled by what is published: this
site replaced the older business-consulting one, and those four services sit at
`/business-services`.

Two things were written here on 24/08/2026 as hard blockers to clear before any deploy. The
deploy happened and neither was ever recorded as closed. The first is now tested and works. The
second is now half answered: the request path is verified, the paid path is not, and the wiring
is not what this section long said it was. Read item 2 before trusting that path, and record the
paid run here when it happens.

1. **Contact form delivery, end to end: VERIFIED 09/11/2026.** A marked test enquiry was
   submitted through the live form at `/contact` and arrived in the `hi@agentsiam.com` Zoho
   inbox, subject "Website enquiry: TEST - delivery check, please ignore (ICP5, House)", with
   every field intact: name, ICP, email, listed-now, bedrooms, property type, neighbourhood and
   locale. `POST /api/contact` returned 200 and the page showed its success state. The transport
   is Zoho SMTP, not Resend, and it sends from `paul@agentsiam.com` to `hi@agentsiam.com`, so
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `CONTACT_TO_EMAIL` are all set in
   Vercel. `.env.example` documents all seventeen variables. A mail from the monthly stay
   request form is in the same inbox, so that path sends too, though it was not tested here.
   The test enquiry is still in the inbox and wants deleting by hand.
2. **A real Beds24 test booking, end to end. The request half is VERIFIED 10/11/2026; the paid
   half is not.** Part A of the runbook was run on production, where the request path needs no
   Stripe: booking 95951578 for 12 to 14 October 2027, two adults and one child, quoted THB 5,800.
   Every step passed. The Beds24 booking carried status `request`, `numAdult 2` / `numChild 1`,
   the `Website request` flag and the right notes; the notification mail reached
   `hi@agentsiam.com` with "2 adults, 1 children" rather than 3 adults; no guest mail was sent,
   which is correct because `notifyGuest` is off on that path; the two nights came off the public
   calendar and came back after the cancel. Full write-up in
   `as-work/website/2026-08-18-website-launch-blockers/findings.md`.

   Two things that run established about the history. **Both website paths had already run** and
   nothing recorded it. Seven website bookings exist on the account, all cancelled, and three
   carry a `custom1` beginning `stripe:`: one created 14/08/2026 and two on 24/08/2026. Since
   `attachPaymentIntent` writes that marker in the same request flow as the hold, this site was
   creating live Stripe PaymentIntents on both dates. **Second, the Stripe webhook handler almost
   certainly ran at some point**, because `cancelBooking` writes its reason into `flagText` and
   `Payment failed` exists in only one place in this codebase,
   `src/app/api/stripe/webhook/route.ts`. The date cannot be fixed: the whole 24/08 cluster was
   modified again on 28/09/2026 and `modifiedTime` holds only the last touch, and a flag can be
   hand-typed, as `TEST - cancelled` on one booking shows. None of it proves the webhook works
   today, no payment has ever succeeded, and no booking carries the sweep's own `Unpaid, released
   after 30 minutes` flag, so the hold sweep has never released anything.

   **The wiring, checked 09/11/2026. The publishable key in production is a live-mode key.** It is
   served in two of the twenty six JavaScript chunks the live `/lotushouse` page loads, alongside
   `loadStripe` and `PaymentElement`, so `PAYMENTS_ENABLED` is true and the page renders its "Book
   now, pay online" button. Searching the page source, and only some of those chunks, is how an
   earlier pass concluded the opposite, which is why the method is written down here.
   `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and the Beds24 refresh token are set too: an
   unparseable POST to `/api/booking/checkout` answers 400 rather than 503, and an unsigned POST
   to `/api/stripe/webhook` answers 400 `Unsigned.` rather than 503. Neither probe writes
   anything. So the live site can take a real card.

   The distinction that matters, because there is no Beds24 sandbox: **production charges a real
   card, the procedure does not.** Where to run the paid path, and why it is not the preview
   deployment the runbook assumes, is in
   `as-work/website/2026-08-18-website-launch-blockers/part-b-handoff.md`: the Stripe keys are shared
   between Production and Preview, so a test key saved at the wrong scope puts the live site into
   test mode, and a Stripe webhook cannot get past a preview's login wall.

   Three things remain unknown, and each needs a dashboard rather than the code. Whether the live
   Stripe account **still** has a webhook endpoint registered against
   `https://www.agentsiam.com/api/stripe/webhook`, subscribed to `payment_intent.succeeded`, with
   a signing secret matching the one set here. `STRIPE_WEBHOOK_SECRET` being set here proves
   nothing about an endpoint existing at Stripe's end, and that endpoint is what flips a paid hold
   to confirmed, so with it missing or mismatched a guest who pays gets a charge, no confirmation,
   and a hold the sweep then declines to cancel. Note the `www`, because the bare domain
   308-redirects and Stripe does not follow redirects on delivery. Whether `STRIPE_SECRET_KEY` is
   itself live mode, since a mismatched pair fails at confirmation rather than taking money. And
   whether `CRON_SECRET` is set as opposed to only `BEDS24_WEBHOOK_SECRET`, because only the first
   makes Vercel's scheduled request authenticate and the hold sweep 401s in silence otherwise.

The homepage fork panel photograph is in place: it asks for `team-group-portrait` and
`src/photos/team/agentsiam-team-group-portrait.jpg` exists, so both panels render photographs.
The original brief for a team-on-site frame is in `src/photos/team/README.md` if a landscape
site-visit shot is ever wanted instead.

Closed, kept here so they are not re-opened by mistake:

- ~~**T&Cs have not been through counsel.**~~ Cleared for draft 1 by Paul, 24/08/2026.
- ~~**The Thai and Chinese strings marked `// NEW` have not been reviewed by a native speaker.**~~
  Closed 23/08/2026. All 296 keys were reviewed in English, Thai and Chinese, 199 findings
  raised and applied. The `// NEW` markers were stale after that and were removed 24/08/2026.
  See `as-work/website/2026-08-18-website-launch-blockers/copy-review-findings.md`.
- ~~**Four listing disclosures are missing from `/lotushouse`, one of them `safety`.**~~ Closed
  22/08/2026. The child-safety disclosure leads "Limits to know before booking" in all three
  languages, as `childSupervision`, and the booking panel counts adults and children
  separately. **There is no acknowledgement and no server-side enforcement.** The under-5
  question, the checkbox and the enforcement on the request and payment paths were added on
  22/08/2026 and removed again on 23/08/2026, replaced by the single plain line, which is the
  default the guest-copy standard sets. Nothing in `src/` enforces an acknowledgement today.
- ~~**The exact street address and coordinates are public before booking.**~~ Closed
  18/08/2026 as text, and 24/08/2026 in image form: three carport photographs showing the
  house number "42" are held back in `src/photos/lotushouse/_excluded/`, and two shots of the
  lane had a licence plate redacted before being republished. The rule follows the fact
  rather than the format. See that folder's README.

Then, the deploy itself: connect the GitHub repo to Vercel, set `NEXT_PUBLIC_SITE_URL` on
preview deployments so previews don't advertise the production canonical, ship to a preview URL
first, and only repoint DNS once the list above is clear.

**Vercel must be on Pro before the first production deploy.** `vercel.json` carries the real
`*/10 * * * *` hold sweep, and Hobby caps crons at once per day, so Vercel rejects it at deploy
time. Upgrade the team first, then deploy. `scripts/check-cron.mjs` guards the other direction:
a production build carrying the daily stopgap is refused.

**A note on git locks.** This checkout moved out of Google Drive on 15/08/2026, which fixed
the old "Operation not permitted" failure on `.git/index.lock`. Two zero-byte lock files
survived the move and silently failed every write until they were cleared on 18/08/2026. If
git reports "Another git process seems to be running" with no git running, check for
`.git/*.lock` and delete them. A failed write can report success: a branch checkout blocked
this way still printed "Already up to date".
