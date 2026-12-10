"use client";

import { RotateCw, WifiOff } from "lucide-react";

export function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-3 bg-black px-10 text-center">
      <span className="flex size-20 items-center justify-center rounded-full border-2 border-white">
        <WifiOff className="size-9" />
      </span>
      <p className="text-lg font-bold">No internet connection</p>
      <p className="text-sm text-neutral-400">Check your Wi-Fi or mobile data and try again.</p>
      <button type="button" onClick={onRetry} className="mt-2 flex items-center gap-2 rounded-lg bg-neutral-800 px-5 py-2.5 text-sm font-semibold">
        <RotateCw className="size-4" /> Try again
      </button>
    </div>
  );
}
