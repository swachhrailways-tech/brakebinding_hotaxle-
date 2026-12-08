"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, TrainFront, User } from "lucide-react";

const VALID_EMAIL = "tester@example.com";
const VALID_PASSWORD = "123456";
const AUTH_COOKIE = "sc_auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (email.trim() === VALID_EMAIL && password === VALID_PASSWORD) {
      const maxAge = 60 * 60 * 24 * 7; // 7 days
      document.cookie = `${AUTH_COOKIE}=1; path=/; max-age=${maxAge}; SameSite=Lax`;
      router.push("/");
      router.refresh();
    } else {
      setError("Invalid username or password.");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F2A5C] text-white shadow-sm">
            <TrainFront className="h-6 w-6 text-[#1A9DF8]" />
          </div>
          <h1 className="mt-3 text-lg font-bold text-[#0F2A5C]">
            Smart Coach Monitor
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Sign in to access the dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tester@example.com"
                autoComplete="username"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#0F2A5C] py-2.5 text-sm font-semibold text-white transition hover:bg-[#163a7d]"
          >
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
