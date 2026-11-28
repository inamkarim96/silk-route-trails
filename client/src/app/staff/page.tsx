"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getUser } from "@/lib/api";

// Staff accounts have been retired. Redirect any old links to the right portal.
export default function StaffRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const user = getUser();
    router.replace(user && user.roleName !== "customer" ? "/admin" : "/customer");
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center text-sm text-gray-500">
      Redirecting…
    </div>
  );
}
