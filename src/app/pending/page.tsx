"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PendingPage() {
  const router = useRouter();

  async function logout() {
    const supabase = createClient();

    await supabase.auth.signOut();

    router.push("/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-lg p-8 text-center">
        <div className="text-5xl mb-5">⏳</div>

        <h1 className="text-2xl font-bold text-slate-900">
          Registration Pending
        </h1>

        <p className="text-slate-500 mt-4 leading-7">
          Your BuildTrack account has been created successfully.
          Your registration is currently waiting for approval
          from the Top Administrator.
        </p>

        <p className="text-sm text-blue-700 mt-5">
          You will be able to access your workspace after approval.
        </p>

        <button
          onClick={logout}
          className="mt-7 w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 font-semibold"
        >
          Logout
        </button>
      </div>
    </main>
  );
}
