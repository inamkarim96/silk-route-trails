import Link from "next/link";
import type { CompanySettings } from "@/lib/types";
import NewsletterForm from "@/components/NewsletterForm";
import { mediaUrl } from "@/lib/media";

export default function Footer({
  settings,
  tours = [],
  destinations = [],
}: {
  settings?: CompanySettings;
  tours?: Array<{ _id?: string; title?: string; slug?: string }>;
  destinations?: Array<{ _id?: string; name?: string; slug?: string }>;
}) {
  const s = settings;
  const journeyLinks = s?.footerJourneyLinks?.filter((link) => link.label && link.href) || [];
  const destinationLinks = s?.footerDestinationLinks?.filter((link) => link.label && link.href) || [];
  const policyLinks = s?.footerPolicyLinks?.filter((link) => link.label && link.href) || [];
  const instagramUrl = s?.socialLinks?.instagram?.trim() || "";
  const facebookUrl = s?.socialLinks?.facebook?.trim() || "";
  const youtubeUrl = s?.socialLinks?.youtube?.trim() || "";
  const tripadvisorUrl = s?.socialLinks?.tripadvisor?.trim() || "";
  const linkedinUrl = s?.socialLinks?.linkedin?.trim() || "";
  const whatsappDigits = String(s?.whatsapp || "").replace(/[^0-9]/g, "");
  const hasSocialLinks = Boolean(
    facebookUrl || instagramUrl || youtubeUrl || tripadvisorUrl || linkedinUrl || whatsappDigits
  );
  const licenseParts = [
    s?.licenseAuthority,
    s?.licenseNumber
      ? `${s?.footerLicenseLabel ? `${s.footerLicenseLabel} ` : ""}${s.licenseNumber}`.trim()
      : "",
  ].filter(Boolean);

  return (
    <footer className="bg-[#0b1e36] text-white pt-16 pb-20 md:pb-12 border-t border-white/10">
      <div className="container-main">
        {/* Top Newsletter Banner */}
        {(s?.newsletterTitle || s?.newsletterDescription) && (
          <div className="bg-white/5 rounded-3xl p-6 sm:p-10 mb-14 border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="max-w-xl text-center lg:text-left">
              {s?.companyName && (
                <span className="text-[#d4a017] text-sm font-bold uppercase tracking-widest">
                  {s.companyName}
                </span>
              )}
              {s?.newsletterTitle && (
                <h3 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-white">
                  {s.newsletterTitle}
                </h3>
              )}
              {s?.newsletterDescription && (
                <p className="text-white/70 text-base mt-2">{s.newsletterDescription}</p>
              )}
            </div>

            <div className="w-full lg:w-auto">
              <NewsletterForm settings={s} />
            </div>
          </div>
        )}

        {/* Main Footer Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10 text-base">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              {s?.logoUrl && (
                <img
                  src={mediaUrl(s.logoUrl)}
                  alt={s?.companyName ? `${s.companyName} logo` : "Logo"}
                  className="h-14 w-auto max-w-[190px] object-contain rounded-md"
                />
              )}
              <div>
                <span className="font-serif font-extrabold text-2xl block text-white">
                  {s?.companyName || ""}
                </span>
                <span className="text-[#d4a017] text-xs font-bold tracking-[0.2em] uppercase">
                  {s?.tagline || ""}
                </span>
              </div>
            </div>

            {s?.footerDescription && (
              <p className="text-white/65 leading-relaxed text-base max-w-sm">
                {s.footerDescription}
              </p>
            )}

            {/* Social Icons */}
            {hasSocialLinks && (
              <div className="flex flex-wrap gap-2.5 pt-2">
                {s?.footerFollowLabel && (
                  <span className="text-sm text-white/50 self-center mr-1">{s.footerFollowLabel}</span>
                )}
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
                {youtubeUrl && (
                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                    aria-label="YouTube"
                  >
                    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4L15.8 12l-6.2 3.6z" />
                    </svg>
                  </a>
                )}
                {tripadvisorUrl && (
                  <a
                    href={tripadvisorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                    aria-label="TripAdvisor"
                  >
                    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                      <path d="M12 4c-4.4 0-8 2.4-8 5.4 0 1.2.5 2.3 1.4 3.2-.3.6-.5 1.3-.5 2 0 2.2 1.8 4 4 4 1.1 0 2.1-.4 2.8-1.2h.6c.7.8 1.7 1.2 2.8 1.2 2.2 0 4-1.8 4-4 0-.7-.2-1.4-.5-2 .9-.9 1.4-2 1.4-3.2C20 6.4 16.4 4 12 4zm-4 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm8 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" />
                    </svg>
                  </a>
                )}
                {linkedinUrl && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-[#d4a017] hover:text-[#0b1e36] transition-all"
                    aria-label="LinkedIn"
                  >
                    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-.9 1.7-1.9 3.5-1.9 3.7 0 4.4 2.4 4.4 5.5V21h-4v-5.3c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21H9z" />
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

          {/* Journeys */}
          <div>
            {s?.footerJourneyTitle && (
              <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
                {s.footerJourneyTitle}
              </h4>
            )}
            <ul className="space-y-2.5 text-white/75">
              {tours.map((t) => (
                <li key={t._id || t.slug}>
                  <Link href={`/tours/${t.slug}`} className="hover:text-white transition-colors">
                    {t.title}
                  </Link>
                </li>
              ))}
              {journeyLinks.map((link, index) => (
                <li key={`${link.href}-${index}`}>
                  <Link href={link.href!} className="hover:text-white transition-colors">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Destinations */}
          <div>
            {s?.footerDestinationTitle && (
              <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
                {s.footerDestinationTitle}
              </h4>
            )}
            <ul className="space-y-2.5 text-white/75">
              {destinations.map((d) => (
                <li key={d._id || d.slug}>
                  <Link href={`/destinations/${d.slug}`} className="hover:text-white transition-colors">
                    {d.name}
                  </Link>
                </li>
              ))}
              {destinationLinks.map((link, index) => (
                <li key={`${link.href}-${index}`}>
                  <Link href={link.href!} className="hover:text-white transition-colors">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Registration */}
          <div>
            {s?.footerContactTitle && (
              <h4 className="font-bold text-[#d4a017] uppercase text-sm tracking-wider mb-4">
                {s.footerContactTitle}
              </h4>
            )}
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
              {licenseParts.length > 0 && (
                <div className="pt-2 text-xs text-white/50">
                  {licenseParts.join(" ")}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/50">
          <div>{s?.footerCopyright || ""}</div>

          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            {policyLinks.map((link, index) => (
              <Link key={`${link.href}-${index}`} href={link.href!} className="hover:text-white transition-colors">{link.label}</Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
