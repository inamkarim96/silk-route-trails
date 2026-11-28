import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

async function getSettings() {
  try {
    const res = await fetch(`${process.env.INTERNAL_API_URL || "http://localhost:5000/api"}/public/settings`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data;
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: {
      default: `${settings?.companyName || "Silk Route Trails Pakistan"} — ${settings?.tagline || "Discover Pakistan"}`,
      template: `%s | ${settings?.companyName || "Silk Route Trails Pakistan"}`,
    },
    description: settings?.tagline || "Discover Pakistan. Experience Beyond Borders. Plan tours, book trips, and explore destinations.",
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: settings?.companyName || "SRT Pakistan",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#0b1e36",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="antialiased min-h-screen flex flex-col font-sans bg-white" suppressHydrationWarning>
        <Navbar settings={settings} />
        <main className="flex-1 pb-mobile-nav">
          {settings?.features?.announcementEnabled && settings?.features?.announcementBanner && (
            <div className="bg-[#d4a017] text-[#0b1e36] text-center py-2 px-4 text-xs sm:text-sm font-bold tracking-wide">
              {settings.features.announcementBanner}
            </div>
          )}
          {children}
        </main>
        <Footer settings={settings} />
        <WhatsAppFloat whatsapp={settings?.whatsapp} />
        <BottomNav />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
