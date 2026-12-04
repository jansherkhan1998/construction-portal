import { createClient } from "@/lib/supabase/server";
import { ClipboardList } from "lucide-react";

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
      !["top_admin", "planning_manager", "site_engineer"].includes(profile.role)) {
    return <div className="p-8 text-red-600">You are not authorized to view reports.</div>;
  }

  let query = supabase
    .from("daily_progress_reports")
    .select("id, site_id, report_date, status, work_completed, notes, created_at")
    .order("report_date", { ascending: false });

  if (profile.role === "site_engineer") {
    const { data: memberships, error } = await supabase
      .from("site_members")
      .select("site_id")
      .eq("user_id", user.id);

    if (error) return <div className="p-8 text-red-600">Could not load your site assignments: {error.message}</div>;
    const ids = [...new Set((memberships ?? []).map((row) => row.site_id))];
    if (ids.length === 0) {
      return <main className="p-5 md:p-8 max-w-5xl mx-auto"><h1 className="text-2xl font-bold">Reports</h1><p className="mt-5 rounded-xl border bg-white p-6 text-sm text-slate-500">No reports are available because no site is assigned to your account.</p></main>;
    }
    query = query.in("site_id", ids);
  }

  const [{ data: reportData, error }, { data: siteData }] = await Promise.all([
    query,
    supabase.from("construction_sites").select("id, name"),
  ]);

  if (error) return <div className="p-8 text-red-600">Could not load reports: {error.message}</div>;

  const reports = (reportData ?? []) as Report[];
  const sites = (siteData ?? []) as Site[];
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));

  return (
    <main className="p-5 md:p-8 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><ClipboardList size={22} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500 mt-1">Daily progress reports for sites accessible to your account.</p>
        </div>
      </div>
      {reports.length === 0 ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No daily reports are available yet.</div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <article key={report.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-semibold text-slate-900">{siteNames.get(report.site_id) ?? "Construction Site"}</h2>
                  <p className="mt-1 text-sm text-slate-500">Report date: {new Date(report.report_date).toLocaleDateString()}</p>
                </div>
                <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{report.status}</span>
              </div>
              <div className="mt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work completed</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{report.work_completed || "Not provided."}</p>
              </div>
              {report.notes && <div className="mt-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{report.notes}</p></div>}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
