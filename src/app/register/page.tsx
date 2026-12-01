"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("site_engineer");
  const [site, setSite] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function register(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (role === "site_engineer" && !site.trim()) {
      setMessage("Please enter your construction site.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: name.trim(),
            requested_role: role,
            requested_site_name:
              role === "site_engineer" ? site.trim() : null,
          },
        },
      });

      if (error) throw error;

      setMessage(
        "Registration submitted successfully. Please verify your email if requested. Your account will remain pending until an administrator approves it."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <form
        onSubmit={register}
        className="bg-white w-full max-w-lg rounded-2xl shadow-lg p-8 space-y-5"
      >
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            BuildTrack
          </h1>
          <p className="text-slate-500 mt-2">
            Create your employee account
          </p>
        </div>

        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          className="w-full border rounded-lg p-3"
        />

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
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (minimum 8 characters)"
          className="w-full border rounded-lg p-3"
        />

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full border rounded-lg p-3 bg-white"
        >
          <option value="site_engineer">Site Engineer</option>
          <option value="planning_manager">Planning Manager</option>
        </select>

        {role === "site_engineer" && (
          <input
            required
            value={site}
            onChange={(e) => setSite(e.target.value)}
            placeholder="Requested construction site"
            className="w-full border rounded-lg p-3"
          />
        )}

        <button
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Register"}
        </button>

        {message && (
          <p className="text-sm text-blue-700 break-words">
            {message}
          </p>
        )}

        <p className="text-center text-sm text-slate-500">
          Already registered?{" "}
          <Link href="/login" className="text-blue-600 font-semibold">
            Login
          </Link>
        </p>
      </form>
    </main>
  );
}
