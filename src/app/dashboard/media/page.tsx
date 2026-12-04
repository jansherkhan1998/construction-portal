import { createClient } from "@/lib/supabase/server";
import { Image as ImageIcon, ExternalLink, Video } from "lucide-react";
import MediaUploadForm from "./media-upload-form";

type Media = {
  id: string;
  dpr_id: string;
  site_id: string;
  media_type: string;
  secure_url: string;
  created_at: string;
};

type Site = { id: string; name: string };
type ReportOption = { id: string; site_id: string; report_date: string; work_completed: string };

export default async function SiteMediaPage() {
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
    return <div className="p-8 text-red-600">You are not authorized to view site media.</div>;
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
    ? supabase.from("construction_sites").select("id, name").in("id", assignedSiteIds)
    : isEngineer
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("construction_sites").select("id, name");

  const mediaQuery = isEngineer && assignedSiteIds.length > 0
    ? supabase.from("dpr_media").select("id, dpr_id, site_id, media_type, secure_url, created_at").in("site_id", assignedSiteIds).order("created_at", { ascending: false })
    : isEngineer
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("dpr_media").select("id, dpr_id, site_id, media_type, secure_url, created_at").order("created_at", { ascending: false });

  const reportsQuery = isEngineer && assignedSiteIds.length > 0
    ? supabase.from("daily_progress_reports").select("id, site_id, report_date, work_completed").in("site_id", assignedSiteIds).order("created_at", { ascending: false })
    : isEngineer
      ? Promise.resolve({ data: [], error: null })
      : Promise.resolve({ data: [], error: null });

  const [siteResult, mediaResult, reportResult] = await Promise.all([sitesQuery, mediaQuery, reportsQuery]);

  if (siteResult.error) return <div className="p-8 text-red-600">Could not load sites: {siteResult.error.message}</div>;
  if (mediaResult.error) return <div className="p-8 text-red-600">Could not load site media: {mediaResult.error.message}</div>;
  if (reportResult.error) return <div className="p-8 text-red-600">Could not load reports: {reportResult.error.message}</div>;

  const sites = (siteResult.data ?? []) as Site[];
  const media = (mediaResult.data ?? []) as Media[];
  const reports = (reportResult.data ?? []) as ReportOption[];
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));

  const reportOptions = reports.map((report) => ({
    id: report.id,
    siteName: siteNames.get(report.site_id) ?? "Construction Site",
    reportDate: report.report_date,
    workCompleted: report.work_completed || "Progress report",
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><ImageIcon size={22} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Site Media</h1>
          <p className="mt-1 text-sm text-slate-500">{isEngineer ? "Upload and review photos and videos from your assigned construction sites." : "Media uploaded to accessible daily progress reports."}</p>
        </div>
      </div>

      {isEngineer && <MediaUploadForm reports={reportOptions} />}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Uploaded Material</h2>
          <span className="text-xs text-slate-500">{media.length} file{media.length === 1 ? "" : "s"} · newest first</span>
        </div>
        {media.length === 0 ? (
          <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No site media is available yet.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((item) => {
              const isVideo = item.media_type === "video";
              return (
                <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex h-48 items-center justify-center overflow-hidden bg-slate-50">
                    {isVideo ? (
                      <video src={item.secure_url} controls preload="metadata" className="h-full w-full object-contain" />
                    ) : (
                      <img src={item.secure_url} alt={`Uploaded material for ${siteNames.get(item.site_id) ?? "construction site"}`} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-slate-900">{siteNames.get(item.site_id) ?? "Construction Site"}</h3>
                    <p className="mt-1 text-xs text-slate-500">{item.media_type} · Uploaded {new Date(item.created_at).toLocaleString()}</p>
                    <a href={item.secure_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline">
                      Open media <ExternalLink size={14} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
