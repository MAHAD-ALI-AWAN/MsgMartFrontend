"use client";

// "Looking for a rider": a radar sweeps around the shop while the order is offered to the nearest riders first,
// then to wider rings (the same rings the server uses: see backend riders/dispatch-waves.ts).
import { useEffect, useState } from "react";

const BLIPS = [
  { x: 62, y: 30, delay: 0 },
  { x: 27, y: 58, delay: 0.9 },
  { x: 70, y: 72, delay: 1.7 },
  { x: 40, y: 22, delay: 2.4 },
];

export function RiderRadar({ since, rings, wave }: { since: string; /** Km of each ring; null means everyone on duty. */ rings: Array<number | null>; wave: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((now - new Date(since).getTime()) / 1000));
  const radius = rings[wave];
  const label = radius ? `Riders within ${radius} km of the shop` : "Every rider on duty";
  // The outer circles light up as the search widens.
  const lit = (ring: number) => ring <= wave;
  return (
    <div role="status" aria-live="polite" className="space-y-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/60 to-shade-950 p-4 text-center">
      <style>{`
        @keyframes mm-sweep { to { transform: rotate(360deg); } }
        @keyframes mm-ping { 0% { transform: scale(.4); opacity: .9; } 100% { transform: scale(1.6); opacity: 0; } }
        @keyframes mm-blip { 0%, 100% { opacity: .15; transform: scale(.7); } 50% { opacity: 1; transform: scale(1.15); } }
        @media (prefers-reduced-motion: reduce) { .mm-anim { animation: none !important; } }
      `}</style>
      <div className="relative mx-auto size-48">
        {[100, 68, 36].map((size, index) => (
          <span key={size} className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${lit(2 - index) ? "border-emerald-400/60" : "border-emerald-400/20"}`} style={{ width: `${size}%`, height: `${size}%` }} />
        ))}
        <span className="absolute left-0 right-0 top-1/2 h-px bg-emerald-400/20" />
        <span className="absolute bottom-0 left-1/2 top-0 w-px bg-emerald-400/20" />
        <span className="mm-anim absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, rgba(52,211,153,0) 0deg, rgba(52,211,153,0) 270deg, rgba(52,211,153,.55) 360deg)", animation: "mm-sweep 2.4s linear infinite" }} />
        <span className="mm-anim absolute left-1/2 top-1/2 size-full -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300/50" style={{ animation: "mm-ping 2.4s ease-out infinite" }} />
        {BLIPS.map((blip, index) => (
          <span key={index} className="mm-anim absolute size-2.5 rounded-full bg-emerald-300 shadow-[0_0_8px_2px_rgba(52,211,153,.8)]" style={{ left: `${blip.x}%`, top: `${blip.y}%`, animation: `mm-blip 2.4s ease-in-out ${blip.delay}s infinite` }} />
        ))}
        <span className="absolute left-1/2 top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-shade-900 text-lg ring-2 ring-emerald-400/70" aria-hidden>🏪</span>
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-white">Looking for a rider near the shop…</p>
        <p className="text-xs text-emerald-200">{label}</p>
        <p className="text-[11px] text-shade-400">Searching for {seconds < 60 ? `${seconds} seconds` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`} · the nearest rider who accepts takes your order</p>
      </div>
      <ol className="flex items-center justify-center gap-1.5 text-[10px]" aria-label="Search rings">
        {rings.map((ring, index) => (
          <li key={index} className={`rounded-full px-2 py-0.5 ${index === wave ? "bg-emerald-500 font-semibold text-shade-950" : index < wave ? "bg-emerald-500/20 text-emerald-200" : "bg-shade-800 text-shade-500"}`}>{ring ? `${ring} km` : "Everyone"}</li>
        ))}
      </ol>
    </div>
  );
}
