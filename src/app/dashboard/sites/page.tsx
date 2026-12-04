import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Building2, MapPin } from "lucide-react";

type Site = {
  id: string;
  name: string;
  location: string | null;
  created_at: string;
};

export default async function SitesPage() {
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
    return <div className="p-8 text-red-600">You are not authorized to view these sites.</div>;
  }

  let query = supabase
    .from("construction_sites")
    .select("id, name, location, created_at")
    .order("created_at", { ascending: false });

  if (profile.role === "site_engineer") {
    const { data: memberships, error } = await supabase
      .from("site_members")
      .select("site_id")
      .eq("user_id", user.id);

    if (error) return <div className="p-8 text-red-600">Could not load your site assignments: {error.message}</div>;

    const ids = [...new Set((memberships ?? []).map((row) => row.site_id))];
    if (ids.length === 0) {
      return (
        <main className="p-5 md:p-8 max-w-5xl mx-auto">
          <h1 className="text-2xl font-bold text-slate-900">Your Assigned Site</h1>
          <div className="mt-6 rounded-xl border bg-white p-6 text-sm text-slate-500">
            You have not been assigned to a construction site yet.
          </div>
        </main>
      );
    }
    query = query.in("id", ids);
  }

  const { data, error } = await query;
  if (error) return <div className="p-8 text-red-600">Could not load sites: {error.message}</div>;

  const sites = (data ?? []) as Site[];
  const isEngineer = profile.role === "site_engineer";

  return (
    <main className="p-5 md:p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{isEngineer ? "Your Assigned Site(s)" : "Construction Sites"}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {isEngineer ? "Only construction sites assigned to your account are shown here." : "Construction sites available in BuildTrack."}
        </p>
      </div>
      {sites.length === 0 ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">No construction sites are available.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sites.map((site) => (
            <article key={site.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><Building2 size={22} /></div>
                <div className="min-w-0">
                  <h2 className="font-semibold text-slate-900">{site.name}</h2>
                  <p className="mt-2 flex items-center gap-1 text-sm text-slate-500">
                    <MapPin size={14} /> {site.location || "Location not specified"}
                  </p>
                  <p className="mt-3 text-xs text-slate-400">Added {new Date(site.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-4 border-t pt-4 text-sm">
                <Link href="/dashboard/reports" className="text-blue-600 hover:underline">View reports</Link>
                <Link href="/dashboard/media" className="text-blue-600 hover:underline">View site media</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
