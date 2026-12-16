"use client";

import { useActionState } from "react";
import { createSiteReport, type FormState } from "./actions";
const initialState:FormState={success:false,message:""};
type SiteOption={id:string;name:string};
export default function ReportCreateForm({sites}:{sites:SiteOption[]}){
 const [state,formAction,pending]=useActionState(createSiteReport,initialState);
 if(!sites.length)return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Create or approve a construction site before adding reports.</p>;
 return <form action={formAction} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
  <div><h2 className="font-semibold text-slate-900">Create Daily Progress Report</h2><p className="mt-1 text-sm text-slate-500">Record site progress for your construction team.</p></div>
  <div className="grid gap-4 sm:grid-cols-2">
   <label className="text-sm font-medium text-slate-700">Construction site<select name="siteId" required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">{sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label className="text-sm font-medium text-slate-700">Report date<input name="reportDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"/></label>
   <label className="text-sm font-medium text-slate-700">Status<select name="status" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="submitted">Submitted</option><option value="draft">Draft</option></select></label>
   <label className="text-sm font-medium text-slate-700 sm:col-span-2">Work completed<textarea name="workCompleted" required rows={4} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Describe completed work..."/></label>
   <label className="text-sm font-medium text-slate-700 sm:col-span-2">Additional notes<textarea name="notes" rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Delays, materials, safety observations..."/></label>
  </div>
  {state.message&&<p role="status" className={state.success?"rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800":"rounded-lg bg-red-50 p-3 text-sm text-red-700"}>{state.message}</p>}
  <button disabled={pending} className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending?"Saving...":"Create Report"}</button>
 </form>;
}
