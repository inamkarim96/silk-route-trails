import Link from "next/link";
import type { CompanySettings } from "@/lib/types";
import NewsletterForm from "@/components/NewsletterForm";
import { mediaUrl } from "@/lib/media";

export default function Footer({ settings }: { settings?: CompanySettings }) {
  const s = settings;
  const instagramUrl = s?.socialLinks?.instagram?.trim() || "";
  const facebookUrl = s?.socialLinks?.facebook?.trim() || "";
  const whatsappDigits = String(s?.whatsapp || "").replace(/[^0-9]/g, "");
  const hasSocialLinks = Boolean(facebookUrl || instagramUrl || whatsappDigits);

  return (
    <footer className="bg-[#0b1e36] text-white pt-16 pb-20 md:pb-12 border-t border-white/10">
      <div className="container-main">
        {/* Top Newsletter & Trust Banner */}
        <div className="bg-white/5 rounded-3xl p-6 sm:p-10 mb-14 border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="max-w-xl text-center lg:text-left">
            <span className="text-[#d4a017] text-sm font-bold uppercase tracking-widest">
              Join Our Global Expedition Club
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-white">
              Get Secret Trail Guides & Early Tour Access
            </h3>
            <p className="text-white/70 text-base mt-2">
              Receive seasonal weather updates, permit advisories, and curated northern Pakistan itineraries.
            </p>
          </div>

          <div className="w-full lg:w-auto">
            <NewsletterForm />
          </div>
        </div>

        {/* Main Footer Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10 text-base">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              {s?.logoUrl ? (
                <img
                  src={mediaUrl(s.logoUrl)}
                  alt={`${s?.companyName || "Silk Route Trails"} logo`}
                  className="h-14 w-auto max-w-[190px] object-contain rounded-md"
                />
              ) : (
                <span className="text-3xl">🏔</span>
              )}
              <div>
                <span className="font-serif font-extrabold text-2xl block text-white">
                  {s?.companyName || "Silk Route Trails"}
                </span>
                <span className="text-[#d4a017] text-xs font-bold tracking-[0.2em] uppercase">
                  Discover Pakistan • Beyond Borders
                </span>
              </div>
            </div>

            <p className="text-white/65 leading-relaxed text-base max-w-sm">
              {s?.footerDescription ||
                "Specialized in high-altitude treks, cultural expeditions, and bespoke private tours across Gilgit-Baltistan, Khyber Pakhtunkhwa, and Azad Kashmir."}
            </p>

            {/* Social Icons */}
            {hasSocialLinks && (
            <div className="flex gap-2.5 pt-2">
              <span className="text-sm text-white/50 self-center mr-1">Follow:</span>
              {facebookUrl && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                  aria-label="Facebook"
                >
                  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                    <path d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2v2.3H7.7V13h2.7v8h3.1z" />
                  </svg>
                </a>
              )}
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                  aria-label="Instagram"
                >
                  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
                    <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.2" />
                    <circle cx="12" cy="12" r="4.1" />
                    <circle cx="17.8" cy="6.5" r="1" className="fill-current stroke-none" />
                  </svg>
                </a>
              )}
              {whatsappDigits && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                  aria-label="WhatsApp"
                >
                  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.06c-.24.68-1.4 1.3-1.93 1.35-.5.05-.98.24-3.36-.7-2.86-1.13-4.68-4.05-4.82-4.24-.14-.19-1.15-1.53-1.15-2.92 0-1.39.73-2.07 1-2.36.26-.28.57-.35.76-.35.19 0 .38 0 .55.01.18.01.41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.3.02.49-.09.19-.14.3-.28.47-.14.16-.3.36-.42.48-.14.14-.29.29-.12.57.17.28.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.38-.24.64-.14.26.09 1.65.78 1.93.92.29.14.48.21.55.33.07.12.07.68-.17 1.35z" />
                  </svg>
                </a>
              )}
            </div>
            )}
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
              Top Journeys
            </h4>
            <ul className="space-y-2.5 text-white/75">
              <li><Link href="/tours" className="hover:text-white transition-colors">K2 Base Camp Trek</Link></li>
              <li><Link href="/tours" className="hover:text-white transition-colors">Hunza Autumn Odyssey</Link></li>
              <li><Link href="/tours" className="hover:text-white transition-colors">Fairy Meadows & Nanga Parbat</Link></li>
              <li><Link href="/tours" className="hover:text-white transition-colors">Skardu & Deosai Safari</Link></li>
              <li><Link href="/plan-trip" className="hover:text-[#d4a017] transition-colors font-semibold">Custom Itinerary Builder →</Link></li>
            </ul>
          </div>

          {/* Destinations */}
          <div>
            <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
              Destinations
            </h4>
            <ul className="space-y-2.5 text-white/75">
              <li><Link href="/destinations" className="hover:text-white transition-colors">Gilgit-Baltistan</Link></li>
              <li><Link href="/destinations" className="hover:text-white transition-colors">Hunza Valley</Link></li>
              <li><Link href="/destinations" className="hover:text-white transition-colors">Skardu Baltistan</Link></li>
              <li><Link href="/destinations" className="hover:text-white transition-colors">Swat & Chitral</Link></li>
              <li><Link href="/destinations" className="hover:text-white transition-colors">Neelum Valley, Kashmir</Link></li>
            </ul>
          </div>

          {/* Contact & Registration */}
          <div>
            <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
              Verified Contacts
            </h4>
            <div className="space-y-3 text-white/75 text-sm">
              {s?.phone && <div className="flex items-start gap-2"><span>📞</span><span>{s.phone}</span></div>}
              {s?.email && <div className="flex items-start gap-2"><span>📧</span><a href={`mailto:${s.email}`} className="hover:underline">{s.email}</a></div>}
              {s?.officeAddress && (
                <div className="flex items-start gap-2">
                  <span>📍</span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.officeAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {s.officeAddress}
                  </a>
                </div>
              )}
              {(s?.licenseAuthority || s?.licenseNumber) && (
                <div className="pt-2 text-xs text-white/50">
                  {[s?.licenseAuthority, s?.licenseNumber ? `License #${s.licenseNumber}` : ""]
                    .filter(Boolean)
                    .join(" ")}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Bar with Payment Methods & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/50">
          <div>
            {s?.footerCopyright || `© ${new Date().getFullYear()} Silk Route Trails Pakistan. All rights reserved.`}
          </div>



          <div className="flex gap-4">
            <Link href="/about" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/about" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Safety FAQ</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
