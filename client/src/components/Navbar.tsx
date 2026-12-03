"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getUser, clearAuth } from "@/lib/api";
import { mediaUrl } from "@/lib/media";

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

  const dashboardLink = user ? (user.roleName === "customer" ? "/customer" : "/admin") : null;
  const navLinks = (settings?.headerNavLinks || []).filter(
    (link: any) => link.enabled !== false && link.label && link.href
  );
  const loginLabel = settings?.headerLoginLabel || "";
  const mobileAuthLabel = settings?.headerMobileAuthLabel || "";
  const profileLabel = settings?.headerProfileLabel || "";
  const portalLabel = settings?.headerPortalLabel || "";
  const logoutLabel = settings?.headerLogoutLabel || "";
  const mobileLogoutLabel = settings?.headerMobileLogoutLabel || "";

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
            {settings?.logoUrl && !logoError && (
              <img
                src={mediaUrl(settings.logoUrl)}
                alt={`${settings?.companyName || "Company"} logo`}
                onError={() => setLogoError(true)}
                className="h-12 w-auto max-w-[180px] object-contain transition-transform group-hover:scale-105 duration-200 rounded-md"
              />
            )}
            <div className="leading-none">
              <span className="font-serif font-extrabold text-xl sm:text-2xl tracking-tight block text-white">
                {settings?.companyName || ""}
              </span>
              <span className="text-[#d4a017] text-[11px] font-bold tracking-[0.2em] uppercase">
                {settings?.tagline || ""}
              </span>
            </div>
          </Link>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5">
            {navLinks.map((link: { href: string; label: string }) => {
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
            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-white/20">
                <Link
                  href={dashboardLink || "/customer"}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                >
                  <span>👤</span>
                  <span className="max-w-[100px] truncate">{user.fullName?.split(" ")[0]}</span>
                </Link>
                {profileLabel && (
                  <Link
                    href="/profile"
                    className="text-white/70 hover:text-[#d4a017] text-sm px-2 py-1 transition-colors"
                    title="Profile settings"
                  >
                    {profileLabel}
                  </Link>
                )}
                {logoutLabel && (
                  <button
                    onClick={() => {
                      clearAuth();
                      window.location.href = "/login";
                    }}
                    className="text-white/60 hover:text-rose-400 text-sm px-2 py-1 transition-colors"
                    title="Sign out"
                  >
                    {logoutLabel}
                  </button>
                )}
              </div>
            ) : loginLabel ? (
              <Link href="/login" className="btn-primary !py-2 !px-4 !text-sm !shadow-none">
                {loginLabel}
              </Link>
            ) : null}
          </div>

          {/* Mobile: Hamburger menu */}
          <div className="flex items-center gap-2 lg:hidden">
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
                  {settings?.logoUrl && !logoError && (
                    <img
                      src={mediaUrl(settings.logoUrl)}
                      alt={`${settings?.companyName || "Company"} logo`}
                      onError={() => setLogoError(true)}
                      className="h-11 w-auto max-w-[150px] object-contain rounded-md"
                    />
                  )}
                  <div className="leading-none">
                    <span className="font-serif font-bold text-lg block">{settings?.companyName || ""}</span>
                    <span className="text-[#d4a017] text-[11px] uppercase tracking-wider">{settings?.tagline || ""}</span>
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
                <div className="bg-white/5 rounded-xl p-3 mb-6 border border-white/10 flex flex-col gap-3">
                  <div>
                    <div className="font-semibold text-base text-white">{user.fullName}</div>
                    <div className="text-xs text-[#d4a017] capitalize">{user.roleName}</div>
                  </div>
                  {(portalLabel || profileLabel) && (
                    <div className="flex gap-2">
                      {portalLabel && (
                        <Link
                          href={dashboardLink || "/customer"}
                          className="flex-1 text-center text-sm bg-[#d4a017] text-[#0b1e36] font-bold px-3 py-1.5 rounded-lg"
                        >
                          {portalLabel}
                        </Link>
                      )}
                      {profileLabel && (
                        <Link
                          href="/profile"
                          className="flex-1 text-center text-sm bg-white/10 text-white font-bold px-3 py-1.5 rounded-lg hover:bg-white/20"
                        >
                          {profileLabel}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ) : mobileAuthLabel ? (
                <div className="mb-6">
                  <Link
                    href="/login"
                    className="btn-primary w-full justify-center !text-sm !py-2.5"
                  >
                    {mobileAuthLabel}
                  </Link>
                </div>
              ) : null}

              {/* Navigation Links */}
              <nav className="space-y-1">
                {navLinks.map((link: { href: string; label: string }) => {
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

            {user && mobileLogoutLabel && (
              <div className="pt-6 border-t border-white/10">
                <button
                  onClick={() => {
                    clearAuth();
                    window.location.href = "/login";
                  }}
                  className="w-full text-center text-xs text-rose-400 hover:text-rose-300 py-1"
                >
                  {mobileLogoutLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
