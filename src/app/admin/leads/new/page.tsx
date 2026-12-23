import { prefillFrom } from "@/lib/admin/enquiries";
import { requireSession } from "@/lib/admin/guard";
import { Problem } from "@/components/admin/problem";
import { RowForm } from "@/components/admin/row-form";
import { ADMIN_ROOT } from "@/lib/admin/routes";
import { RENTER } from "@/lib/admin/records";
import { storeProblem } from "@/lib/admin/store";

/**
 * Adding a renter lead by hand: an enquiry that arrived by email, phone or a colleague's
 * forward rather than through the request form on the site.
 *
 * The same row form as editing a lead, plus a box for the structured enquiry, so a lead
 * entered here can carry everything a form-submitted one does. The store assigns the id.
 * A static segment, so `/admin/leads/new` is this page and never a lead called "new".
 */

export const dynamic = "force-dynamic";

export default async function NewLeadPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSession();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  const values = Object.fromEntries(RENTER.fields.map((field) => [field.key, ""]));
  values.stage = "new";
  const { enquiry } = await searchParams;
  Object.assign(values, await prefillFrom("renter", enquiry));

  return (
    <>
      <h1
        className="text-xl font-semibold text-text"
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        New renter lead
      </h1>
      <p className="mt-2 text-sm text-muted">
        A new row in {RENTER.file}. Check the list first: the same renter writing twice is one
        lead. Contact handles stay in the mailbox they arrived in, not here.
      </p>

      <RowForm
        spec={RENTER}
        values={values}
        isNew
        backTo={ADMIN_ROOT}
        newRowBase="/admin/leads"
        inquiryBox
        enquiry={typeof enquiry === "string" ? enquiry : undefined}
      />
    </>
  );
}
