"use client";

import { getCountry } from "@/lib/country";
import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

interface Point {
  day: string;
  price: number;
}

const WIDTH = 280;
const HEIGHT = 56;
const PAD = 5;

const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
const date = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** The prices this store page really showed, one per day it was read. */
export function PriceHistory({ url }: { url: string }) {
  const [result, setResult] = useState<{ url: string; points: Point[] } | null>(null);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    apiFetch("/api/ai/price-history", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
      body: JSON.stringify({ url }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data: { points: Point[] }) => {
        if (current) setResult({ url, points: data.points });
      })
      // History is extra; the page works without it.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [url]);

  const points = result?.url === url ? result.points : [];
  if (points.length === 0) return null;
  if (points.length === 1) {
    return <p className="text-[11px] text-shade-500">Price history started on {date(points[0].day)}.</p>;
  }

  const prices = points.map((point) => point.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const first = Date.parse(points[0].day);
  const span = Date.parse(points[points.length - 1].day) - first;
  // Days are placed by date, so a gap in checks looks like a gap in time.
  const x = (point: Point) => PAD + ((Date.parse(point.day) - first) / span) * (WIDTH - PAD * 2);
  const y = (price: number) =>
    high === low ? HEIGHT / 2 : PAD + ((high - price) / (high - low)) * (HEIGHT - PAD * 2);
  const shown = points[active ?? points.length - 1];

  function move(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    const nearest = points.reduce(
      (best, point, index) => (Math.abs(x(point) - at) < Math.abs(x(points[best]) - at) ? index : best),
      0
    );
    setActive(nearest);
  }

  return (
    <figure className="space-y-1">
      <figcaption className="flex items-baseline justify-between gap-2 text-[11px] text-shade-500">
        <span>Price history</span>
        <span className="text-shade-200 tabular-nums">
          {date(shown.day)}: {money(shown.price)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={`Price from ${date(points[0].day)} to ${date(points[points.length - 1].day)}, between ${money(low)} and ${money(high)}`}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setActive(null)}
      >
        <polyline
          points={points.map((point) => `${x(point)},${y(point.price)}`).join(" ")}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-brand-500"
        />
        <circle cx={x(shown)} cy={y(shown.price)} r={4} strokeWidth={2} className="fill-brand-400 stroke-shade-900" />
      </svg>
      <p className="flex justify-between text-[11px] text-shade-500 tabular-nums">
        <span>Lowest {money(low)}</span>
        <span>Highest {money(high)}</span>
      </p>
    </figure>
  );
}
