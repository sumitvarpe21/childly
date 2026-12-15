"use client";

import React, { useEffect, useState } from "react";
import {
  LogIn,
  UserPlus,
  ShieldCheck,
  MailCheck,
  KeyRound,
  Lock,
} from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

interface ParentAuthCardProps {
  onSuccess: () => void;
}

type AuthMode = "login" | "register" | "verify" | "forgot" | "reset";

export function ParentAuthCard({ onSuccess }: ParentAuthCardProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pinCode, setPinCode] = useState("1234");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("childly_demo_profile");
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        parentName?: string;
        email?: string;
      };
      if (parsed?.parentName) {
        setName((prev) => prev || parsed.parentName || "");
        if (parsed.email) {
          setEmail((prev) => prev || parsed.email || "");
        }
        setMode("register");
        setInfo(
          "Your demo feed preferences are ready — create your Parent Account and verify your email to keep them."
        );
      }
    } catch {
      // Ignore malformed local demo storage
    }
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "login" || mode === "register") {
        const endpoint =
          mode === "login" ? "/api/auth/login" : "/api/auth/register";
        const payload =
          mode === "login"
            ? { email: normalizedEmail, password }
            : {
                name: name.trim(),
                email: normalizedEmail,
                password,
                pinCode: pinCode.trim() || "1234",
              };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const rawText = await res.text();
        let data: {
          error?: string;
          code?: string;
          verificationRequired?: boolean;
          email?: string;
        } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = {};
        }

        if (res.status === 403 && data.code === "EMAIL_NOT_VERIFIED") {
          setEmail(data.email || normalizedEmail);
          setOtpCode("");
          setMode("verify");
          setInfo(
            data.error ||
              "We sent a 6-digit verification code to your email. Enter it below to unlock your account."
          );
          return;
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

        if (data.verificationRequired) {
          setEmail(data.email || normalizedEmail);
          setOtpCode("");
          setMode("verify");
          setInfo(
            "Account created! Enter the 6-digit verification code sent to your email."
          );
          return;
        }

        onSuccess();
        return;
      }

      if (mode === "verify") {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: normalizedEmail,
            code: otpCode.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Invalid verification code.");
          return;
        }
        onSuccess();
        return;
      }

      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Could not send password reset code.");
          return;
        }
        setOtpCode("");
        setNewPassword("");
        setMode("reset");
        setInfo(
          data.message ||
            "If an account exists for that email, a 6-digit reset code has been sent."
        );
        return;
      }

      if (mode === "reset") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: normalizedEmail,
            code: otpCode.trim(),
            newPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Could not reset password.");
          return;
        }
        onSuccess();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not resend verification code.");
        return;
      }
      setInfo(data.message || "Verification code sent.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40">
      <SiteHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-xl sm:p-7">
          <div className="mb-5 text-center">
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              PIN-Protected Parent Hub
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900">
              {mode === "login"
                ? "Parent Account Login"
                : mode === "register"
                  ? "Create Parent Account"
                  : mode === "verify"
                    ? "Verify Your Email"
                    : "Reset Parent Password"}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              Manage trusted YouTube channels, 7-day themes, languages, and screen-time limits.
            </p>
          </div>

        {(mode === "login" || mode === "register") && (
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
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
              onClick={() => switchMode("register")}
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
        )}

        {(mode === "verify" || mode === "forgot" || mode === "reset") && (
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              {mode === "verify" ? (
                <>
                  <MailCheck className="h-4 w-4 text-amber-600" />
                  Verify Email Address
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4 text-amber-600" />
                  Reset Parent Password
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              Back to Log In
            </button>
          </div>
        )}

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

          {(mode === "login" || mode === "register") && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-bold text-stone-700">
                  Password {mode === "register" && "(min 6 characters)"}
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-[11px] font-bold text-amber-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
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
          )}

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

          {(mode === "verify" || mode === "reset") && (
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                6-Digit Email Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                pattern="\d{6}"
                maxLength={6}
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="123456"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-center text-base font-extrabold tracking-[0.4em] text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          )}

          {mode === "reset" && (
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          )}

          {info && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              {info}
            </p>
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
              ? "Please wait..."
              : mode === "login"
                ? "Log In to Parent Dashboard"
                : mode === "register"
                  ? "Create Parent Account"
                  : mode === "verify"
                    ? "Verify Email & Continue"
                    : mode === "forgot"
                      ? "Send 6-Digit Reset Code"
                      : "Save New Password & Log In"}
          </button>
        </form>

        {mode === "verify" && (
          <div className="mt-3 text-center">
            <button
              type="button"
              disabled={loading}
              onClick={handleResendVerification}
              className="text-xs font-bold text-amber-700 hover:underline disabled:opacity-50"
            >
              Resend 6-digit verification code
            </button>
          </div>
        )}

        {mode === "forgot" && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => switchMode("reset")}
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              Already have a 6-digit reset code? Enter it here
            </button>
          </div>
        )}

        <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
          Each parent account keeps its own private Trusted YouTube Channels,
          Weekly Schedule, and Blocklist rules.
        </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
