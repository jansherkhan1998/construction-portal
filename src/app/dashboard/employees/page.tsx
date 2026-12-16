
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import EmployeesContent from "./employees-content";

function EmployeesLoading() {
  return (
    <div className="rounded-xl border bg-white p-10 text-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
      <p className="mt-4 text-sm text-slate-500">
        Loading employee management...
      </p>
    </div>
  );
}

async function EmployeesAccessGuard() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (
    error ||
    !profile ||
    profile.status !== "approved"
  ) {
    redirect("/login");
  }

  if (!["top_admin", "planning_manager"].includes(profile.role)) {
    redirect("/dashboard");
  }

  return <EmployeesContent />;
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<EmployeesLoading />}>
      <EmployeesAccessGuard />
    </Suspense>
  );
}
