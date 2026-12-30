import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { PeopleTabs } from "@/components/admin/people-tabs";
import { RecordList } from "@/components/admin/record-list";
import { ADMIN_CLIENTS, adminClientPath } from "@/lib/admin/routes";
import { CLIENT } from "@/lib/admin/records";
import { readClientFiles, storeProblem, type ClientRecord } from "@/lib/admin/store";

/**
 * The client registry: every signed owner.
 *
 * One markdown file each rather than a row in a table, because what matters about a client
 * is mostly prose: what was negotiated away from the standard, how they take bad news, what
 * happened and when. The frontmatter is the part that fits in a list.
 */

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  await requireSession();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let clients: ClientRecord[];
  let unreadable: string[];
  try {
    ({ clients, unreadable } = await readClientFiles());
  } catch (error) {
    return (
      <Problem>{error instanceof Error ? error.message : `Could not read ${CLIENT.file}.`}</Problem>
    );
  }

  return (
    <>
      <PeopleTabs current={ADMIN_CLIENTS} />
      {unreadable.length > 0 ? (
        <div className="mb-6">
          <Problem>
            {unreadable.length === 1 ? "One client file" : `${unreadable.length} client files`} could not be read,
            so {unreadable.length === 1 ? "it is" : "they are"} not listed: {unreadable.join(", ")}. The admin reads a
            client from the block of fields between the two <code>---</code> lines at the top of its file; if that block
            is missing or its lines are broken, the file is left out. The file itself is unchanged in the document
            store.
          </Problem>
        </div>
      ) : null}
      <RecordList
        spec={CLIENT}
        rows={clients.map((client) => ({ ...client.values, client_id: client.client_id }))}
        pathFor={adminClientPath}
        blurb="A record is created only when a lead converts. Properties live in as-operations; this lists their Beds24 IDs."
      />
    </>
  );
}
