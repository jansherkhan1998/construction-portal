"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  success: boolean;
  message: string;
};

async function getApprovedEngineer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, error: "Please sign in again." };

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (error || profile?.status !== "approved" || profile.role !== "site_engineer") {
    return {
      supabase,
      user: null,
      error: "Only approved Site Engineers can add reports or upload site media.",
    };
  }

  return { supabase, user, error: null };
}

export async function createSiteReport(
  _previousState: FormState,
  formData: FormData
): Promise<FormState> {
  const { supabase, user, error: authError } = await getApprovedEngineer();
  if (!user) return { success: false, message: authError || "Not authorized." };

  const siteId = String(formData.get("siteId") || "");
  const reportDate = String(formData.get("reportDate") || "");
  const status = String(formData.get("status") || "submitted");
  const workCompleted = String(formData.get("workCompleted") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!siteId || !/^\d{4}-\d{2}-\d{2}$/.test(reportDate) || !workCompleted || !["draft", "submitted"].includes(status)) {
    return { success: false, message: "Select a site, enter a valid date, and describe the completed work." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("site_members")
    .select("id")
    .eq("site_id", siteId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    return { success: false, message: "You can only create reports for sites assigned to your account." };
  }

  const { error } = await supabase.from("daily_progress_reports").insert({
    site_id: siteId,
    author_id: user.id,
    report_date: reportDate,
    status,
    work_completed: workCompleted,
    notes: notes || null,
  });

  if (error) return { success: false, message: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/media");
  return { success: true, message: "Daily progress report saved successfully." };
}

export async function uploadSiteMedia(
  _previousState: FormState,
  formData: FormData
): Promise<FormState> {
  const { supabase, user, error: authError } = await getApprovedEngineer();
  if (!user) return { success: false, message: authError || "Not authorized." };

  const reportId = String(formData.get("reportId") || "");
  const file = formData.get("file");

  if (!reportId || !(file instanceof File) || file.size === 0) {
    return { success: false, message: "Choose a daily report and a file to upload." };
  }

  if (file.size > 25 * 1024 * 1024) {
    return { success: false, message: "The maximum file size is 25 MB." };
  }

  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    return { success: false, message: "Only image and video files are supported." };
  }

  const { data: report, error: reportError } = await supabase
    .from("daily_progress_reports")
    .select("id, site_id")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError || !report) {
    return { success: false, message: "The selected report could not be found." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("site_members")
    .select("id")
    .eq("site_id", report.site_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    return { success: false, message: "You can only upload media to reports for your assigned sites." };
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      success: false,
      message: "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to your environment variables.",
    };
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = `buildtrack/sites/${report.site_id}`;
    const signatureBase = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash("sha1")
      .update(signatureBase + apiSecret)
      .digest("hex");

    const uploadData = new FormData();
    uploadData.set("file", file);
    uploadData.set("api_key", apiKey);
    uploadData.set("timestamp", timestamp);
    uploadData.set("folder", folder);
    uploadData.set("signature", signature);

    const cloudinaryResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      { method: "POST", body: uploadData }
    );

    const asset = await cloudinaryResponse.json();

    if (!cloudinaryResponse.ok) {
      return {
        success: false,
        message: asset?.error?.message || "Cloudinary could not upload this file.",
      };
    }

    const { error: insertError } = await supabase.from("dpr_media").insert({
      dpr_id: report.id,
      site_id: report.site_id,
      media_type: asset.resource_type || (file.type.startsWith("video/") ? "video" : "image"),
      cloudinary_public_id: asset.public_id,
      secure_url: asset.secure_url,
      bytes: asset.bytes ?? file.size,
    });

    if (insertError) {
      return {
        success: false,
        message: `The file reached Cloudinary, but its BuildTrack record could not be saved: ${insertError.message}`,
      };
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "The upload failed unexpectedly.",
    };
  }

  revalidatePath("/dashboard/media");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
  return { success: true, message: "Site media uploaded successfully." };
}
