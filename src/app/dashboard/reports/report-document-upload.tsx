"use client";

import { useState, type FormEvent } from "react";
import { createReportDocumentSignature, saveReportDocument } from "./actions";

const ACCEPTED = ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt";
const MAX_SIZE = 10 * 1024 * 1024;

export default function ReportDocumentUpload({ reportId }: { reportId: string }) {
  const [pending,setPending]=useState(false);
  const [progress,setProgress]=useState(0);
  const [message,setMessage]=useState("");
  const [success,setSuccess]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");setSuccess(false);setProgress(0);
    const form=event.currentTarget;
    const file=(new FormData(form).get("document")) as File|null;
    if(!file||!file.size){setMessage("Choose a document to attach.");return;}
    const extension=file.name.split(".").pop()?.toLowerCase()||"";
    if(!ACCEPTED.split(",").some((item)=>item===`.${extension}`)){setMessage("Supported formats: PDF, Word, PowerPoint, Excel, CSV and TXT.");return;}
    if(file.size>MAX_SIZE){setMessage("The maximum document size is 10 MB.");return;}
    setPending(true);
    try {
      const signed=await createReportDocumentSignature(reportId,file.name);
      if("error" in signed)throw new Error(signed.error);
      const body=new FormData();
      body.set("file",file);body.set("api_key",signed.apiKey);body.set("timestamp",signed.timestamp);
      body.set("folder",signed.folder);body.set("allowed_formats",signed.allowedFormats);body.set("use_filename","true");body.set("signature",signed.signature);
      const uploaded=await new Promise<{public_id:string;secure_url:string;bytes:number}>((resolve,reject)=>{
        const request=new XMLHttpRequest();
        request.open("POST",`https://api.cloudinary.com/v1_1/${signed.cloudName}/raw/upload`);
        request.upload.onprogress=(event)=>{if(event.lengthComputable)setProgress(Math.round(event.loaded/event.total*100));};
        request.onload=()=>{
          let result:{public_id?:string;secure_url?:string;bytes?:number;error?:{message?:string}};try{result=JSON.parse(request.responseText);}catch{reject(new Error("Cloudinary returned an unreadable response."));return;}
          if(request.status<200||request.status>=300){reject(new Error(result?.error?.message||"Document upload failed."));return;}
          if(!result.public_id||!result.secure_url||typeof result.bytes!=="number"){reject(new Error("Cloudinary returned incomplete upload details."));return;}resolve({public_id:result.public_id,secure_url:result.secure_url,bytes:result.bytes});
        };
        request.onerror=()=>reject(new Error("Network error while uploading the document."));
        request.send(body);
      });
      const saved=await saveReportDocument({reportId,publicId:uploaded.public_id,secureUrl:uploaded.secure_url,bytes:uploaded.bytes,fileName:file.name});
      if(!saved.success)throw new Error(saved.message);
      setSuccess(true);setMessage(saved.message);setProgress(100);form.reset();
    } catch(error) {
      setSuccess(false);setMessage(error instanceof Error?error.message:"Document upload failed.");
    } finally {setPending(false);}
  }

  return <form onSubmit={submit} className="mt-4 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-4">
    <p className="text-sm font-semibold text-slate-800">Report documents</p>
    <p className="mt-1 text-xs text-slate-500">Attach PDF, Word, PowerPoint, Excel, CSV or TXT files (up to 20 MB).</p>
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <input name="document" type="file" required accept={ACCEPTED} disabled={pending} className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-white file:px-3 file:py-2 file:font-medium file:text-blue-700"/>
      <button type="submit" disabled={pending} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending?`Uploading... ${progress}%`:"Attach Document"}</button>
    </div>
    {pending&&<div className="mt-3 h-1.5 overflow-hidden rounded-full bg-blue-100"><div className="h-full bg-blue-600" style={{width:`${progress}%`}}/></div>}
    {message&&<p role="status" className={`mt-2 text-xs ${success?"text-emerald-700":"text-red-700"}`}>{message}</p>}
  </form>;
}
