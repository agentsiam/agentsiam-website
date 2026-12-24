# Renter segment objects

Four 512px square PNGs with alpha, one per stay card on `/properties` (the four guest
segments of the narrative system: a holiday or weekend, working remotely, away for the
winter, trying the city as a family). They sit on the card's white ground.

Not under `src/photos/` for the reason given in `../value-props/README.md`: they are
decoration that repeats the card's own title, so each renders with an empty `alt` and
`aria-hidden`.

Generated as one 2x2 collage on chroma green, then cut into quadrants, keyed with the
same hard key as the value-prop tiles and balanced to one optical size by the square
root of each object's bounding-box area. On guest pages objects keep their real colours
(consulting `as-context/06-design-system/generated-imagery.md`). Prompts:
`agentsiam-consulting/as-work/images/2026-12-07-renter-segment-objects/`.
