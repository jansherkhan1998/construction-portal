import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Building2, MapPin, ClipboardList, Image as ImageIcon } from "lucide-react";
import { submitSite, reviewSite, updateSite, deleteSite } from "./actions";

type Site = { id: string; name: string; location: string | null; created_at: string; status: string; requested_by: string | null };

export default async function SitesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <div className="p-8">Please sign in to continue.</div>;

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profileError || profile?.status !== "approved" || !["top_admin","planning_manager","site_engineer"].includes(profile?.role || "")) {
    return <div className="p-8 text-red-600">You are not authorized to view these sites.</div>;
  }

  const role = profile.role;
  let assignedIds: string[] = [];
  if (role === "site_engineer") {
    const { data: memberships, error } = await supabase.from("site_members").select("site_id").eq("user_id", user.id);
    if (error) return <div className="p-8 text-red-600">{error.message}</div>;
    assignedIds = [...new Set((memberships ?? []).map((row) => row.site_id))];
  }

  let sitesQuery = supabase.from("construction_sites").select("id,name,location,created_at,status,requested_by").eq("status", "approved").order("created_at", { ascending: false });
  if (role === "site_engineer") {
    sitesQuery = assignedIds.length ? sitesQuery.in("id", assignedIds).eq("status", "approved") : sitesQuery.eq("id", "00000000-0000-0000-0000-000000000000");
  } else if (role !== "top_admin") {
    sitesQuery = sitesQuery.eq("status", "approved");
  }
  const { data, error } = await sitesQuery;
  if (error) return <div className="p-8 text-red-600">Could not load sites: {error.message}</div>;
  const sites = (data ?? []) as Site[];

  let pendingSites: Site[] = [];
  if (role === "top_admin") {
    const { data: pending, error: pendingError } = await supabase.from("construction_sites").select("id,name,location,created_at,status,requested_by").eq("status","pending").order("created_at",{ascending:false});
    if (pendingError) return <div className="p-8 text-red-600">{pendingError.message}</div>;
    pendingSites = (pending ?? []) as Site[];
  } else {
    const { data: ownPending } = await supabase.from("construction_sites").select("id,name,location,created_at,status,requested_by").eq("requested_by",user.id).eq("status","pending").order("created_at",{ascending:false});
    pendingSites = (ownPending ?? []) as Site[];
  }

  const isAdmin = role === "top_admin";
  const canRequest = role !== "top_admin";
  return (
    <main className="mx-auto max-w-6xl space-y-7 p-5 md:p-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Project Directory</p><h1 className="text-3xl font-bold text-slate-900">{role === "site_engineer" ? "Your Assigned Sites" : "Construction Sites"}</h1><p className="mt-1 text-sm text-slate-500">{role === "site_engineer" ? "Only sites assigned to your employee account are shown." : "Manage and monitor construction locations across the firm."}</p></div>
        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700">{sites.length} active site{sites.length === 1 ? "" : "s"}</span>
      </header>

      {(isAdmin || canRequest) && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">{isAdmin ? "Create Construction Site" : "Request a New Construction Site"}</h2>
        <p className="mt-1 text-sm text-slate-500">{isAdmin ? "New sites created by Top Admin are immediately available." : "Your request will be sent to the Top Admin for approval."}</p>
        <form action={submitSite} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input name="name" required placeholder="Construction site name" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          <input name="location" placeholder="Site location (optional)" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
          <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">{isAdmin ? "Create Site" : "Submit Request"}</button>
        </form>
      </section>}

      {pendingSites.length > 0 && <section className="space-y-3">
        <div><h2 className="text-lg font-semibold text-slate-900">{isAdmin ? "Pending Site Requests" : "Your Pending Requests"}</h2><p className="text-sm text-slate-500">{isAdmin ? "Review site requests submitted by employees." : "These sites will appear in the directory after approval."}</p></div>
        {pendingSites.map((site) => <article key={site.id} className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h3 className="font-semibold text-slate-900">{site.name}</h3><p className="text-sm text-slate-600">{site.location || "Location not specified"}</p><p className="mt-1 text-xs text-amber-800">Awaiting Top Admin approval</p></div>
          {isAdmin && <div className="flex gap-2"><form action={reviewSite}><input type="hidden" name="siteId" value={site.id}/><input type="hidden" name="decision" value="approved"/><button className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">Approve</button></form><form action={reviewSite}><input type="hidden" name="siteId" value={site.id}/><input type="hidden" name="decision" value="rejected"/><button className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700">Reject</button></form></div>}
        </article>)}
      </section>}

      <section><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Approved Construction Sites</h2><span className="text-xs text-slate-500">Updated project directory</span></div>
        {sites.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{role === "site_engineer" ? "You have not been assigned to an approved construction site yet." : "No approved construction sites are available."}</div> :
        <div className="grid gap-4 md:grid-cols-2">{sites.map((site) => <article key={site.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><Building2 size={22}/></div><div className="min-w-0 flex-1"><h3 className="font-semibold text-slate-900">{site.name}</h3><p className="mt-2 flex items-center gap-1 text-sm text-slate-500"><MapPin size={14}/>{site.location || "Location not specified"}</p><p className="mt-3 text-xs text-slate-400">Added {new Date(site.created_at).toLocaleDateString()}</p></div></div>
          <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-sm"><Link href={`/dashboard/reports?site=${site.id}`} className="inline-flex items-center gap-1 text-blue-700 hover:underline"><ClipboardList size={15}/> Reports</Link><Link href={`/dashboard/media?site=${site.id}`} className="inline-flex items-center gap-1 text-blue-700 hover:underline"><ImageIcon size={15}/> Site Media</Link></div>
          {isAdmin && <details className="mt-4 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-sm font-medium text-slate-700">Edit site details</summary><form action={updateSite} className="mt-3 grid gap-2"><input type="hidden" name="siteId" value={site.id}/><input name="name" required defaultValue={site.name} className="rounded-lg border px-3 py-2 text-sm"/><input name="location" defaultValue={site.location || ""} placeholder="Location" className="rounded-lg border px-3 py-2 text-sm"/><button className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Save Changes</button></form><form action={deleteSite} className="mt-2"><input type="hidden" name="siteId" value={site.id}/><button className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700">Delete Site</button></form></details>}
        </article>)}</div>}
      </section>
    </main>
  );
}
