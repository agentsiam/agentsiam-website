import Link from "next/link";
import { requireSession } from "@/lib/admin/guard";
import { adminLeadPath, NEW_RECORD } from "@/lib/admin/routes";
import { LEADS_FILE, readLeads, readShortlist, storeProblem } from "@/lib/admin/store";
import { isReadyToSend, type Lead, type Shortlist } from "@/lib/admin/types";
import { StagePill } from "@/components/admin/stage-pill";
import { ViewTabs } from "@/components/admin/view-tabs";
import { todayInBangkok } from "@/lib/cleaning/document";
import { proseDates } from "@/lib/admin/dates";
import { inView, readView, VIEW_PARAM, viewCounts } from "@/lib/admin/views";
import { DueFlag, GapsCell } from "@/components/admin/readiness";
import { ChannelTag, MINE_PARAM, MineSwitch, OwnerTag, readMine } from "@/components/admin/mine-switch";
import { byDue, renterGaps } from "@/lib/admin/readiness";

/**
 * Every renter lead, with how far its shortlist has got.
 *
 * The leads are read from renter-leads.csv in the document store, which stays the source of
 * truth for the lead. A row is added at /admin/leads/new and edited on the lead's own edit
 * page; the shortlist beside each one is this admin's own file.
 *
 * Dynamic on every request. A cached lead list would show a stage somebody has already
 * moved on from, and this page exists to be looked at before picking up the phone.
 */

export const dynamic = "force-dynamic";

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-panel border border-hairline bg-wash-red p-5 text-sm text-deep-red">
      {children}
    </div>
  );
}

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const view = readView(params[VIEW_PARAM]);
  const mine = readMine(params[MINE_PARAM]);
  const today = todayInBangkok();

  const problem = storeProblem();
  if (problem) return <Problem>{problem}</Problem>;

  let all: Lead[];
  let leads: Lead[];
  let shortlists: Shortlist[];
  try {
    all = byDue(await readLeads()).filter((lead) => !mine || lead.owner === session.who);
    leads = all.filter((lead) => inView(lead, view, today));
    shortlists = await Promise.all(leads.map((lead) => readShortlist(lead.lead_id)));
  } catch (error) {
    return (
      <Problem>
        {error instanceof Error ? error.message : `Could not read ${LEADS_FILE}.`}
      </Problem>
    );
  }

  const byLead = new Map(shortlists.map((shortlist) => [shortlist.lead_id, shortlist]));

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1
          className="text-xl font-semibold text-text"
          style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
        >
          Renter leads
        </h1>
        <Link
          href={adminLeadPath(NEW_RECORD)}
          className="rounded-full bg-ink transition-opacity duration-150 hover:opacity-90 px-3 py-1.5 text-sm font-semibold text-bg"
        >
          Add a renter lead
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        {leads.length === all.length ? leads.length : `${leads.length} of ${all.length}`} in {LEADS_FILE}, overdue
        first, then by date. Open one to build its shortlist or edit its row. Add one here when the enquiry came by
        email, phone or a forward rather than the form on the site.
      </p>
      <MineSwitch mine={mine} who={session.who} params={view === "all" ? {} : { [VIEW_PARAM]: view }} />
      <ViewTabs current={view} counts={viewCounts(all, today)} params={mine ? { [MINE_PARAM]: "1" } : {}} />

      {leads.length === 0 ? (
        <p className="mt-6 rounded-panel border border-hairline bg-bg p-5 text-sm text-muted">
          {all.length === 0 ? "Nothing in that file yet." : "Nothing in this view."}
        </p>
      ) : null}

      <div className={`mt-6 overflow-x-auto overscroll-x-contain rounded-panel border border-hairline bg-bg ${leads.length === 0 ? "hidden" : ""}`}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-hairline text-left text-xs font-semibold text-muted">
              <th className="px-3 py-2">Lead</th>
              <th className="px-3 py-2">Dates</th>
              <th className="px-3 py-2">Nights</th>
              <th className="px-3 py-2">Guests</th>
              <th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2">Due</th>
              <th className="px-3 py-2">Owner</th>
              <th className="px-3 py-2">Shortlist</th>
              <th className="px-3 py-2">Missing</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const shortlist = byLead.get(lead.lead_id);
              const candidates = shortlist?.candidates ?? [];
              const ready = candidates.filter(isReadyToSend).length;
              const sent = candidates.filter(
                (candidate) =>
                  candidate.status === "sent to guest" || candidate.status === "booked",
              ).length;
              return (
                <tr key={lead.lead_id} className="border-b border-hairline last:border-0">
                  <td className="px-3 py-3 align-top">
                    <Link
                      href={adminLeadPath(lead.lead_id)}
                      className="font-semibold text-primary hover:underline"
                    >
                      {lead.lead_id}
                    </Link>
                    <div className="text-text">{lead.name}</div>
                    <div className="text-xs text-muted">{lead.area_wanted}</div>
                  </td>
                  <td className="px-3 py-3 align-top">{proseDates(lead.dates_requested)}</td>
                  <td className="px-3 py-3 align-top">{lead.nights}</td>
                  <td className="px-3 py-3 align-top">{lead.guests}</td>
                  <td className="px-3 py-3 align-top">
                    <StagePill stage={lead.stage} />
                  </td>
                  <td className="px-3 py-3 align-top">
                    <DueFlag row={lead} />
                  </td>
                  <td className="px-3 py-3 align-top">
                    <OwnerTag owner={lead.owner} />
                    <div className="text-xs">
                      <ChannelTag channel={lead.main_channel ?? ""} />
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">
                    {candidates.length === 0 ? (
                      <span className="text-muted">none yet</span>
                    ) : (
                      <>
                        <div>
                          {candidates.length} {candidates.length === 1 ? "candidate" : "candidates"}
                        </div>
                        <div className="text-xs text-muted">
                          {ready} ready to send{sent > 0 ? `, ${sent} sent or booked` : ""}
                        </div>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <GapsCell gaps={renterGaps(lead)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
