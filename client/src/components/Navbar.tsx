"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getUser, clearAuth } from "@/lib/api";
import { mediaUrl } from "@/lib/media";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/tours", label: "Tours" },
  { href: "/destinations", label: "Destinations" },
  { href: "/services", label: "Services" },
  { href: "/plan-trip", label: "Custom Trip" },
  { href: "/blog", label: "Blog" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar({ settings }: { settings?: any }) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setUser(getUser());
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setLogoError(false);
  }, [settings?.logoUrl]);

  // Sync auth state & close mobile menu on route change
  useEffect(() => {
    setUser(getUser());
    setMenuOpen(false);
  }, [pathname]);

  const whatsappNumber = settings?.whatsapp || "923001234567";
  const whatsappLink = `https://wa.me/${whatsappNumber}?text=Hi! I am interested in planning a trip with Silk Route Trails.`;

  const dashboardLink = user ? (user.roleName === "customer" ? "/customer" : "/admin") : null;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-[#0b1e36]/95 backdrop-blur-md shadow-lg py-2.5"
            : "bg-gradient-to-b from-[#0b1e36]/90 to-transparent py-3.5"
        }`}
      >
        <div className="container-main flex items-center justify-between">
          {/* Left: Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 text-white group">
            {settings?.logoUrl && !logoError ? (
              <img
                src={mediaUrl(settings.logoUrl)}
                alt={`${settings?.companyName || "Silk Route Trails"} logo`}
                onError={() => setLogoError(true)}
                className="h-12 w-auto max-w-[180px] object-contain transition-transform group-hover:scale-105 duration-200 rounded-md"
              />
            ) : (
              <span className="text-2xl transition-transform group-hover:scale-110 duration-200">🏔</span>
            )}
            <div className="leading-none">
              <span className="font-serif font-extrabold text-xl sm:text-2xl tracking-tight block text-white">
                {settings?.companyName || "Silk Route Trails"}
              </span>
              <span className="text-[#d4a017] text-[11px] font-bold tracking-[0.2em] uppercase">
                Pakistan Expeditions
              </span>
            </div>
          </Link>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold tracking-wide transition-all ${
                    active
                      ? "text-[#d4a017] bg-white/10 shadow-sm"
                      : "text-white/80 hover:text-[#d4a017] hover:bg-white/5"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Action Buttons (desktop) */}
          <div className="hidden lg:flex items-center gap-3">
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-600/90 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm transition-all hover:scale-105"
            >
              <span>💬</span>
              <span>WhatsApp</span>
            </a>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-white/20">
                <Link
                  href={dashboardLink || "/customer"}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                >
                  <span>👤</span>
                  <span className="max-w-[100px] truncate">{user.fullName?.split(" ")[0]}</span>
                </Link>
                <button
                  onClick={() => {
                    clearAuth();
                    window.location.href = "/login";
                  }}
                  className="text-white/60 hover:text-rose-400 text-sm px-2 py-1 transition-colors"
                  title="Sign out"
                >
                  Exit
                </button>
              </div>
            ) : (
              <Link href="/login" className="btn-primary !py-2 !px-4 !text-sm !shadow-none">
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile: WhatsApp + Hamburger (right side on mobile) */}
          <div className="flex items-center gap-2 lg:hidden">
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 p-2 text-xl"
              aria-label="WhatsApp"
            >
              💬
            </a>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="text-white p-2 rounded-lg bg-white/10 focus:outline-none"
              aria-label="Toggle navigation menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="fixed top-0 right-0 bottom-0 w-[80%] max-w-sm bg-[#0b1e36] text-white p-6 overflow-y-auto shadow-2xl flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/10 mb-6">
                <div className="flex items-center gap-2">
                  {settings?.logoUrl && !logoError ? (
                    <img
                      src={mediaUrl(settings.logoUrl)}
                      alt={`${settings?.companyName || "Silk Route Trails"} logo`}
                      onError={() => setLogoError(true)}
                      className="h-11 w-auto max-w-[150px] object-contain rounded-md"
                    />
                  ) : (
                    <span className="text-2xl">🏔</span>
                  )}
                  <div className="leading-none">
                    <span className="font-serif font-bold text-lg block">Silk Route Trails</span>
                    <span className="text-[#d4a017] text-[11px] uppercase tracking-wider">Pakistan</span>
                  </div>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 text-white/80 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {/* User banner in drawer */}
              {user ? (
                <div className="bg-white/5 rounded-xl p-3 mb-6 border border-white/10 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-base text-white">{user.fullName}</div>
                    <div className="text-xs text-[#d4a017] capitalize">{user.roleName}</div>
                  </div>
                  <Link
                    href={dashboardLink || "/customer"}
                    className="text-sm bg-[#d4a017] text-[#0b1e36] font-bold px-3 py-1.5 rounded-lg"
                  >
                    Portal →
                  </Link>
                </div>
              ) : (
                <div className="mb-6">
                  <Link
                    href="/login"
                    className="btn-primary w-full justify-center !text-sm !py-2.5"
                  >
                    Sign In / Register
                  </Link>
                </div>
              )}

              {/* Navigation Links */}
              <nav className="space-y-1">
                {NAV_LINKS.map((link) => {
                  const active = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`block px-3.5 py-3 rounded-xl text-base font-semibold transition-colors ${
                        active
                          ? "bg-white/15 text-[#d4a017]"
                          : "text-white/80 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-6 border-t border-white/10 space-y-3">
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-3 rounded-xl text-base font-bold shadow-md"
              >
                <span>💬</span>
                <span>Chat on WhatsApp</span>
              </a>

              {user && (
                <button
                  onClick={() => {
                    clearAuth();
                    window.location.href = "/login";
                  }}
                  className="w-full text-center text-xs text-rose-400 hover:text-rose-300 py-1"
                >
                  Sign Out
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
