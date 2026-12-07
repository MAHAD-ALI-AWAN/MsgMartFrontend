"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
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
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#0b1014] text-zinc-100">
      <div className="flex flex-col items-center gap-5">
        <div className="relative flex size-24 items-center justify-center rounded-[2rem] border border-emerald-400/30 bg-emerald-500/15 text-emerald-400 shadow-[0_20px_70px_rgba(16,185,129,.18)]">
          <span className="absolute inset-0 animate-pulse rounded-[2rem] border border-emerald-400/20" />
          <MessageSquare className="size-12 fill-emerald-400/10" />
        </div>
        <div className="text-center">
          <p className="text-xl font-semibold tracking-tight text-white">MsgMart</p>
          <p className="mt-1 text-xs text-zinc-500">Chat. Compare. Shop.</p>
        </div>
      </div>
    </main>
  );
}
