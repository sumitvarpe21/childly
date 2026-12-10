"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, ShieldCheck, Delete, X } from "lucide-react";

interface PinLockModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess: () => void;
  onSignOut?: () => void;
  title?: string;
  subtitle?: string;
  inline?: boolean;
}

export function PinLockModal({
  isOpen,
  onClose,
  onSuccess,
  onSignOut,
  title = "Enter Parent PIN",
  subtitle = "Enter your 4–6 digit Kids-Lock PIN",
  inline = false,
}: PinLockModalProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitPin = useCallback(
    async (currentPin: string) => {
      if (currentPin.length < 4 || currentPin.length > 6) {
        setError("Enter a 4 to 6 digit PIN.");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/auth/verify-pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: currentPin }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Incorrect PIN.");
          setPin("");
          return;
        }
        setPin("");
        onSuccess();
      } catch {
        setError("Network error verifying PIN.");
      } finally {
        setLoading(false);
      }
    },
    [onSuccess]
  );

  // Allow physical hardware keyboard typing on desktop without opening Android/iOS soft keyboard
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (loading) return;
      if (/^\d$/.test(e.key)) {
        setError("");
        setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === "Backspace") {
        setError("");
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        submitPin(pin);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, loading, pin, submitPin]);

  if (!isOpen) return null;

  function appendDigit(digit: string) {
    if (pin.length >= 6) return;
    setError("");
    setPin((prev) => prev + digit);
  }

  function handleBackspace() {
    setError("");
    setPin((prev) => prev.slice(0, -1));
  }

  const card = (
    <div className="w-full max-w-sm rounded-3xl border border-amber-200 bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-stone-900">{title}</h2>
            <p className="text-xs text-stone-500">{subtitle}</p>
          </div>
        </div>
        {onClose && !inline && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Read-only PIN display: prevents Android/iOS soft keyboard & autofill bar from covering the keypad */}
      <div className="mb-4">
        <input
          type="password"
          readOnly
          inputMode="none"
          autoComplete="off"
          aria-label="Parent PIN display"
          value={pin}
          placeholder="••••"
          className="w-full cursor-default select-none rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-stone-900 outline-none"
        />
      </div>

      {error && (
        <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      {/* Touch-friendly keypad */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => appendDigit(d)}
            className="rounded-2xl bg-stone-100 py-3 text-lg font-semibold text-stone-800 transition hover:bg-amber-100 active:scale-95"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPin("")}
          className="rounded-2xl bg-stone-100 py-3 text-xs font-semibold text-stone-600 transition hover:bg-stone-200"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => appendDigit("0")}
          className="rounded-2xl bg-stone-100 py-3 text-lg font-semibold text-stone-800 transition hover:bg-amber-100 active:scale-95"
        >
          0
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Backspace"
          className="flex items-center justify-center rounded-2xl bg-stone-100 py-3 text-stone-700 transition hover:bg-stone-200 active:scale-95"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>

      <button
        type="button"
        disabled={loading || pin.length < 4}
        onClick={() => submitPin(pin)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ShieldCheck className="h-4 w-4" />
        {loading ? "Verifying..." : "Unlock Parent Mode"}
      </button>

      {onSignOut && (
        <button
          type="button"
          onClick={onSignOut}
          className="mt-3 w-full text-center text-xs font-semibold text-stone-500 underline-offset-2 hover:text-stone-800 hover:underline"
        >
          Sign out &amp; switch Parent account
        </button>
      )}
    </div>
  );

  if (inline) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-amber-50 to-orange-50/40 p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm">
      {card}
    </div>
  );
}
