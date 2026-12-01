import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getPublicSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Terms of Service" };

export default async function TermsPage() {
  const settings = await getPublicSettings();
  return <LegalPage title="Terms of Service" content={settings?.termsContent} />;
}
