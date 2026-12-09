"use client";

// Without signing in, only the sign-in pages can be seen.
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Splash } from "@/components/Splash";
import { useIsClient } from "@/lib/local-store";
import { clearSession, useSession } from "@/lib/session";

const OPEN_PAGES = ["/login", "/verify-otp", "/privacy", "/terms"];
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const isClient = useIsClient();
  const token = useSession()?.accessToken;
  // The phone app's pages end with a slash.
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const router = useRouter();
  const open = OPEN_PAGES.includes(pathname);
  const blocked = isClient && !token && !open;

  useEffect(() => {
    if (blocked) router.replace("/login");
  }, [blocked, router]);

  // A session that expired or was signed out elsewhere is dropped.
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (response.status === 401) clearSession();
      })
      // Offline: keep what is on this device usable.
      .catch(() => undefined);
  }, [token]);

  if (open || (isClient && token)) return children;
  return <Splash />;
}
