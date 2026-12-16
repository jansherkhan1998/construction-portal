"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function getActor() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: profile, error } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (error || profile?.status !== "approved") throw new Error("Your account is not authorized.");
  return { supabase, user, role: profile.role as string };
}

export async function submitSite(formData: FormData) {
  const { supabase, user, role } = await getActor();
  if (!["top_admin", "planning_manager", "site_engineer"].includes(role)) throw new Error("Not authorized.");
  const name = String(formData.get("name") || "").trim();
  const location = String(formData.get("location") || "").trim();
  if (!name) throw new Error("Site name is required.");
  const status = role === "top_admin" ? "approved" : "pending";
  const { error } = await supabase.from("construction_sites").insert({
    name, location: location || null, status, created_by: user.id, requested_by: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/sites");
  revalidatePath("/dashboard");
}

export async function reviewSite(formData: FormData) {
  const { supabase, role } = await getActor();
  if (role !== "top_admin") throw new Error("Only Top Admins can review site requests.");
  const siteId = String(formData.get("siteId") || "");
  const decision = String(formData.get("decision") || "");
  if (!siteId || !["approved", "rejected"].includes(decision)) throw new Error("Invalid site request.");
  const { error } = await supabase.from("construction_sites").update({ status: decision }).eq("id", siteId).eq("status", "pending");
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/sites");
  revalidatePath("/dashboard");
}

export async function updateSite(formData: FormData) {
  const { supabase, role } = await getActor();
  if (role !== "top_admin") throw new Error("Only Top Admins can edit site details.");
  const siteId = String(formData.get("siteId") || "");
  const name = String(formData.get("name") || "").trim();
  const location = String(formData.get("location") || "").trim();
  if (!siteId || !name) throw new Error("Site name is required.");
  const { error } = await supabase.from("construction_sites").update({ name, location: location || null }).eq("id", siteId);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/sites");
  revalidatePath("/dashboard");
}

export async function deleteSite(formData: FormData) {
  const { supabase, role } = await getActor();
  if (role !== "top_admin") throw new Error("Only Top Admins can delete sites.");
  const siteId = String(formData.get("siteId") || "");
  if (!siteId) throw new Error("Site was not specified.");
  const { error } = await supabase.from("construction_sites").delete().eq("id", siteId);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/sites");
  revalidatePath("/dashboard");
}
