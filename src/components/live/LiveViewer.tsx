"use client";

// The live video that was opened; swiping up or down moves to the other ones running now.
import { useEffect, useRef, useState } from "react";
import { LiveRoom } from "@/components/live/LiveRoom";
import type { LiveList, LiveStreamInfo } from "@/lib/live";
import { storeApi } from "@/lib/store";

const SWIPE_PX = 70;
const EVERY_MS = 10_000;

export function LiveViewer({ first, onClose }: { first: number; onClose: () => void }) {
  const [id, setId] = useState(first);
  const [streams, setStreams] = useState<LiveStreamInfo[]>([]);
  const from = useRef<{ x: number; y: number } | null>(null);
  const turned = useRef(0);

  useEffect(() => {
    const load = () => void storeApi<LiveList>("live").then((list) => setStreams(list.streams), () => undefined);
    load();
    const timer = setInterval(load, EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  const others = streams.filter((stream) => !stream.mine).map((stream) => stream.id);
  // Someone streaming must not leave their own video by swiping.
  const hosting = streams.some((stream) => stream.id === id && stream.mine);
  const at = others.indexOf(id);
  // The one on screen has ended and left the list: swiping goes to the first.
  const after = at < 0 ? others[0] : others[at + 1];
  const before = at < 0 ? others[0] : others[at - 1];

  function move(step: 1 | -1) {
    const target = step === 1 ? after : before;
    if (!hosting && target !== undefined) setId(target);
  }

  return (
    <div
      onTouchStart={(event) => {
        // Comments scroll and buttons are pressed without changing the video.
        const busy = (event.target as HTMLElement).closest("ul, form, button, input, [role=dialog]");
        from.current = busy ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchEnd={(event) => {
        const start = from.current;
        from.current = null;
        if (!start) return;
        const up = start.y - event.changedTouches[0].clientY;
        if (Math.abs(up) >= SWIPE_PX && Math.abs(up) > Math.abs(start.x - event.changedTouches[0].clientX)) move(up > 0 ? 1 : -1);
      }}
      // A mouse wheel does the same on a computer, once per turn.
      onWheel={(event) => {
        // Not while scrolling the comments, or over the report box.
        if ((event.target as HTMLElement).closest("ul, [role=dialog]") || Math.abs(event.deltaY) < 30 || event.timeStamp - turned.current < 800) return;
        turned.current = event.timeStamp;
        move(event.deltaY > 0 ? 1 : -1);
      }}
    >
      <LiveRoom key={id} id={id} onClose={onClose} />
      {!hosting && (after !== undefined || before !== undefined) && (
        <p className="pointer-events-none fixed inset-x-0 top-20 z-[60] mx-auto w-fit rounded-full bg-black/60 px-3 py-1 text-xs text-white/80">
          Swipe {after !== undefined ? "up" : "down"} for more live videos
        </p>
      )}
    </div>
  );
}
