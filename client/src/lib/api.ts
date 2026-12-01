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

function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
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

  const token = typeof window !== "undefined" ? getToken() : null;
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
    if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
      clearAuth();
      if (!window.location.pathname.startsWith("/login")) {
        const currentPath = `${window.location.pathname}${window.location.search}`;
        window.location.replace(`/login?expired=1&redirect=${encodeURIComponent(currentPath)}`);
      }
      const authError = new Error(err?.message || "Invalid or expired session token.");
      (authError as any).isAuthError = true;
      throw authError;
    }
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
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("srt_token");
  if (!token) return null;
  if (isTokenExpired(token)) {
    clearAuth();
    return null;
  }
  return token;
}

export function clearAuth() {
  if (typeof window !== "undefined") {
    const hadSession = Boolean(localStorage.getItem("srt_token") || localStorage.getItem("srt_user"));
    localStorage.removeItem("srt_token");
    localStorage.removeItem("srt_user");
    if (hadSession) {
      fetch(`${API_BASE}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    }
  }
}

export function setUser(user: any) {
  if (typeof window !== "undefined") localStorage.setItem("srt_user", JSON.stringify(user));
}

export function getUser(): any {
  if (typeof window === "undefined") return null;
  const token = getToken();
  if (!token) return null;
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