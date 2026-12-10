"use client";

// The line along the bottom of a reel: shows how far it is, and can be dragged to any point.
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function ProgressBar({ videoRef, active }: { videoRef: React.RefObject<HTMLVideoElement | null>; active: boolean }) {
  const [at, setAt] = useState({ now: 0, length: 0 });
  const [dragging, setDragging] = useState(false);
  const resume = useRef(false);

  // Read on every screen frame, so the line moves smoothly.
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      const element = videoRef.current;
      if (element) {
        const length = Number.isFinite(element.duration) ? element.duration : 0;
        setAt((prev) => (prev.now === element.currentTime && prev.length === length ? prev : { now: element.currentTime, length }));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, videoRef]);

  function seek(event: React.PointerEvent<HTMLDivElement>) {
    const element = videoRef.current;
    if (!element || !Number.isFinite(element.duration)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    element.currentTime = part * element.duration;
  }

  function stop() {
    if (!dragging) return;
    setDragging(false);
    if (resume.current) void videoRef.current?.play().catch(() => undefined);
  }

  const done = active && at.length ? Math.min(1, at.now / at.length) : 0;

  return (
    <>
      {dragging && (
        <p className="pointer-events-none absolute inset-x-0 bottom-10 text-center text-lg font-semibold drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          {clock(at.now)} <span className="text-white/60">/ {clock(at.length)}</span>
        </p>
      )}
      {/* Taller than the line, so a thumb can catch it. */}
      <div
        role="slider"
        aria-label="Video position"
        aria-valuemin={0}
        aria-valuemax={Math.round(at.length)}
        aria-valuenow={Math.round(at.now)}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          resume.current = !videoRef.current?.paused;
          videoRef.current?.pause();
          setDragging(true);
          seek(event);
        }}
        onPointerMove={(event) => dragging && seek(event)}
        onPointerUp={stop}
        onPointerCancel={stop}
        className="absolute inset-x-0 bottom-0 z-10 flex h-5 touch-none items-end"
      >
        <div className={cn("relative w-full bg-white/30 transition-[height]", dragging ? "h-1.5" : "h-[3px]")}>
          <div className="h-full bg-white" style={{ width: `${done * 100}%` }} />
          {dragging && <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${done * 100}%` }} />}
        </div>
      </div>
    </>
  );
}
