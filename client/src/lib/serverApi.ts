// Base URL for server-side (React Server Component) API requests.
// Override with INTERNAL_API_URL in Vercel Project Settings when the API
// deployment uses a different domain.
const LOCAL_API = "http://localhost:5000/api";
const DEPLOYED_API = "https://silk-route-trails.vercel.app/api";

const publicUrl = process.env.NEXT_PUBLIC_API_URL;
const absolutePublicUrl = publicUrl && /^https?:\/\//i.test(publicUrl) ? publicUrl : "";

export const API_BASE =
  process.env.INTERNAL_API_URL || absolutePublicUrl || (process.env.VERCEL ? DEPLOYED_API : LOCAL_API);
