"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LogIn, UserPlus, ArrowLeft, ShieldCheck } from "lucide-react";
import { ChildlyLogo } from "./ChildlyLogo";

interface ParentAuthCardProps {
  onSuccess: () => void;
}

export function ParentAuthCard({ onSuccess }: ParentAuthCardProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pinCode, setPinCode] = useState("1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email: email.trim().toLowerCase(), password }
          : {
              name: name.trim(),
              email: email.trim().toLowerCase(),
              password,
              pinCode: pinCode.trim() || "1234",
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: { error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { error?: string }) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(
          data.error ||
            (res.status >= 500
              ? "Server took too long. Please try again in a moment."
              : "Authentication failed.")
        );
        return;
      }
      onSuccess();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 p-4">
      <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ChildlyLogo size="sm" showText={false} />
            <div>
              <Link
                href="/"
                className="text-lg font-extrabold text-stone-900 hover:text-amber-700"
              >
                childly Parent Account
              </Link>
              <p className="text-xs text-stone-500">
                Sign in to manage weekly schedules &amp; filters
              </p>
            </div>
          </div>

          <Link
            href="/watch"
            className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kids Mode
          </Link>
        </div>

        {/* Mode Tabs */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              mode === "login"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              mode === "register"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Parent Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sumit Varpe"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Password {mode === "register" && "(min 6 characters)"}
            </label>
            <input
              type="password"
              required
              minLength={mode === "register" ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Kids-Lock PIN (4–6 digits, used to switch back from Kids Mode)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                pattern="\d{4,6}"
                maxLength={6}
                value={pinCode}
                onChange={(e) =>
                  setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="1234"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-bold tracking-widest text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading
              ? mode === "login"
                ? "Logging in..."
                : "Creating account..."
              : mode === "login"
                ? "Log In to Parent Dashboard"
                : "Create Parent Account"}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
          Each parent account keeps its own private Weekly Schedule, curated
          Shorts &amp; Reels catalog, and Blocklist rules.
        </p>
      </div>
    </div>
  );
}
