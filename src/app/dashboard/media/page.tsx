import { createClient } from "@/lib/supabase/server";
import { Image as ImageIcon, ExternalLink } from "lucide-react";

type Media = {
  id: string;
  site_id: string;
  media_type: string;
  secure_url: string;
  created_at: string;
};

type Site = { id: string; name: string };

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
      !["top_admin", "planning_manager", "site_engineer"].includes(profile.role)) {
    return <div className="p-8 text-red-600">You are not authorized to view site media.</div>;
  }

  let query = supabase
    .from("dpr_media")
    .select("id, site_id, media_type, secure_url, created_at")
    .order("created_at", { ascending: false });

  if (profile.role === "site_engineer") {
    const { data: memberships, error } = await supabase
      .from("site_members")
      .select("site_id")
      .eq("user_id", user.id);

    if (error) return <div className="p-8 text-red-600">Could not load your site assignments: {error.message}</div>;
    const ids = [...new Set((memberships ?? []).map((row) => row.site_id))];
    if (ids.length === 0) {
      return <main className="p-5 md:p-8 max-w-5xl mx-auto"><h1 className="text-2xl font-bold">Site Media</h1><p className="mt-5 rounded-xl border bg-white p-6 text-sm text-slate-500">No media is available because no site is assigned to your account.</p></main>;
    }
    query = query.in("site_id", ids);
  }

  const [{ data: mediaData, error }, { data: siteData }] = await Promise.all([
    query,
    supabase.from("construction_sites").select("id, name"),
  ]);

  if (error) return <div className="p-8 text-red-600">Could not load site media: {error.message}</div>;

  const media = (mediaData ?? []) as Media[];
  const sites = (siteData ?? []) as Site[];
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));

  return (
    <main className="p-5 md:p-8 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><ImageIcon size={22} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Site Media</h1>
          <p className="text-sm text-slate-500 mt-1">Photos and videos uploaded to accessible daily progress reports.</p>
        </div>
      </div>
      {media.length === 0 ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No site media is available yet.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex h-36 items-center justify-center bg-slate-50 text-slate-400"><ImageIcon size={36} /></div>
              <div className="p-4">
                <h2 className="font-semibold text-slate-900">{siteNames.get(item.site_id) ?? "Construction Site"}</h2>
                <p className="mt-1 text-xs text-slate-500">{item.media_type} · {new Date(item.created_at).toLocaleDateString()}</p>
                <a href={item.secure_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline">
                  Open media <ExternalLink size={14} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
