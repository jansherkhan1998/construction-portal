
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setLoading(false);
        setError("");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    setLoading(true);
    setError("");

    const supabase = createClient();

    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });

      if (error) {
        setError(error.message);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        className="nav-item w-full text-left disabled:opacity-50"
      >
        <LogOut size={19} />
        <span className="nav-label">
          {loading ? "Logging out..." : "Logout"}
        </span>
      </button>

      {error && (
        <p className="text-xs text-red-400 mt-2 px-3">
          {error}
        </p>
      )}
    </div>
  );
}
