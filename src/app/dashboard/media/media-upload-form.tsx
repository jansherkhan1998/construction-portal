"use client";

import { useMemo, useState, type FormEvent } from "react";
import { createCloudinaryUploadSignature, saveUploadedMedia } from "../reports/actions";

type SiteOption = { id: string; name: string };
type ReportOption = { id: string; siteId: string; reportDate: string; workCompleted: string };

export default function MediaUploadForm({ sites, reports }: { sites: SiteOption[]; reports: ReportOption[] }) {
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [selectedSite, setSelectedSite] = useState(sites[0]?.id ?? "");

  const availableReports = useMemo(
    () => reports.filter((report) => report.siteId === selectedSite),
    [reports, selectedSite]
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess(false);
    setProgress(0);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const siteId = String(formData.get("siteId") || "");
    const reportId = String(formData.get("reportId") || "");
    const file = formData.get("file");

    if (!siteId) { setMessage("Select the assigned site for this upload."); return; }
    if (!(file instanceof File) || file.size === 0) { setMessage("Choose a photo or video to upload."); return; }
    const resourceType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
    if (!resourceType) { setMessage("Only JPG, PNG, WEBP, GIF, MP4, MOV and WEBM files are supported."); return; }
    const maxBytes = resourceType === "image" ? 10 * 1024 * 1024 : 100 * 1024 * 1024;
    if (file.size > maxBytes) { setMessage(resourceType === "image" ? "Images must be 10 MB or smaller." : "Videos must be 100 MB or smaller."); return; }

    setPending(true);
    try {
      const signed = await createCloudinaryUploadSignature(siteId, reportId || undefined, resourceType);
      if ("error" in signed) throw new Error(signed.error);

      const uploadData = new FormData();
      uploadData.set("file", file);
      uploadData.set("api_key", signed.apiKey);
      uploadData.set("timestamp", signed.timestamp);
      uploadData.set("folder", signed.folder);
      uploadData.set("allowed_formats", signed.allowedFormats);
      uploadData.set("use_filename", "true");
      uploadData.set("signature", signed.signature);

      const uploadedAsset = await new Promise<{
        public_id: string; secure_url: string; resource_type: string; bytes: number;
      }>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", `https://api.cloudinary.com/v1_1/${signed.cloudName}/${signed.resourceType}/upload`);
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onload = () => {
          let response: { public_id?: string; secure_url?: string; resource_type?: string; bytes?: number; error?: { message?: string } };
          try { response = JSON.parse(request.responseText); }
          catch { reject(new Error("Cloudinary returned an unreadable response.")); return; }
          if (request.status < 200 || request.status >= 300) {
            reject(new Error(response?.error?.message || "Cloudinary upload failed.")); return;
          }
          if (!response.public_id || !response.secure_url || response.resource_type !== signed.resourceType || typeof response.bytes !== "number") {
            reject(new Error("Cloudinary returned incomplete upload details.")); return;
          }
          resolve({ public_id: response.public_id, secure_url: response.secure_url, resource_type: response.resource_type, bytes: response.bytes });
        };
        request.onerror = () => reject(new Error("Network error while uploading to Cloudinary."));
        request.send(uploadData);
      });

      const saved = await saveUploadedMedia({
        siteId, reportId: reportId || undefined, publicId: uploadedAsset.public_id,
        secureUrl: uploadedAsset.secure_url, resourceType: uploadedAsset.resource_type, bytes: uploadedAsset.bytes,
      });
      if (!saved.success) throw new Error(saved.message);
      setSuccess(true);
      setMessage(saved.message);
      setProgress(100);
      form.reset();
      setSelectedSite(sites[0]?.id ?? "");
    } catch (error) {
      setSuccess(false);
      setMessage(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="font-semibold text-slate-900">Upload New Site Material</h2>
        <p className="mt-1 text-sm text-slate-500">Upload photos or videos to an assigned site, either independently or linked to a daily progress report.</p>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Construction site
        <select name="siteId" required value={selectedSite} onChange={(event) => setSelectedSite(event.target.value)}
          disabled={pending || sites.length === 0}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:bg-slate-100">
          {sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Related daily report <span className="font-normal text-slate-500">(optional)</span>
        <select name="reportId" disabled={pending || !selectedSite}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:bg-slate-100">
          <option value="">Upload independently — no report</option>
          {availableReports.map((report) => (
            <option key={report.id} value={report.id}>
              {new Date(report.reportDate).toLocaleDateString()} · {report.workCompleted.slice(0, 65)}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Select photos or videos
        <input name="file" type="file" required disabled={pending || sites.length === 0} accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700 disabled:bg-slate-100" />
        <span className="mt-1 block text-xs font-normal text-slate-500">One file per upload · Images up to 10 MB and videos up to 100 MB.</span>
      </label>
      {pending && <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} /></div>}
      {message && <p role="status" className={`rounded-lg p-3 text-sm ${success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{message}</p>}
      <button type="submit" disabled={pending || sites.length === 0}
        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? `Uploading... ${progress}%` : "Upload Material"}
      </button>
    </form>
  );
}
