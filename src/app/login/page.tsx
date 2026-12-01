"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    const supabase = createClient();

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Unable to verify your account.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("status")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        await supabase.auth.signOut();
        throw new Error(
          "Your employee profile is not available. Contact your administrator."
        );
      }

      if (profile.status === "pending") {
        router.push("/pending");
        router.refresh();
        return;
      }

      if (profile.status !== "approved") {
        await supabase.auth.signOut();
        throw new Error(
          "Your account has not been approved. Contact your administrator."
        );
      }

      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Login failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <form
        onSubmit={login}
        className="bg-white w-full max-w-md rounded-2xl shadow-lg p-8 space-y-5"
      >
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            BuildTrack
          </h1>
          <p className="text-slate-500 mt-2">
            Employee Login
          </p>
        </div>

        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="w-full border rounded-lg p-3"
        />

        <input
          required
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full border rounded-lg p-3"
        />

        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-sm text-blue-600"
          >
            Forgot password?
          </Link>
        </div>

        <button
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>

        {message && (
          <p className="text-sm text-red-600 break-words">
            {message}
          </p>
        )}

        <p className="text-center text-sm text-slate-500">
          New employee?{" "}
          <Link
            href="/register"
            className="text-blue-600 font-semibold"
          >
            Register
          </Link>
        </p>
      </form>
    </main>
  );
}
