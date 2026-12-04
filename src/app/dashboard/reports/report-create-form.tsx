"use client";

import { useActionState } from "react";
import { createSiteReport, type FormState } from "./actions";

const initialState: FormState = { success: false, message: "" };

type SiteOption = { id: string; name: string };

export default function ReportCreateForm({ sites }: { sites: SiteOption[] }) {
  const [state, formAction, pending] = useActionState(createSiteReport, initialState);

  if (sites.length === 0) {
    return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">You need an assigned construction site before creating a report.</p>;
  }

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="font-semibold text-slate-900">Create Daily Progress Report</h2>
        <p className="mt-1 text-sm text-slate-500">Submit progress for one of your assigned sites.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Assigned site
          <select name="siteId" required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
            {sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Report date
          <input name="reportDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Work status
          <select name="status" defaultValue="In Progress" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
            <option>In Progress</option>
            <option>Completed</option>
            <option>Delayed</option>
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Work completed
          <textarea name="workCompleted" required rows={4} placeholder="Describe the work completed today..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Additional notes (optional)
          <textarea name="notes" rows={3} placeholder="Delays, materials, safety observations, or other notes..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
      </div>
      {state.message && <p role="status" className={`rounded-lg p-3 text-sm ${state.success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{state.message}</p>}
      <button disabled={pending} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? "Saving report..." : "Submit Report"}
      </button>
    </form>
  );
}
