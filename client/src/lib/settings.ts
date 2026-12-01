import { API_BASE } from "@/lib/serverApi";
import type { CompanySettings } from "@/lib/types";

export async function getPublicSettings(): Promise<CompanySettings | null> {
  try {
    const res = await fetch(`${API_BASE}/public/settings`, {
      next: { revalidate: 60, tags: ["company-settings"] },
    });
    if (!res.ok) return null;
    return (await res.json()).data;
  } catch {
    return null;
  }
}
