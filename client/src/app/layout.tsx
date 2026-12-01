import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { API_BASE } from "@/lib/serverApi";

async function getSettings() {
  try {
    const res = await fetch(`${API_BASE}/public/settings`, {
      next: { revalidate: 60, tags: ["company-settings"] },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data;
  } catch {
    return null;
  }
}

async function getFooterContent() {
  try {
    const [toursRes, destinationsRes] = await Promise.all([
      fetch(`${API_BASE}/tour-packages?limit=5`, {
        next: { revalidate: 30, tags: ["tour-packages"] },
      }),
      fetch(`${API_BASE}/destinations?limit=5`, {
        next: { revalidate: 30, tags: ["destinations"] },
      }),
    ]);
    const tours = toursRes.ok ? (await toursRes.json()).data ?? [] : [];
    const destinations = destinationsRes.ok ? (await destinationsRes.json()).data ?? [] : [];
    return { tours, destinations };
  } catch {
    return { tours: [], destinations: [] };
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
  const [settings, footerContent] = await Promise.all([getSettings(), getFooterContent()]);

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
        <Footer settings={settings} tours={footerContent.tours} destinations={footerContent.destinations} />
        <BottomNav />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
