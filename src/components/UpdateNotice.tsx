"use client";

// A thin bar at the top when msgmart.online has a newer MsgMart. It opens the update page.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download } from "lucide-react";
import { checkForUpdate } from "@/lib/app-update";

export function UpdateNotice() {
  const [version, setVersion] = useState("");
  const pathname = usePathname();

  useEffect(() => {
    let stale = false;
    checkForUpdate().then((check) => {
      if (!stale && check?.newer) setVersion(check.latest.versionName);
    });
    return () => {
      stale = true;
    };
  }, []);

  if (!version || pathname.startsWith("/update")) return null;
  return (
    <Link href="/update" className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-brand-600 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-xs font-medium text-white shadow-lg">
      <Download className="size-4" /> New MsgMart {version} is ready. Tap to update.
    </Link>
  );
}
