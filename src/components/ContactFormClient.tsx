"use client";

import React, { useState } from "react";
import { Send, CheckCircle2 } from "lucide-react";

interface ContactFormClientProps {
  defaultTopic?: string;
}

export function ContactFormClient({
  defaultTopic = "SUPPORT",
}: ContactFormClientProps) {
  const [topic, setTopic] = useState(
    defaultTopic === "REVIEW" ? "REVIEW" : "SUPPORT"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          details: details.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not send message. Please try again.");
        return;
      }
      setSuccessMsg(
        data.message || "Message received! Thank you for contacting childly."
      );
      setMessage("");
      setDetails("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-700">
            Topic
          </label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
          >
            <option value="SUPPORT">General Parent Support</option>
            <option value="REVIEW">Share a Parent Review / Quote</option>
            <option value="BUG">Report an Issue</option>
            <option value="PRIVACY">Privacy / Account Deletion</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-stone-700">
            Your Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sneha P."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-stone-700">
            Email Address (for reply)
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
            {topic === "REVIEW"
              ? "Child's Age & City (Optional)"
              : "Device / Browser (Optional)"}
          </label>
          <input
            type="text"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={
              topic === "REVIEW"
                ? "e.g. Mother of 7-yr-old, Pune"
                : "e.g. Android Chrome"
            }
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-stone-700">
          {topic === "REVIEW" ? "Your Experience with childly" : "Message"}
        </label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            topic === "REVIEW"
              ? "How has childly helped your child's screen time or daily routine?"
              : "Tell us how we can help..."
          }
          className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-500 focus:bg-white"
        />
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {successMsg}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {loading ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
