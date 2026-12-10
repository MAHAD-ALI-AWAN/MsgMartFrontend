"use client";

// Small pieces the reels screens share.
import { BadgeCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** The round picture with Instagram's coloured ring. */
export function Avatar({ name, photo, emoji, size = "size-9" }: { name: string; photo?: string; emoji?: string; size?: string }) {
  return (
    <span className={cn("flex shrink-0 rounded-full bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5] p-[2px]", size)}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="size-full rounded-full border-2 border-black object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full border-2 border-black bg-neutral-800 text-sm font-semibold text-white uppercase">{emoji || name.slice(0, 1) || "?"}</span>
      )}
    </span>
  );
}

/** The blue tick beside a verified name. */
export function Tick({ className }: { className?: string }) {
  return <BadgeCheck aria-label="Verified" className={cn("size-4 shrink-0 fill-[#0095f6] text-white", className)} />;
}

/** A panel that slides up from the bottom; tapping outside closes it. */
export function Sheet({ title, onClose, children, className }: { title: string; onClose: () => void; children: React.ReactNode; className?: string }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" role="dialog" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="min-h-16 flex-1 bg-black/40" />
      <div className={cn("flex max-h-[75%] flex-col rounded-t-2xl bg-[#262626] pb-[max(0.75rem,env(safe-area-inset-bottom))]", className)}>
        <span className="mx-auto mt-2 h-1 w-10 rounded-full bg-neutral-500" />
        <div className="relative flex items-center justify-center border-b border-white/10 py-3">
          <p className="text-sm font-semibold">{title}</p>
          <button type="button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} className="absolute right-3">
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const count = (value: number) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 10_000 ? `${Math.round(value / 1000)}K` : value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value));
