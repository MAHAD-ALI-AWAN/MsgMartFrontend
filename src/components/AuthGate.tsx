"use client";

// Without signing in, only the sign-in pages can be seen.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ProfilePrompt } from "@/components/ProfilePrompt";
import { Splash } from "@/components/Splash";
import { useIsClient } from "@/lib/local-store";
import { stopPush } from "@/lib/push";
import { clearSession, getAccessToken, useSession } from "@/lib/session";

const OPEN_PAGES = ["/login", "/verify-login-code", "/privacy", "/terms", "/help", "/update", "/delete-account", "/child-safety"];
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const isClient = useIsClient();
  const token = useSession()?.accessToken;
  // The phone app's pages end with a slash.
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const router = useRouter();
  const open = OPEN_PAGES.includes(pathname);
  const [needsProfile, setNeedsProfile] = useState(false);
  const blocked = isClient && !token && !open;

  useEffect(() => {
    if (!blocked) return;
    // A shop's link or QR poster opens that shop once they have signed in.
    const shop = Number(new URLSearchParams(window.location.search).get("shop"));
    if (Number.isInteger(shop) && shop > 0) sessionStorage.setItem("msgmart:open-thread", `shop-${shop}`);
    router.replace("/login");
  }, [blocked, router]);

  // Signed in already: the sign-in pages (reached with the back button) lead on to the app, not to a login screen that looks like being signed out.
  const onSignIn = pathname === "/login" || pathname === "/verify-login-code";
  useEffect(() => {
    if (isClient && token && onSignIn) router.replace("/chats");
  }, [isClient, token, onSignIn, router]);

  // A session that expired or was signed out elsewhere is dropped.
  useEffect(() => {
    if (!token) return;
    const check = () => {
      fetch(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(async (response) => {
          if (response.ok) {
            // Age and place are asked once, the first time after signing in.
            const me = (await response.json().catch(() => ({}))) as { profileDone?: boolean };
            setNeedsProfile(me.profileDone === false);
            return;
          }
          // Another check may have signed out already.
          if (response.status !== 401 || getAccessToken() !== token) return;
          void stopPush().catch(() => undefined);
          clearSession();
        })
        // Offline: keep what is on this device usable.
        .catch(() => undefined);
    };
    // Checked again whenever the person comes back to the app.
    const back = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, [token]);

  if (open || (isClient && token))
    return (
      <>
        {children}
        {token && needsProfile && !open && <ProfilePrompt token={token} onDone={() => setNeedsProfile(false)} />}
      </>
    );
  return <Splash />;
}
