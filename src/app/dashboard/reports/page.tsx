import { createClient } from "@/lib/supabase/server";
import { ClipboardList } from "lucide-react";
import ReportCreateForm from "./report-create-form";

type Report = {
  id: string;
  site_id: string;
  report_date: string;
  status: string;
  work_completed: string;
  notes: string | null;
  created_at: string;
};

type Site = { id: string; name: string };

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return <div className="p-8">Please sign in to continue.</div>;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.status !== "approved" ||
      !["top_admin", "planning_manager", "site_engineer"].includes(profile?.role || "")) {
    return <div className="p-8 text-red-600">You are not authorized to view reports.</div>;
  }

  const isEngineer = profile.role === "site_engineer";
  let assignedSiteIds: string[] = [];

  if (isEngineer) {
    const { data: memberships, error } = await supabase
      .from("site_members")
      .select("site_id")
      .eq("user_id", user.id);

    if (error) return <div className="p-8 text-red-600">Could not load your site assignments: {error.message}</div>;
    assignedSiteIds = [...new Set((memberships ?? []).map((row) => row.site_id))];
  }

  const sitesQuery = isEngineer && assignedSiteIds.length > 0
    ? supabase.from("construction_sites").select("id, name").in("id", assignedSiteIds).order("name")
    : isEngineer
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("construction_sites").select("id, name").order("name");

  const reportsQuery = isEngineer && assignedSiteIds.length > 0
    ? supabase.from("daily_progress_reports").select("id, site_id, report_date, status, work_completed, notes, created_at").in("site_id", assignedSiteIds).order("created_at", { ascending: false })
    : isEngineer
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("daily_progress_reports").select("id, site_id, report_date, status, work_completed, notes, created_at").order("created_at", { ascending: false });

  const [siteResult, reportResult] = await Promise.all([sitesQuery, reportsQuery]);

  if (siteResult.error) return <div className="p-8 text-red-600">Could not load sites: {siteResult.error.message}</div>;
  if (reportResult.error) return <div className="p-8 text-red-600">Could not load reports: {reportResult.error.message}</div>;

  const sites = (siteResult.data ?? []) as Site[];
  const reports = (reportResult.data ?? []) as Report[];
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-5 md:p-8">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><ClipboardList size={22} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Reports</h1>
          <p className="mt-1 text-sm text-slate-500">{isEngineer ? "Create reports for your assigned sites and review your submitted work." : "Daily progress reports for sites accessible to your account."}</p>
        </div>
      </div>

      {isEngineer && <ReportCreateForm sites={sites} />}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">All Reports</h2>
          <span className="text-xs text-slate-500">{reports.length} report{reports.length === 1 ? "" : "s"} · newest submissions first</span>
        </div>
        {reports.length === 0 ? (
          <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No daily reports are available yet.</div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <article key={report.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-900">{siteNames.get(report.site_id) ?? "Construction Site"}</h3>
                    <p className="mt-1 text-sm text-slate-500">Report date: {new Date(report.report_date).toLocaleDateString()}</p>
                    <p className="mt-1 text-xs text-slate-400">Submitted: {new Date(report.created_at).toLocaleString()}</p>
                  </div>
                  <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{report.status}</span>
                </div>
                <div className="mt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work completed</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{report.work_completed || "Not provided."}</p>
                </div>
                {report.notes && <div className="mt-3"><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</h4><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{report.notes}</p></div>}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
