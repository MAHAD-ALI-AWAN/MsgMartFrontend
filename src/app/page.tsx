"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Splash } from "@/components/Splash";
import { useIsClient } from "@/lib/local-store";
import { useSession } from "@/lib/session";

export default function Home() {
  const router = useRouter();
  const session = useSession();
  const isClient = useIsClient();

  useEffect(() => {
    if (!isClient) return;

    if (session) {
      router.replace("/chats");
    } else {
      router.replace("/login");
    }
  }, [isClient, router, session]);

  return (
    <main className="app-backdrop">
      <Splash />
    </main>
  );
}
