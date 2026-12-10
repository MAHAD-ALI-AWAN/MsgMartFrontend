"use client";

// Instagram-style grey shapes with a moving shine, shown while something is loading.
import { cn } from "@/lib/utils";

/** A video with no picture yet. Without this, Android draws a big grey play button. */
export const BLANK_POSTER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function Bone({ className }: { className?: string }) {
  return <span className={cn("reel-shine block bg-neutral-800", className)} />;
}

/** The shape of one reel: the buttons on the right, the name and caption at the bottom. */
export function ReelSkeleton() {
  return (
    <div role="status" aria-label="Loading reel" className="pointer-events-none absolute inset-0 bg-neutral-950">
      <div className="absolute right-3 bottom-6 flex flex-col items-center gap-5">
        {[0, 1, 2].map((item) => (
          <Bone key={item} className="size-9 rounded-full" />
        ))}
        <Bone className="size-7 rounded-lg" />
      </div>
      <div className="absolute right-16 bottom-6 left-3 space-y-3">
        <div className="flex items-center gap-2">
          <Bone className="size-9 rounded-full" />
          <Bone className="h-3 w-28 rounded-full" />
        </div>
        <Bone className="h-3 w-4/5 rounded-full" />
        <Bone className="h-3 w-1/2 rounded-full" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading your reels">
      <div className="px-4 py-4">
        <Bone className="h-5 w-32 rounded-full" />
      </div>
      <div className="flex items-center gap-6 px-4 pb-4">
        <Bone className="size-20 shrink-0 rounded-full" />
        <div className="flex flex-1 justify-around">
          {[0, 1, 2].map((item) => (
            <Bone key={item} className="h-10 w-12 rounded-lg" />
          ))}
        </div>
      </div>
      <div className="px-4 pb-4">
        <Bone className="h-9 w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-3 gap-0.5">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <Bone key={item} className="aspect-[9/16] w-full" />
        ))}
      </div>
    </div>
  );
}

export function CommentsSkeleton() {
  return (
    <li role="status" aria-label="Loading comments" className="space-y-4">
      {[0, 1, 2, 3].map((item) => (
        <span key={item} className="flex items-center gap-3">
          <Bone className="size-8 shrink-0 rounded-full" />
          <span className="flex-1 space-y-2">
            <Bone className="h-2.5 w-24 rounded-full" />
            <Bone className="h-2.5 w-3/4 rounded-full" />
          </span>
        </span>
      ))}
    </li>
  );
}
