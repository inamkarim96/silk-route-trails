"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUser, getToken } from "@/lib/api";
import ProfileSettings from "@/components/ProfileSettings";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const current = getUser();
    const token = getToken();
    if (!token || !current) {
      router.replace("/login?redirect=/profile");
      return;
    }
    setUser(current);
  }, [router]);

  if (!user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-gray-500">
        Loading your profile…
      </div>
    );
  }

  const portalLink = user.roleName === "customer" ? "/customer" : "/admin";
  const portalLabel = user.roleName === "customer" ? "My Dashboard" : "Admin Dashboard";

  return (
    <section className="min-h-screen bg-[#f4f6fa] pt-28 pb-16 px-4">
      <div className="container-main max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <Link
              href={portalLink}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1a3a5c] hover:text-[#c9a84c] transition-colors"
            >
              ← Back to {portalLabel}
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1a3a5c] mt-2">
              Profile Settings
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage your personal details, contact information and account security.
            </p>
          </div>
          <Link
            href={portalLink}
            className="inline-flex items-center justify-center bg-white border border-gray-200 text-[#1a3a5c] px-4 py-2 rounded-xl text-sm font-semibold hover:border-[#c9a84c] transition-colors"
          >
            {portalLabel} →
          </Link>
        </div>

        <ProfileSettings />
      </div>
    </section>
  );
}
