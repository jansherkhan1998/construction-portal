"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FormState = { success: boolean; message: string };

async function getActor() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, role: null as string | null, error: "Please sign in again." };
  const { data: profile, error } = await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
  if (error || profile?.status !== "approved") return { supabase, user: null, role: null, error: "Your account is not approved." };
  return { supabase, user, role: profile.role as string, error: null };
}

async function canManageReports() {
  const actor = await getActor();
  if (!actor.user || !["top_admin","planning_manager"].includes(actor.role || "")) return { ...actor, error: "Only Top Admins and Planning Managers can manage reports." };
  return actor;
}

export async function createSiteReport(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await getActor();
  const { supabase, user, role, error } = actor;
  if (!user) return { success:false, message:error || "Not authorized." };
  if (!["top_admin","planning_manager","site_engineer"].includes(role || "")) {
    return { success:false, message:"You are not allowed to create reports." };
  }
  const siteId=String(formData.get("siteId")||"");
  const reportDate=String(formData.get("reportDate")||"");
  const status=String(formData.get("status")||"submitted");
  const workCompleted=String(formData.get("workCompleted")||"").trim();
  const notes=String(formData.get("notes")||"").trim();
  if (!siteId || !/^\d{4}-\d{2}-\d{2}$/.test(reportDate) || !workCompleted || !["draft","submitted"].includes(status)) return {success:false,message:"Complete the required report fields."};
  const {error:insertError}=await supabase.from("daily_progress_reports").insert({site_id:siteId,author_id:user.id,report_date:reportDate,status,work_completed:workCompleted,delays_notes:notes||null});
  if(insertError)return{success:false,message:insertError.code==="23505"?"You have already created a report for this site and date. Open your existing report to update it.":insertError.message};
  revalidatePath("/dashboard/reports"); revalidatePath("/dashboard");
  return{success:true,message:"Daily progress report created."};
}

export async function updateSiteReport(formData: FormData): Promise<void> {
  const {supabase,user,role,error}=await getActor();
  if(!user)throw new Error(error||"Not authorized.");
  const id=String(formData.get("reportId")||"");
  const reportDate=String(formData.get("reportDate")||"");
  const status=String(formData.get("status")||"submitted");
  const workCompleted=String(formData.get("workCompleted")||"").trim();
  const notes=String(formData.get("notes")||"").trim();
  if(!id||!/^\\d{4}-\\d{2}-\\d{2}$/.test(reportDate)||!workCompleted||!["draft","submitted"].includes(status))throw new Error("Check the report fields.");
  const {data:report,error:readError}=await supabase.from("daily_progress_reports").select("id,site_id,author_id").eq("id",id).maybeSingle();
  if(readError||!report)throw new Error("Report not found.");
  if(role==="site_engineer"&&report.author_id!==user.id)throw new Error("You can only edit reports you created.");
  if(!["top_admin","planning_manager","site_engineer"].includes(role||""))throw new Error("Not authorized.");
  const {error:updateError}=await supabase.from("daily_progress_reports").update({report_date:reportDate,status,work_completed:workCompleted,delays_notes:notes||null}).eq("id",id);
  if(updateError)throw new Error(updateError.code==="23505"?"A report already exists for this site, date and author.":updateError.message);
  revalidatePath("/dashboard/reports"); revalidatePath("/dashboard");
}

export async function deleteSiteReport(formData: FormData): Promise<void> {
  const {supabase,user,error}=await canManageReports();
  if(!user)throw new Error(error||"Not authorized.");
  const id=String(formData.get("reportId")||"");
  if(!id)throw new Error("Report not specified.");
  const {error:deleteError}=await supabase.from("daily_progress_reports").delete().eq("id",id);
  if(deleteError)throw new Error(deleteError.message);
  revalidatePath("/dashboard/reports"); revalidatePath("/dashboard/media"); revalidatePath("/dashboard");
}

const MEDIA_LIMITS = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 } as const;
const MEDIA_FORMATS = {
  image: "gif,jpeg,jpg,png,webp",
  video: "mov,mp4,webm",
} as const;

function isAssetInFolder(publicId: string, folder: string) {
  return publicId.startsWith(\`\${folder}/\`) &&
    !publicId.split("/").some((part) => part === "." || part === "..") &&
    !publicId.includes("\\\\");
}

function isCloudinaryUrl(url: string, cloudName: string, resourceType: "image" | "video" | "raw") {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.startsWith(\`/\${cloudName}/\${resourceType}/upload/\`);
  } catch {
    return false;
  }
}

export async function createCloudinaryUploadSignature(
  siteId: string,
  reportId?: string,
  resourceType?: "image" | "video",
) {
  const {supabase,user,role,error}=await getActor();
  if(!user)return{error:error||"Not authorized."};
  if(!["top_admin","site_engineer"].includes(role||""))return{error:"Only Top Admins and assigned Site Engineers can upload site media."};
  if(!siteId||!resourceType)return{error:"Select a site and a supported file type."};
  if(role==="site_engineer"){
    const {data:membership,error:membershipError}=await supabase.from("site_members").select("id").eq("site_id",siteId).eq("user_id",user.id).maybeSingle();
    if(membershipError||!membership)return{error:"You can only upload to your assigned sites."};
  }
  if(reportId){
    const {data:report,error:reportError}=await supabase.from("daily_progress_reports").select("id,site_id,author_id").eq("id",reportId).eq("site_id",siteId).maybeSingle();
    if(reportError||!report)return{error:"Choose a report belonging to this site."};
    if(role==="site_engineer"&&report.author_id!==user.id)return{error:"You can only attach files to reports you created."};
  }
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
  if(!cloudName||!apiKey||!apiSecret)return{error:"Cloudinary is not configured."};
  const folder=\`buildtrack/sites/\${siteId}\`;
  const allowedFormats=MEDIA_FORMATS[resourceType];
  const timestamp=Math.floor(Date.now()/1000).toString();
  const signature=createHash("sha1").update(\`allowed_formats=\${allowedFormats}&folder=\${folder}&timestamp=\${timestamp}&use_filename=true\${apiSecret}\`).digest("hex");
  return{cloudName,apiKey,timestamp,folder,signature,allowedFormats,resourceType};
}

export async function saveUploadedMedia(input:{siteId:string;reportId?:string;publicId:string;secureUrl:string;resourceType:string;bytes:number}):Promise<FormState>{
  const {supabase,user,role,error}=await getActor();
  if(!user)return{success:false,message:error||"Not authorized."};
  if(!["top_admin","site_engineer"].includes(role||""))return{success:false,message:"Only Top Admins and Site Engineers can upload media."};
  if(!input.siteId||!input.publicId||!input.secureUrl||!["image","video"].includes(input.resourceType)||!Number.isSafeInteger(input.bytes)||input.bytes<=0)
    return{success:false,message:"Invalid uploaded file information."};
  const resourceType=input.resourceType as "image"|"video";
  if(input.bytes>MEDIA_LIMITS[resourceType])return{success:false,message:resourceType==="image"?"Images must be 10 MB or smaller.":"Videos must be 100 MB or smaller."};
  if(role==="site_engineer"){
    const {data:membership,error:membershipError}=await supabase.from("site_members").select("id").eq("site_id",input.siteId).eq("user_id",user.id).maybeSingle();
    if(membershipError||!membership)return{success:false,message:"You can only upload to your assigned sites."};
  }
  if(input.reportId){
    const {data:report,error:reportError}=await supabase.from("daily_progress_reports").select("id,site_id,author_id").eq("id",input.reportId).eq("site_id",input.siteId).maybeSingle();
    if(reportError||!report)return{success:false,message:"Selected report does not belong to this site."};
    if(role==="site_engineer"&&report.author_id!==user.id)return{success:false,message:"You can only attach files to reports you created."};
  }
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME;
  const folder=\`buildtrack/sites/\${input.siteId}\`;
  if(!cloudName||!isCloudinaryUrl(input.secureUrl,cloudName,resourceType)||!isAssetInFolder(input.publicId,folder))
    return{success:false,message:"The uploaded asset is not in this site's authorized Cloudinary folder."};
  const {error:insertError}=await supabase.from("dpr_media").insert({
    dpr_id:input.reportId||null,site_id:input.siteId,uploaded_by:user.id,media_type:resourceType,
    cloudinary_public_id:input.publicId,secure_url:input.secureUrl,bytes:input.bytes
  });
  if(insertError)return{success:false,message:insertError.message};
  revalidatePath("/dashboard/media");revalidatePath("/dashboard/reports");revalidatePath("/dashboard");
  return{success:true,message:"Site media uploaded successfully."};
}

export async function deleteSiteMedia(formData:FormData):Promise<void>{
  const {supabase,user,role,error}=await getActor();
  if(!user)throw new Error(error||"Not authorized.");
  if(!["top_admin","site_engineer"].includes(role||""))throw new Error("Only Top Admins and Site Engineers can remove media.");
  const id=String(formData.get("mediaId")||"");
  const {data:item,error:readError}=await supabase.from("dpr_media").select("id,site_id,media_type,cloudinary_public_id,uploaded_by").eq("id",id).maybeSingle();
  if(readError||!item)throw new Error("Media item not found.");
  if(role==="site_engineer"){
    const {data:membership}=await supabase.from("site_members").select("id").eq("site_id",item.site_id).eq("user_id",user.id).maybeSingle();
    if(!membership||item.uploaded_by!==user.id)throw new Error("You can only remove media that you uploaded to your assigned sites.");
  }
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
  if(!cloudName||!apiKey||!apiSecret)throw new Error("Cloudinary is not configured.");
  if(!isAssetInFolder(item.cloudinary_public_id,`buildtrack/sites/${item.site_id}`))throw new Error("This asset is outside the site's Cloudinary folder.");
  const expectedFolder=item.dpr_id?`buildtrack/sites/${item.site_id}/reports/${item.dpr_id}`:`buildtrack/sites/${item.site_id}`;
  if(!isAssetInFolder(item.cloudinary_public_id,expectedFolder))throw new Error("This document is outside its authorized Cloudinary folder.");
  const timestamp=Math.floor(Date.now()/1000).toString();
  const signature=createHash("sha1").update(`public_id=${item.cloudinary_public_id}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  const endpoint=`https://api.cloudinary.com/v1_1/${cloudName}/${item.media_type}/destroy`;
  const body=new URLSearchParams({public_id:item.cloudinary_public_id,timestamp,api_key:apiKey,signature});
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
  const result=await response.json() as {result?:string;error?:{message?:string}};
  if(!response.ok||!["ok","not found"].includes(result.result||""))throw new Error(result.error?.message||"Cloudinary could not delete this file.");
  const {error:deleteError}=await supabase.from("dpr_media").delete().eq("id",id);
  if(deleteError)throw new Error(deleteError.message);
  revalidatePath("/dashboard/media");revalidatePath("/dashboard");
}


const REPORT_DOCUMENT_TYPES = new Set(["pdf","doc","docx","ppt","pptx","xls","xlsx","csv","txt"]);
const REPORT_DOCUMENT_TYPES = new Set(["pdf","doc","docx","ppt","pptx","xls","xlsx","csv","txt"]);
const REPORT_DOCUMENT_FORMATS = "csv,doc,docx,pdf,ppt,pptx,txt,xls,xlsx";
const MAX_RAW_BYTES = 10 * 1024 * 1024;

async function getReportDocumentAccess(reportId: string) {
  const actor=await getActor();
  if(!actor.user)return{...actor,report:null,error:actor.error||"Not authorized."};
  if(!["top_admin","planning_manager","site_engineer"].includes(actor.role||""))
    return{...actor,report:null,error:"You are not allowed to attach documents."};
  const {data:report,error:reportError}=await actor.supabase.from("daily_progress_reports").select("id,site_id,author_id").eq("id",reportId).maybeSingle();
  if(reportError||!report)return{...actor,report:null,error:"Report not found."};
  if(actor.role==="site_engineer"&&report.author_id!==actor.user.id)
    return{...actor,report:null,error:"You can only attach documents to reports you created."};
  return{...actor,report,error:null};
}

export async function createReportDocumentSignature(reportId: string, fileName: string) {
  const access=await getReportDocumentAccess(reportId);
  if(!access.user||!access.report)return{error:access.error||"Not authorized."};
  const extension=fileName.split(".").pop()?.toLowerCase()||"";
  if(!REPORT_DOCUMENT_TYPES.has(extension))return{error:"Supported formats: PDF, Word, PowerPoint, Excel, CSV and TXT."};
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
  if(!cloudName||!apiKey||!apiSecret)return{error:"Cloudinary is not configured."};
  const folder=\`buildtrack/sites/\${access.report.site_id}/reports/\${reportId}\`;
  const timestamp=Math.floor(Date.now()/1000).toString();
  const signature=createHash("sha1").update(\`allowed_formats=\${REPORT_DOCUMENT_FORMATS}&folder=\${folder}&timestamp=\${timestamp}&use_filename=true\${apiSecret}\`).digest("hex");
  return{cloudName,apiKey,timestamp,folder,signature,allowedFormats:REPORT_DOCUMENT_FORMATS};
}

export async function saveReportDocument(input:{reportId:string;publicId:string;secureUrl:string;bytes:number;fileName:string}):Promise<FormState>{
  const access=await getReportDocumentAccess(input.reportId);
  if(!access.user||!access.report)return{success:false,message:access.error||"Not authorized."};
  const extension=input.fileName.split(".").pop()?.toLowerCase()||"";
  if(!input.publicId||!input.secureUrl||!REPORT_DOCUMENT_TYPES.has(extension)||!Number.isSafeInteger(input.bytes)||input.bytes<=0||input.bytes>MAX_RAW_BYTES)
    return{success:false,message:"Invalid document. Supported formats are PDF, Word, PowerPoint, Excel, CSV and TXT (maximum 10 MB)."};
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME;
  const folder=\`buildtrack/sites/\${access.report.site_id}/reports/\${input.reportId}\`;
  if(!cloudName||!isCloudinaryUrl(input.secureUrl,cloudName,"raw")||!isAssetInFolder(input.publicId,folder))
    return{success:false,message:"The document is not in the authorized Cloudinary report folder."};
  const {error:insertError}=await access.supabase.from("dpr_media").insert({
    dpr_id:input.reportId,site_id:access.report.site_id,uploaded_by:access.user.id,media_type:"raw",
    cloudinary_public_id:input.publicId,secure_url:input.secureUrl,bytes:input.bytes
  });
  if(insertError)return{success:false,message:insertError.message};
  revalidatePath("/dashboard/reports");revalidatePath("/dashboard/media");
  return{success:true,message:"Document attached to the report successfully."};
}

export async function deleteReportDocument(formData:FormData):Promise<void>{
  const {supabase,user,role,error}=await getActor();
  if(!user)throw new Error(error||"Not authorized.");
  if(!["top_admin","planning_manager","site_engineer"].includes(role||""))throw new Error("Not authorized.");
  const id=String(formData.get("mediaId")||"");
  if(!id)throw new Error("Document not specified.");
  const {data:item,error:readError}=await supabase.from("dpr_media").select("id,site_id,dpr_id,uploaded_by,media_type,cloudinary_public_id").eq("id",id).eq("media_type","raw").maybeSingle();
  if(readError||!item)throw new Error("Document not found.");
  if(role==="site_engineer"&&item.uploaded_by!==user.id)throw new Error("You can only remove documents that you uploaded.");
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
  if(!cloudName||!apiKey||!apiSecret)throw new Error("Cloudinary is not configured.");
  const timestamp=Math.floor(Date.now()/1000).toString();
  const signature=createHash("sha1").update(`public_id=${item.cloudinary_public_id}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  const response=await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/destroy`,{
    method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({public_id:item.cloudinary_public_id,timestamp,api_key:apiKey,signature})
  });
  const result=await response.json() as {result?:string;error?:{message?:string}};
  if(!response.ok||!["ok","not found"].includes(result.result||""))throw new Error(result.error?.message||"Cloudinary could not delete this document.");
  const {error:deleteError}=await supabase.from("dpr_media").delete().eq("id",id);
  if(deleteError)throw new Error(deleteError.message);
  revalidatePath("/dashboard/reports");revalidatePath("/dashboard/media");
}
