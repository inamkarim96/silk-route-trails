"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { getUser } from "@/lib/api";
import type { CompanySettings } from "@/lib/types";

function iconFor(href: string, active: boolean) {
  const className = `w-5 h-5 ${active ? "text-[#b8860b]" : "text-gray-400"}`;

  if (href === "/") {
    return (
      <svg className={className} fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.2 : 1.8} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    );
  }

  if (href === "/tours") {
    return (
      <svg className={className} fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.2 : 1.8} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    );
  }

  if (href === "/destinations") {
    return (
      <svg className={className} fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.2 : 1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.2 : 1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    );
  }

  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.2 : 1.8} d="M13.828 10.172a4 4 0 010 5.656l-2 2a4 4 0 01-5.656-5.656l1-1M10.172 13.828a4 4 0 010-5.656l2-2a4 4 0 015.656 5.656l-1 1" />
    </svg>
  );
}

export default function BottomNav({ settings }: { settings?: CompanySettings }) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    setUser(getUser());
  }, [pathname]);

  // Don't render on admin dashboard to keep admin view full-screen
  if (pathname.startsWith("/admin")) return null;

  const userLink = user ? (user.roleName === "customer" ? "/customer" : "/admin") : "/login";
  const allLinks = (settings?.headerNavLinks || []).filter(
    (link) => link.enabled !== false && link.label && link.href
  );
  const planTripLink = allLinks.find((link) => link.href === "/plan-trip");
  const otherLinks = allLinks.filter((link) => link.href !== "/plan-trip").slice(0, planTripLink ? 3 : 4);
  const navLinks = planTripLink
    ? [...otherLinks.slice(0, 2), planTripLink, ...otherLinks.slice(2)]
    : otherLinks;
  const accountLabel = settings?.headerAccountLabel || "";

  const items: Array<{ href: string; label: string; isAccount?: boolean }> = navLinks.map((link) => ({
    href: link.href!,
    label: link.label!,
  }));
  if (accountLabel) {
    items.push({ href: userLink, label: accountLabel, isAccount: true });
  }

  if (!items.length) return null;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-t border-gray-200/70 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-2 py-1.5 safe-bottom">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {items.map((item) => {
          const isActive = pathname === item.href;

          if (item.href === "/plan-trip") {
            return (
              <Link key={`${item.href}-${item.label}`} href={item.href} className="flex flex-col items-center select-none">
                <div className="w-11 h-11 -mt-5 bg-gradient-to-tr from-[#0b1e36] to-[#1e6091] text-[#d4a017] rounded-full flex items-center justify-center shadow-lg border-2 border-white ring-2 ring-[#d4a017]/30">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="text-[10px] font-bold text-[#0b1e36] mt-0.5 tracking-tight">{item.label}</span>
              </Link>
            );
          }

          return (
            <Link
              key={`${item.href}-${item.label}`}
              href={item.href}
              className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-colors ${
                isActive ? "text-[#0b1e36]" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {item.isAccount ? (
                <svg className={`w-5 h-5 ${isActive ? "text-[#b8860b]" : "text-gray-400"}`} fill={isActive ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isActive ? 2.2 : 1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              ) : (
                iconFor(item.href, isActive)
              )}
              <span className={`text-[10px] mt-1 font-semibold ${isActive ? "text-[#0b1e36]" : "text-gray-500"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
