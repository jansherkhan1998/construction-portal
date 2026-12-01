"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const redirectTo =
        `${window.location.origin}/auth/callback?next=/reset-password`;

      const { error } =
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo,
        });

      if (error) throw error;

      setMessage(
        "Password reset email sent. Please check your Gmail inbox."
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to send password reset email."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <form
        onSubmit={submit}
        className="bg-white w-full max-w-md rounded-2xl shadow-lg p-8 space-y-5"
      >
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            BuildTrack
          </h1>

          <h2 className="text-xl font-semibold mt-5">
            Forgot Password?
          </h2>

          <p className="text-slate-500 mt-2 text-sm">
            Enter your registered email address to receive a password reset link.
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

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Sending..." : "Send Reset Link"}
        </button>

        {message && (
          <p className="text-sm text-blue-700 break-words">
            {message}
          </p>
        )}

        <Link
          href="/login"
          className="block text-center text-blue-600 text-sm"
        >
          Back to Login
        </Link>
      </form>
    </main>
  );
}
