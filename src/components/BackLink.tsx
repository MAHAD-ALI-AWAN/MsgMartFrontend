"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Goes to the page the user came from; to the chats when this was the first page. */
export function BackLink({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <Link
      href="/chats"
      aria-label="Back"
      className={className}
      onClick={(event) => {
        const { navigation } = window as { navigation?: { canGoBack: boolean } };
        if (!(navigation ? navigation.canGoBack : window.history.length > 1)) return;
        event.preventDefault();
        router.back();
      }}
    >
      <ArrowLeft className="size-5" />
    </Link>
  );
}
