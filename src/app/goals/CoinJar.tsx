"use client";

import { useEffect, useState } from "react";
import { money } from "@/components/ToolFields";

const SHOWN_MS = 3200;
const COUNT_MS = 1500;

// Where each coin starts from, how it leans, and when it falls.
const COINS = [
  { x: -46, to: -16, turn: -40, delay: 150 },
  { x: 40, to: 12, turn: 35, delay: 280 },
  { x: -8, to: -2, turn: -20, delay: 410 },
  { x: 54, to: 18, turn: 50, delay: 540 },
  { x: -34, to: -10, turn: -35, delay: 670 },
  { x: 16, to: 6, turn: 25, delay: 800 },
  { x: -52, to: -18, turn: -45, delay: 930 },
  { x: 30, to: 0, turn: 30, delay: 1060 },
];
const SPARKS = [
  { x: 22, y: 78, delay: 700 },
  { x: 140, y: 96, delay: 950 },
  { x: 30, y: 146, delay: 1250 },
  { x: 132, y: 56, delay: 1450 },
  { x: 14, y: 112, delay: 1650 },
];
const CONFETTI = ["#fbbf24", "#34d399", "#60a5fa", "#a78bfa", "#fb7185"];

const heightFor = (percent: number) => 8 + (Math.min(100, percent) / 100) * 78;

/** Runs from 0 to 1 once, slowing down at the end. */
function useProgress(duration: number) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    let start = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = (time: number) => {
      start ||= time;
      const done = still ? 1 : Math.min(1, (time - start) / duration);
      setProgress(1 - (1 - done) ** 3);
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [duration]);
  return progress;
}

/** Coins falling into a savings jar after money is added. Never blocks a tap. */
export function CoinJar({ amount, from, percent, onDone }: { amount: number; from: number; percent: number; onDone: () => void }) {
  const progress = useProgress(COUNT_MS);
  useEffect(() => {
    const timer = setTimeout(onDone, SHOWN_MS);
    return () => clearTimeout(timer);
    // Runs once; the parent gives each deposit its own key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const height = heightFor(percent);
  const full = percent >= 100;

  return (
    <div role="status" className="jar-overlay pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6">
      <div className="jar-panel relative flex w-64 flex-col items-center overflow-hidden rounded-3xl border border-brand-500/30 bg-shade-900/95 px-6 pt-3 pb-5 shadow-2xl shadow-black/50">
        {full &&
          Array.from({ length: 24 }, (_, index) => (
            <span
              key={index}
              className="jar-confetti absolute -top-3 h-2.5 w-1.5 rounded-sm"
              style={{ left: `${(index * 41) % 100}%`, background: CONFETTI[index % CONFETTI.length], animationDelay: `${900 + ((index * 73) % 700)}ms` }}
            />
          ))}
        <svg viewBox="0 0 160 180" className="h-52 w-48" aria-hidden="true">
          <defs>
            <clipPath id="jar-inside">
              <rect x="40" y="70" width="80" height="94" rx="18" />
            </clipPath>
            <linearGradient id="jar-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fcd34d" />
              <stop offset="1" stopColor="#d97706" />
            </linearGradient>
            <radialGradient id="jar-glow">
              <stop offset="0" stopColor="#fbbf24" stopOpacity="0.55" />
              <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="80" cy="118" r="76" fill="url(#jar-glow)" className="jar-glow" />
          <ellipse cx="80" cy="174" rx="48" ry="5" fill="#000" opacity="0.35" />

          <g className="jar-body">
            <rect x="36" y="66" width="88" height="102" rx="22" fill="#bae6fd" fillOpacity="0.12" />
            <g clipPath="url(#jar-inside)">
              {/* Rises from where the jar was to where it is now. */}
              <g className="jar-fill" style={{ "--from": `${height - heightFor(from)}px` } as React.CSSProperties}>
                <rect x="40" y={166 - height} width="80" height={height + 4} fill="url(#jar-gold)" />
                <path className="jar-wave" d={`M0 ${166 - height} q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v8 H0 z`} fill="#fcd34d" />
                {[52, 70, 91, 106, 62, 98].map((x, index) => (
                  <ellipse key={x} cx={x} cy={166 - height + 10 + (index % 3) * 13} rx="8" ry="3" fill="#fde68a" opacity="0.55" />
                ))}
              </g>
            </g>
          </g>

          {COINS.map((coin, index) => (
            <g
              key={index}
              className="jar-coin"
              style={{ "--x": `${80 + coin.x}px`, "--to": `${80 + coin.to}px`, "--turn": `${coin.turn}deg`, "--land": `${Math.max(104, 166 - height)}px`, animationDelay: `${coin.delay}ms` } as React.CSSProperties}
            >
              <g className="jar-flip" style={{ animationDelay: `${coin.delay}ms` }}>
                <circle r="11" fill="url(#jar-gold)" stroke="#b45309" strokeWidth="2" />
                <circle r="7.5" fill="none" stroke="#fde68a" strokeWidth="1" />
                <text y="3.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#78350f">₨</text>
              </g>
            </g>
          ))}

          {/* The glass is drawn over the coins, so they fall inside. */}
          <g className="jar-body" fill="none">
            <rect x="36" y="66" width="88" height="102" rx="22" stroke="#bae6fd" strokeWidth="3.5" />
            <rect x="48" y="53" width="64" height="14" rx="7" stroke="#bae6fd" strokeWidth="3.5" />
            <path d="M48 90v50" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
            <path d="M112 96v14" stroke="#fff" strokeOpacity="0.35" strokeWidth="3.5" strokeLinecap="round" />
          </g>

          {SPARKS.map((spark) => (
            <g key={spark.delay} transform={`translate(${spark.x} ${spark.y})`}>
              <path className="jar-spark" style={{ animationDelay: `${spark.delay}ms` }} d="M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2 Z" fill="#fde68a" />
            </g>
          ))}
        </svg>

        <p className="jar-amount text-2xl font-extrabold text-emerald-300 tabular-nums">+{money(Math.round(amount * progress))}</p>
        <p className="mt-0.5 text-xs text-shade-300">
          {full ? "🎉 Goal reached!" : `Jar is ${Math.round(from + (percent - from) * progress)}% full`}
        </p>
      </div>
    </div>
  );
}
