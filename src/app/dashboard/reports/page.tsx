import { createClient } from "@/lib/supabase/server";
import { ClipboardList } from "lucide-react";
import ReportCreateForm from "./report-create-form";
import { updateSiteReport, deleteSiteReport, deleteReportDocument } from "./actions";
import ReportDocumentUpload from "./report-document-upload";

type Report={id:string;site_id:string;author_id:string;report_date:string;status:string;work_completed:string;delays_notes:string|null;created_at:string};
type Site={id:string;name:string};
type ReportDocument={id:string;dpr_id:string|null;uploaded_by:string|null;secure_url:string;cloudinary_public_id:string;bytes:number};
export default async function ReportsPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return <div className="p-8">Please sign in to continue.</div>;
 const {data:profile,error:profileError}=await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
 if(profileError||profile?.status!=="approved"||!["top_admin","planning_manager","site_engineer"].includes(profile?.role||""))return <div className="p-8 text-red-600">You are not authorized to view reports.</div>;
 const role=profile.role,isEngineer=role==="site_engineer",canManage=!isEngineer;
 let assignedIds:string[]=[];
 if(isEngineer){const {data:members,error}=await supabase.from("site_members").select("site_id").eq("user_id",user.id);if(error)return <div className="p-8 text-red-600">{error.message}</div>;assignedIds=[...new Set((members??[]).map(m=>m.site_id))];}
 let sitesQuery=supabase.from("construction_sites").select("id,name").eq("status","approved").order("name");
 let reportsQuery=supabase.from("daily_progress_reports").select("id,site_id,author_id,report_date,status,work_completed,delays_notes,created_at").order("created_at",{ascending:false});
 if(isEngineer){sitesQuery=assignedIds.length?sitesQuery.in("id",assignedIds):sitesQuery.eq("id","00000000-0000-0000-0000-000000000000");reportsQuery=assignedIds.length?reportsQuery.in("site_id",assignedIds):reportsQuery.eq("site_id","00000000-0000-0000-0000-000000000000");reportsQuery=reportsQuery.eq("author_id",user.id);}
 const [sr,rr]=await Promise.all([sitesQuery,reportsQuery]);if(sr.error||rr.error)return <div className="p-8 text-red-600">Could not load reports: {sr.error?.message||rr.error?.message}</div>;
 const sites=(sr.data??[]) as Site[],reports=(rr.data??[]) as Report[],names=new Map(sites.map(s=>[s.id,s.name]));
 const reportIds=reports.map(r=>r.id);
 const {data:documents,error:documentsError}=reportIds.length
   ? await supabase.from("dpr_media").select("id,dpr_id,uploaded_by,secure_url,cloudinary_public_id,bytes").eq("media_type","raw").in("dpr_id",reportIds)
   : {data:[],error:null};
 if(documentsError)return <div className="p-8 text-red-600">Could not load report documents: {documentsError.message}</div>;
 const docs=(documents??[]) as ReportDocument[],docsByReport=new Map<string,ReportDocument[]>();
 for(const doc of docs){if(!doc.dpr_id)continue;const group=docsByReport.get(doc.dpr_id)||[];group.push(doc);docsByReport.set(doc.dpr_id,group);}

 return <main className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
  <header className="flex items-center gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><ClipboardList size={23}/></div><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Site Documentation</p><h1 className="text-3xl font-bold text-slate-900">Daily Progress Reports</h1><p className="mt-1 text-sm text-slate-500">{isEngineer?"Create, edit and view your own reports for your assigned sites.":"Review and manage daily reports across construction sites."}</p></div></header>
  <ReportCreateForm sites={sites}/>
  <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Report Register</h2><span className="text-xs text-slate-500">{reports.length} records</span></div>
  {!reports.length?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No daily reports are available.</div>:reports.map(report=><article key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
   <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{names.get(report.site_id)||"Construction Site"}</p><h3 className="mt-1 font-semibold text-slate-900">Report · {new Date(report.report_date).toLocaleDateString()}</h3><p className="mt-1 text-xs text-slate-400">Added {new Date(report.created_at).toLocaleString()}</p></div><span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{report.status}</span></div>
   <div className="mt-4"><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work completed</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{report.work_completed}</p></div>
   {report.delays_notes&&<p className="mt-3 whitespace-pre-wrap text-sm text-slate-600"><strong>Additional notes:</strong> {report.delays_notes}</p>}
   {(docsByReport.get(report.id)||[]).length>0&&<div className="mt-4 space-y-2"><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attached documents</h4>{(docsByReport.get(report.id)||[]).map(doc=><div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><a href={doc.secure_url} target="_blank" rel="noreferrer" className="break-all text-sm font-medium text-blue-700 underline">{doc.cloudinary_public_id.split("/").pop()}</a><span className="text-xs text-slate-400">{(doc.bytes/1024/1024).toFixed(2)} MB</span>{(canManage||doc.uploaded_by===user.id)&&<form action={deleteReportDocument}><input type="hidden" name="mediaId" value={doc.id}/><button className="text-xs font-semibold text-red-600">Remove</button></form>}</div>)}</div>}
   {(canManage||report.author_id===user.id)&&<ReportDocumentUpload reportId={report.id}/>}
   {(canManage||report.author_id===user.id)&&<details className="mt-4 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-sm font-semibold text-blue-700">Edit report</summary><form action={updateSiteReport} className="mt-3 grid gap-3 sm:grid-cols-2"><input type="hidden" name="reportId" value={report.id}/><label className="text-sm">Report date<input type="date" name="reportDate" required defaultValue={report.report_date} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm">Status<select name="status" defaultValue={report.status} className="mt-1 w-full rounded-lg border p-2"><option value="draft">Draft</option><option value="submitted">Submitted</option></select></label><label className="text-sm sm:col-span-2">Work completed<textarea name="workCompleted" required defaultValue={report.work_completed} rows={4} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm sm:col-span-2">Additional notes<textarea name="notes" defaultValue={report.delays_notes||""} rows={2} className="mt-1 w-full rounded-lg border p-2"/></label><button className="w-fit rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Save Changes</button></form>{canManage&&<form action={deleteSiteReport} className="mt-3"><input type="hidden" name="reportId" value={report.id}/><button className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">Delete Report</button></form>}</details>}
  </article>)}</section>
 </main>;
}
