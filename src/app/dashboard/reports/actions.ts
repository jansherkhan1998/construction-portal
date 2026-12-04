"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  success: boolean;
  message: string;
};

type EngineerContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string } | null;
  error: string | null;
};

async function getApprovedEngineer(): Promise<EngineerContext> {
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

async function getAssignedReport(reportId: string, userId: string, supabase: EngineerContext["supabase"]) {
  const { data: report, error: reportError } = await supabase
    .from("daily_progress_reports")
    .select("id, site_id")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError || !report) return { report: null, error: "The selected report could not be found." };

  const { data: membership, error: membershipError } = await supabase
    .from("site_members")
    .select("id")
    .eq("site_id", report.site_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (membershipError || !membership) {
    return { report: null, error: "You can only work with reports from your assigned sites." };
  }

  return { report, error: null };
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

export async function createCloudinaryUploadSignature(siteId: string, reportId?: string) {
  const { supabase, user, error: authError } = await getApprovedEngineer();
  if (!user) return { error: authError || "Not authorized." };
  if (!siteId) return { error: "Select one of your assigned sites." };

  const { data: membership, error: membershipError } = await supabase
    .from("site_members").select("id").eq("site_id", siteId).eq("user_id", user.id).maybeSingle();
  if (membershipError || !membership) return { error: "You can only upload media to sites assigned to your account." };

  if (reportId) {
    const { report, error } = await getAssignedReport(reportId, user.id, supabase);
    if (!report || report.site_id !== siteId) return { error: error || "Choose a report belonging to the selected site." };
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return { error: "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to your environment variables." };
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = `buildtrack/sites/${siteId}`;
  const signatureBase = `folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(signatureBase + apiSecret).digest("hex");

  return { cloudName, apiKey, timestamp, folder, signature };
}

export async function saveUploadedMedia(input: {
  siteId: string;
  reportId?: string;
  publicId: string;
  secureUrl: string;
  resourceType: string;
  bytes: number;
}): Promise<FormState> {
  const { supabase, user, error: authError } = await getApprovedEngineer();
  if (!user) return { success: false, message: authError || "Not authorized." };

  if (!input.siteId || !input.publicId || !input.secureUrl ||
      !["image", "video"].includes(input.resourceType) ||
      !Number.isFinite(input.bytes) || input.bytes <= 0) {
    return { success: false, message: "The uploaded file information is invalid." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("site_members").select("id").eq("site_id", input.siteId).eq("user_id", user.id).maybeSingle();
  if (membershipError || !membership) {
    return { success: false, message: "You can only upload media to sites assigned to your account." };
  }

  if (input.reportId) {
    const { report, error } = await getAssignedReport(input.reportId, user.id, supabase);
    if (!report || report.site_id !== input.siteId) {
      return { success: false, message: error || "Choose a report belonging to the selected site." };
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName || !input.secureUrl.startsWith(`https://res.cloudinary.com/${cloudName}/`)) {
    return { success: false, message: "The uploaded file URL is not from the configured Cloudinary account." };
  }

  const { error: insertError } = await supabase.from("dpr_media").insert({
    dpr_id: input.reportId || null,
    site_id: input.siteId,
    media_type: input.resourceType,
    cloudinary_public_id: input.publicId,
    secure_url: input.secureUrl,
    bytes: Math.round(input.bytes),
  });

  if (insertError) return { success: false, message: insertError.message };

  revalidatePath("/dashboard/media");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
  return { success: true, message: "Site media uploaded successfully." };
}
