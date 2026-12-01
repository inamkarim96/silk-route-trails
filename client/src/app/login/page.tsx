"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, setToken, setUser } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "" });
  const [error, setError] = useState("");
  const [sessionNotice, setSessionNotice] = useState("");
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("expired") === "1") {
      setSessionNotice("Your session expired. Please sign in again.");
    }
    const nextPath = params.get("redirect");
    if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
      setRedirectTo(nextPath);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSessionNotice("");
    setLoading(true);
    try {
      if (isRegister) {
        await apiFetch("/auth/register", { method: "POST", body: JSON.stringify(form), skipAuth: true });
      }
      const res = await apiFetch<{ token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.email, password: form.password }),
        skipAuth: true,
      });
      setToken(res.token);
      setUser(res.user);
      const defaultDest = res.user.roleName === "customer" ? "/customer" : "/admin";
      const dest =
        redirectTo && !(res.user.roleName === "customer" && redirectTo.startsWith("/admin"))
          ? redirectTo
          : defaultDest;
      router.push(dest);
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    }
    setLoading(false);
  };

  return (
    <section className="min-h-[80vh] flex items-center justify-center bg-[#f4f6fa] py-16 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
        <div className="text-center mb-8">
          <span className="text-4xl">🏔</span>
          <h1 className="font-serif text-2xl font-bold text-[#1a3a5c] mt-2">
            {isRegister ? "Create Customer Account" : "Welcome Back"}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {isRegister ? "Register to manage bookings and custom trips" : "Sign in to access your customer portal"}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <input
                value={form.fullName}
                onChange={e => setForm({...form, fullName: e.target.value})}
                placeholder="Full Name *"
                required
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm"
              />
              <input
                value={form.phone}
                onChange={e => setForm({...form, phone: e.target.value})}
                placeholder="Phone / WhatsApp"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm"
              />
            </>
          )}
          <input
            value={form.email}
            onChange={e => setForm({...form, email: e.target.value})}
            type="email"
            placeholder="Email Address *"
            required
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm"
          />
          <input
            value={form.password}
            onChange={e => setForm({...form, password: e.target.value})}
            type="password"
            placeholder="Password (min 8 chars) *"
            required
            minLength={8}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm"
          />
          {sessionNotice && <p className="text-amber-800 text-xs font-semibold bg-amber-50 border border-amber-200 p-2.5 rounded-lg">{sessionNotice}</p>}
          {error && <p className="text-rose-600 text-xs font-semibold bg-rose-50 p-2.5 rounded-lg">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full justify-center disabled:opacity-50 text-sm">
            {loading ? "Please wait..." : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>
        <div className="text-center mt-6 text-sm text-gray-500">
          {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
          <button
            onClick={() => { setIsRegister(!isRegister); setError(""); }}
            className="text-[#1a3a5c] font-semibold hover:underline"
          >
            {isRegister ? "Sign In" : "Register"}
          </button>
        </div>
      </div>
    </section>
  );
}