import { CleaningPerson, type DeviceRow } from "@/components/admin/cleaning-person";
import { CleaningHeading, CleaningTabs } from "@/components/admin/cleaning-tabs";
import { requireSession } from "@/lib/admin/guard";
import { parseDocument } from "@/lib/cleaning/document";
import { ADMIN_CLEANING_TEAM } from "@/lib/cleaning/routes";
import { knownPeople, listDevices, pinSetAt } from "@/lib/cleaning/devices";
import { readNote, storeDescription, storeProblem } from "@/lib/cleaning/store";

/**
 * The team's phones: one block per person, her enrolled browsers with a name and a revoke on
 * each, her PIN, and a fresh enrolment link.
 *
 * This was the whole of /admin/cleaning until the board took that address. It moved here
 * unchanged in what it does, so that the screen Paul opens every day carries the work and
 * this one, opened when somebody gets a new phone, carries the bookkeeping.
 *
 * Revoking a phone deletes its device record, which stops that cookie resolving on the next
 * request. **No door is reprogrammed**: per-person door codes exist so that losing a phone
 * costs one lock slot, and an app session is a second thing that can be lost, so it needs its
 * own way to be killed.
 *
 * Who exists comes from the store, not from a roster in this repository: a person appears here
 * because the schedule run published a document for her, or because she has a phone enrolled.
 */

export const dynamic = "force-dynamic";

export default async function AdminCleaningTeamPage() {
  await requireSession(ADMIN_CLEANING_TEAM);

  const problem = storeProblem();
  let people: string[] = [];
  let failure: string | null = problem;
  if (!problem) {
    try {
      people = await knownPeople();
    } catch (error) {
      failure = error instanceof Error ? error.message : "The store could not be read.";
    }
  }

  const rows: Array<{
    person: string;
    devices: DeviceRow[];
    pinSetAt: string | null;
    hasDocument: boolean;
  }> = [];
  for (const person of people) {
    // readNote rather than a bare key read, because the local fixture keeps the documents
    // in the file CLEANING_LOCAL_PATH names and not in the state beside it.
    const document = parseDocument(await readNote(person).catch(() => null));
    rows.push({
      person,
      devices: await listDevices(person),
      pinSetAt: await pinSetAt(person),
      hasDocument: Boolean(document),
    });
  }

  return (
    <div>
      <CleaningHeading />
      <CleaningTabs current="team" />
      <p className="mt-4 max-w-[60ch] text-sm text-muted">
        One block per person, from {storeDescription()}. Set her PIN first: the enrolment link
        opens with it, and then enrols every browser she opens it in for thirty days. A phone
        that opens the app in LINE and in its own browser shows as two rows, so name them.
        Revoking one stops it opening the app and touches no lock.
      </p>
      {failure ? (
        <p className="mt-4 rounded-panel border border-hairline bg-wash-red p-4 text-sm text-deep-red">
          {failure}
        </p>
      ) : null}
      {!failure && rows.length === 0 ? (
        <p className="mt-4 rounded-panel border border-hairline bg-surface p-4 text-sm text-muted">
          Nothing is published yet, so there is nobody to enrol. The cleaning-schedule skill
          publishes a document per person on every run; until it has, this screen has no rows.
        </p>
      ) : null}
      {rows.map((row) => (
        <CleaningPerson
          key={row.person}
          person={row.person}
          devices={row.devices}
          pinSetAt={row.pinSetAt}
          hasDocument={row.hasDocument}
        />
      ))}
    </div>
  );
}
