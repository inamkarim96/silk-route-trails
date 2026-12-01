import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getPublicSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const settings = await getPublicSettings();
  return <LegalPage title="Privacy Policy" content={settings?.privacyContent} />;
}
