import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getPublicSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Safety Information" };

export default async function SafetyPage() {
  const settings = await getPublicSettings();
  return <LegalPage title="Safety Information" content={settings?.safetyInfo} />;
}
