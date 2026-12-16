import { createClient } from "@/lib/supabase/server";
import { Image as ImageIcon, ExternalLink, Trash2 } from "lucide-react";
import MediaUploadForm from "./media-upload-form";
import { deleteSiteMedia } from "../reports/actions";

type Media={id:string;dpr_id:string|null;site_id:string;uploaded_by:string|null;media_type:string;secure_url:string;cloudinary_public_id:string;created_at:string};
type Site={id:string;name:string};
type ReportOption={id:string;site_id:string;report_date:string;work_completed:string};
export default async function SiteMediaPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return <div className="p-8">Please sign in to continue.</div>;
 const {data:profile,error:pe}=await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
 if(pe||profile?.status!=="approved"||!["top_admin","planning_manager","site_engineer"].includes(profile?.role||""))return <div className="p-8 text-red-600">Not authorized.</div>;
 const role=profile.role,isEngineer=role==="site_engineer",canUpload=role==="top_admin"||isEngineer,canDelete=canUpload;
 let ids:string[]=[];
 if(isEngineer){const {data:members,error}=await supabase.from("site_members").select("site_id").eq("user_id",user.id);if(error)return <div className="p-8 text-red-600">{error.message}</div>;ids=[...new Set((members??[]).map(m=>m.site_id))];}
 let sitesQuery=supabase.from("construction_sites").select("id,name").eq("status","approved");
 let mediaQuery=supabase.from("dpr_media").select("id,dpr_id,site_id,uploaded_by,media_type,secure_url,cloudinary_public_id,created_at").in("media_type",["image","video"]).order("created_at",{ascending:false});
 let reportsQuery=supabase.from("daily_progress_reports").select("id,site_id,report_date,work_completed").order("created_at",{ascending:false});
 if(isEngineer){sitesQuery=ids.length?sitesQuery.in("id",ids):sitesQuery.eq("id","00000000-0000-0000-0000-000000000000");mediaQuery=ids.length?mediaQuery.in("site_id",ids):mediaQuery.eq("site_id","00000000-0000-0000-0000-000000000000");mediaQuery=mediaQuery.eq("uploaded_by",user.id);reportsQuery=ids.length?reportsQuery.in("site_id",ids):reportsQuery.eq("site_id","00000000-0000-0000-0000-000000000000");reportsQuery=reportsQuery.eq("author_id",user.id);}
 const [sr,mr,rr]=await Promise.all([sitesQuery,mediaQuery,reportsQuery]);
 if(sr.error||mr.error||rr.error)return <div className="p-8 text-red-600">Could not load site media: {sr.error?.message||mr.error?.message||rr.error?.message}</div>;
 const sites=(sr.data??[]) as Site[],media=(mr.data??[]) as Media[],reports=(rr.data??[]) as ReportOption[],siteNames=new Map(sites.map(s=>[s.id,s.name]));
 const reportOptions=reports.map(r=>({id:r.id,siteId:r.site_id,reportDate:r.report_date,workCompleted:r.work_completed||"Progress report"}));
 return <main className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
  <header className="flex items-center gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><ImageIcon size={23}/></div><div><p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Visual Site Records</p><h1 className="text-3xl font-bold text-slate-900">Site Media</h1><p className="mt-1 text-sm text-slate-500">{role==="planning_manager"?"View-only access to construction photos and videos.":"Upload and manage site photos and videos."}</p></div></header>
  {canUpload&&<MediaUploadForm sites={sites} reports={reportOptions}/>}
  <section><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Media Library</h2><span className="text-xs text-slate-500">{media.length} files</span></div>
  {!media.length?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No site media is available yet.</div>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{media.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex h-52 items-center justify-center bg-slate-100">{item.media_type==="video"?<video src={item.secure_url} controls preload="metadata" className="h-full w-full object-contain"/>:<img src={item.secure_url} alt={`Site media for ${siteNames.get(item.site_id)||"construction site"}`} className="h-full w-full object-cover"/>}</div><div className="p-4"><h3 className="font-semibold text-slate-900">{siteNames.get(item.site_id)||"Construction Site"}</h3><p className="mt-1 text-xs text-slate-500">{item.media_type} · {new Date(item.created_at).toLocaleString()}</p><div className="mt-4 flex items-center justify-between"><a href={item.secure_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline">Open file <ExternalLink size={14}/></a>{canDelete&&<form action={deleteSiteMedia}><input type="hidden" name="mediaId" value={item.id}/><button className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"><Trash2 size={13}/> Remove</button></form>}</div></div></article>)}</div>}</section>
 </main>;
}
