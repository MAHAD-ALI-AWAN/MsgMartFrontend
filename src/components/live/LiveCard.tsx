// A live video that is running now, shown between reels. Tapping it opens it.
import { Eye, Radio } from "lucide-react";
import type { LiveStreamInfo } from "@/lib/live";

export function LiveCard({ live, onOpen }: { live: LiveStreamInfo; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex size-full snap-start flex-col items-center justify-center gap-4 bg-gradient-to-b from-rose-950 via-neutral-950 to-black px-8 text-center">
      <span className="relative flex size-28 items-center justify-center rounded-full bg-gradient-to-tr from-rose-600 to-fuchsia-500 p-1">
        <span className="absolute inset-0 animate-ping rounded-full bg-rose-500/30 motion-reduce:hidden" />
        <span className="relative flex size-full items-center justify-center rounded-full bg-neutral-950 text-4xl font-bold">
          {live.host.trim().charAt(0).toUpperCase() || <Radio className="size-10" />}
        </span>
      </span>
      <span className="rounded bg-rose-600 px-2 py-0.5 text-xs font-bold">LIVE</span>
      <span className="max-w-full truncate text-xl font-bold">{live.host}</span>
      <span className="line-clamp-2 text-sm text-neutral-300">{live.title}</span>
      <span className="flex items-center gap-1.5 text-xs text-neutral-400">
        <Eye className="size-4" /> {live.viewers} watching
      </span>
      <span className="mt-3 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black">Watch live</span>
    </button>
  );
}
