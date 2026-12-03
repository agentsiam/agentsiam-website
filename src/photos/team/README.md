# team

Photographs of the people who run AgentSiam, one file per person. The code picks each one
out by name rather than by position, so an extra file never lands somewhere unexpected.

Used by `TeamRow` on `/how-it-works`, which walks the explicit list in `src/lib/team.ts` and
matches each member to a file by a fragment of its filename. Someone whose photo has not been
supplied simply does not render, so the row shows whoever has one.

Shot and cropped square, roughly 1024px. The row uses square tiles because that is the shape
these are shot in: cropping a head-and-shoulders portrait to landscape either cuts the head
off or leaves it swimming.

The owner page claims "we live here", "we visit the properties", "someone local reads the
message at 11pm". Every one of those is a claim about a person, and this row is what stops the
page making them without showing anyone.

**What works:** each person photographed at a property or on a Chiang Mai street, in daylight,
looking at the camera. Not a studio backdrop, not a headshot against a white wall, not a
stock-looking "team in a meeting" shot. The whole argument is that these are real people in a
real city.

**Description to type into each file:** the person's name and where it was taken, e.g. "Paul
at Lotus House in Chang Khlan". That becomes the alt text.
