# Value-prop tile illustrations

Four 1024px square PNGs with alpha, one per card in the "Why owners choose AgentSiam"
block on `/how-it-works`. They sit on that block's `.grad-sand` panel and are drawn for it.

**Deliberately not under `src/photos/`.** That folder is scanned by
`scripts/build-photo-manifest.mjs`, which treats every file as a photograph, reads an alt
string out of its EXIF description and warns when one is missing. These are not
photographs and they are not captioned: the card's own heading and body carry the claim,
so each renders with an empty `alt` and `aria-hidden`, which is the correct treatment for
an illustration that repeats the text beside it. Putting them in the manifest would have
meant inventing alt text for decoration.

Generated, not drawn, and permitted only by the named exception in the consulting repo's
`as-context/00-company/decisions-log.md`. Brief, the rejected runs and the reason each
failed: `agentsiam-consulting/as-work/images/2026-11-04-value-tile-illustrations/`.

`vp-channels`, `vp-team` and `vp-legal` are generated in Higgsfield with GPT Image 2.6, with Paul's three
style-reference images attached and a transparent background, then cropped to the object and
scaled so its longer side is 720px, centred on a 1024px square, so all three sit at one optical
size. Re-generate a single tile the same way, or it will sit at a different size from the other
two. `vp-numbers` is the earlier blue set and is not used on the page.
