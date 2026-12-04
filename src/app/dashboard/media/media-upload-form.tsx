"use client";

import { useActionState } from "react";
import { uploadSiteMedia, type FormState } from "../reports/actions";

const initialState: FormState = { success: false, message: "" };

type ReportOption = {
  id: string;
  siteName: string;
  reportDate: string;
  workCompleted: string;
};

export default function MediaUploadForm({ reports }: { reports: ReportOption[] }) {
  const [state, formAction, pending] = useActionState(uploadSiteMedia, initialState);

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="font-semibold text-slate-900">Upload New Site Material</h2>
        <p className="mt-1 text-sm text-slate-500">Attach photos or videos to a daily progress report from your assigned site.</p>
      </div>
      {reports.length === 0 ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Create a daily progress report first. Media must be linked to a report.</p>
      ) : (
        <>
          <label className="block text-sm font-medium text-slate-700">
            Related daily report
            <select name="reportId" required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              {reports.map((report) => (
                <option key={report.id} value={report.id}>
                  {report.siteName} · {new Date(report.reportDate).toLocaleDateString()} · {report.workCompleted.slice(0, 65)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Select photos or videos
            <input name="file" type="file" required accept="image/*,video/*" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700" />
            <span className="mt-1 block text-xs font-normal text-slate-500">One file per upload · Maximum 25 MB.</span>
          </label>
          {state.message && <p role="status" className={`rounded-lg p-3 text-sm ${state.success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{state.message}</p>}
          <button disabled={pending} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? "Uploading..." : "Upload Material"}
          </button>
        </>
      )}
      {reports.length === 0 && state.message && <p role="status" className="text-sm text-red-700">{state.message}</p>}
    </form>
  );
}
