"use client";

import { useState } from "react";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      // Optionally wire to /api/newsletter in future
      await new Promise((r) => setTimeout(r, 600));
      setSubmitted(true);
      setEmail("");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex items-center gap-3 bg-[#d4a017]/10 border border-[#d4a017]/30 rounded-xl px-6 py-4 max-w-md w-full">
        <span className="text-2xl">✅</span>
        <div>
          <p className="text-white font-semibold text-sm">You&apos;re subscribed!</p>
          <p className="text-white/60 text-xs mt-0.5">
            Watch your inbox for trail guides &amp; early tour access.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-2.5 max-w-md w-full"
    >
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your email address"
        required
        className="px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-sm outline-none focus:ring-2 focus:ring-[#d4a017] flex-1"
      />
      <button
        type="submit"
        disabled={loading}
        className="btn-primary !py-3 !px-6 !text-xs font-bold whitespace-nowrap disabled:opacity-60"
      >
        {loading ? "Subscribing…" : "Subscribe"}
      </button>
    </form>
  );
}
