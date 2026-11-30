// In the browser always call the same-origin `/api` path. The rewrite in
// next.config.ts proxies it to the API deployment (API_PROXY_URL), so a stale
// absolute URL (for example a saved localhost value) can never break auth.
const API_BASE = typeof window === 'undefined'
  ? (process.env.INTERNAL_API_URL ||
      (process.env.VERCEL ? "https://silk-route-trails.vercel.app/api" : "http://localhost:5000/api"))
  : "/api";

interface FetchOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiFetch<T = any>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${cleanEndpoint}`;
  const { skipAuth, ...fetchOpts } = options;

  const headers: Record<string, string> = {
    ...(fetchOpts.headers as Record<string, string>),
  };

  if (!(fetchOpts.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  const token = typeof window !== "undefined" ? localStorage.getItem("srt_token") : null;
  if (token && !skipAuth) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchOpts,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Cannot reach the API server. Start the full app with `npm run dev` from the project root.");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    if (err?.message) throw new Error(err.message);
    if (res.status >= 500) {
      throw new Error("The API server is unavailable. Start the full app with `npm run dev` from the project root.");
    }
    throw new Error(`API error ${res.status}`);
  }

  return res.json();
}

export function setToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem("srt_token", token);
}

export function getToken(): string | null {
  if (typeof window !== "undefined") return localStorage.getItem("srt_token");
  return null;
}

export function clearAuth() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("srt_token");
    localStorage.removeItem("srt_user");
  }
}

export function setUser(user: any) {
  if (typeof window !== "undefined") localStorage.setItem("srt_user", JSON.stringify(user));
}

export function getUser(): any {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem("srt_user") || "null");
  } catch {
    return null;
  }
}

export function formatDate(d: string | Date): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric",
  });
}

export function formatCurrency(amount: number, currency = "USD"): string {
  return `${currency} ${amount.toLocaleString()}`;
}