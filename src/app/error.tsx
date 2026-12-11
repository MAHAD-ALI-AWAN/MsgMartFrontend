"use client";

// Shown when something on a page breaks, instead of an empty screen. It says what broke,
// so the person can tell us, and lets them try again.
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const detail = error instanceof Error ? error.message : String(error ?? "");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-shade-950 px-6 text-center text-white">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-shade-300">Your data is safe. Try again, or go back to your chats.</p>
      {detail && <p className="max-w-sm break-words rounded-lg bg-shade-900 px-3 py-2 font-mono text-[11px] text-shade-400">{detail.slice(0, 200)}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={() => retry()} className="bg-brand-600 text-white">
          Try again
        </Button>
        <Button type="button" variant="outline" onClick={() => window.location.assign("/chats")} className="border-shade-700 bg-transparent text-shade-200">
          Go to chats
        </Button>
      </div>
    </main>
  );
}
