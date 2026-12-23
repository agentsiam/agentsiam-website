/**
 * One email per head, for the admin's preview and for the test send. The renter and owner ones
 * are the real acknowledgement. The team one is made up, to show the list and the button.
 */

import type { Locale } from "@/i18n/config";
import { ADMIN_TODAY } from "@/lib/admin/routes";
import { SITE_URL } from "@/lib/site";
import { acknowledgement } from "./acknowledgement";
import type { EmailContent } from "./render";

const TODAY = `${SITE_URL}${ADMIN_TODAY}`;

const TEAM: EmailContent = {
  reader: "team",
  locale: "en",
  subject: "A test of the team email",
  headingStart: "A test of ",
  headingMarked: "the team email",
  preheader: "Nothing here is real. It shows how the team's lists will look.",
  blocks: [
    { type: "paragraph", text: "Nothing here is real. It shows how the team's lists will look." },
    {
      type: "list",
      title: "Example list",
      items: [
        { title: "Example renter", note: "Email, waiting since yesterday, unassigned", url: TODAY },
        { title: "Example owner", note: "LINE, waiting since this morning, unassigned", url: TODAY },
      ],
    },
    { type: "button", label: "Open Today", url: TODAY },
  ],
};

/** The renter head, the owner head and the team head, the first two in the language asked for. */
export function sampleEmails(locale: Locale): EmailContent[] {
  return [acknowledgement("renter", locale), acknowledgement("owner", locale), TEAM];
}
