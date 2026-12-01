import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getPublicSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Visa Information" };

export default async function VisaPage() {
  const settings = await getPublicSettings();
  return <LegalPage title="Visa Information" content={settings?.visaInfo} />;
}
