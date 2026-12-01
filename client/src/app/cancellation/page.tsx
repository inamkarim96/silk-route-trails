import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getPublicSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Cancellation Policy" };

export default async function CancellationPage() {
  const settings = await getPublicSettings();
  return <LegalPage title="Cancellation Policy" content={settings?.cancellationContent} />;
}
