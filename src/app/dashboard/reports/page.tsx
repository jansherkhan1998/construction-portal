import { createClient } from "@/lib/supabase/server";
import { ClipboardList, FileText } from "lucide-react";
import ReportCreateForm from "./report-create-form";
import { updateSiteReport, deleteSiteReport } from "./actions";

type Report={id:string;site_id:string;report_date:string;status:string;work_completed:string;delays_notes:string|null;created_at:string};
type Site={id:string;name:string};
export default async function ReportsPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return <div className="p-8">Please sign in to continue.</div>;
 const {data:profile,error:profileError}=await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
 if(profileError||profile?.status!=="approved"||!["top_admin","planning_manager","site_engineer"].includes(profile?.role||""))return <div className="p-8 text-red-600">You are not authorized to view reports.</div>;
 const role=profile.role,isEngineer=role==="site_engineer",canManage=!isEngineer;
 let assignedIds:string[]=[];
 if(isEngineer){const {data:members,error}=await supabase.from("site_members").select("site_id").eq("user_id",user.id);if(error)return <div className="p-8 text-red-600">{error.message}</div>;assignedIds=[...new Set((members??[]).map(m=>m.site_id))];}
 let sitesQuery=supabase.from("construction_sites").select("id,name").eq("status","approved").order("name");
 let reportsQuery=supabase.from("daily_progress_reports").select("id,site_id,report_date,status,work_completed,delays_notes,created_at").order("created_at",{ascending:false});
 if(isEngineer){sitesQuery=assignedIds.length?sitesQuery.in("id",assignedIds):sitesQuery.eq("id","00000000-0000-0000-0000-000000000000");reportsQuery=assignedIds.length?reportsQuery.in("site_id",assignedIds):reportsQuery.eq("site_id","00000000-0000-0000-0000-000000000000");}
 const [sr,rr]=await Promise.all([sitesQuery,reportsQuery]);if(sr.error||rr.error)return <div className="p-8 text-red-600">Could not load reports: {sr.error?.message||rr.error?.message}</div>;
 const sites=(sr.data??[]) as Site[],reports=(rr.data??[]) as Report[],names=new Map(sites.map(s=>[s.id,s.name]));
 return <main className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
  <header className="flex items-center gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><ClipboardList size={23}/></div><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Site Documentation</p><h1 className="text-3xl font-bold text-slate-900">Daily Progress Reports</h1><p className="mt-1 text-sm text-slate-500">{isEngineer?"Read-only reports for your assigned sites.":"Review and manage daily reports across construction sites."}</p></div></header>
  {canManage&&<ReportCreateForm sites={sites}/>}
  <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Report Register</h2><span className="text-xs text-slate-500">{reports.length} records</span></div>
  {!reports.length?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No daily reports are available.</div>:reports.map(report=><article key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
   <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{names.get(report.site_id)||"Construction Site"}</p><h3 className="mt-1 font-semibold text-slate-900">Report · {new Date(report.report_date).toLocaleDateString()}</h3><p className="mt-1 text-xs text-slate-400">Added {new Date(report.created_at).toLocaleString()}</p></div><span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{report.status}</span></div>
   <div className="mt-4"><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work completed</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.work_completed}</p></div>
   {report.delays_notes&&<p className="mt-3 whitespace-pre-wrap text-sm text-slate-600"><strong>Additional notes:</strong> {report.delays_notes}</p>}
   {canManage&&<details className="mt-4 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-sm font-semibold text-blue-700">Edit report</summary><form action={updateSiteReport} className="mt-3 grid gap-3 sm:grid-cols-2"><input type="hidden" name="reportId" value={report.id}/><label className="text-sm">Report date<input type="date" name="reportDate" required defaultValue={report.report_date} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm">Status<select name="status" defaultValue={report.status} className="mt-1 w-full rounded-lg border p-2"><option value="draft">Draft</option><option value="submitted">Submitted</option></select></label><label className="text-sm sm:col-span-2">Work completed<textarea name="workCompleted" required defaultValue={report.work_completed} rows={4} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm sm:col-span-2">Additional notes<textarea name="notes" defaultValue={report.delays_notes||""} rows={2} className="mt-1 w-full rounded-lg border p-2"/></label><button className="w-fit rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Save Changes</button></form><form action={deleteSiteReport} className="mt-3"><input type="hidden" name="reportId" value={report.id}/><button className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">Delete Report</button></form></details>}
  </article>)}</section>
 </main>;
}
