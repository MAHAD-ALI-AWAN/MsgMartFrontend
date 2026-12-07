"use client";

import { useMemo } from "react";
import { TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatPriceHistory } from "@/data/chats";
import { cn } from "@/lib/utils";

const WIDTH = 320;
const HEIGHT = 120;
const PAD_X = 6;
const PAD_Y = 10;

function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function HistoryCard({ history }: { history: ChatPriceHistory }) {
  const { points, currency, productName, source } = history;

  const chart = useMemo(() => {
    const prices = points.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = Math.max(max - min, 1);
    const x = (i: number) =>
      PAD_X + (i / Math.max(points.length - 1, 1)) * (WIDTH - PAD_X * 2);
    const y = (price: number) =>
      PAD_Y + (1 - (price - min) / range) * (HEIGHT - PAD_Y * 2);
    const line = points
      .map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.price).toFixed(1)}`)
      .join(" ");
    const area = `${line} L${x(points.length - 1).toFixed(1)},${HEIGHT} L${x(0).toFixed(1)},${HEIGHT} Z`;
    const minIndex = prices.indexOf(min);
    const last = points.length - 1;
    return {
      min,
      max,
      line,
      area,
      minPoint: { x: x(minIndex), y: y(min) },
      lastPoint: { x: x(last), y: y(points[last].price) },
    };
  }, [points]);

  if (points.length === 0) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.price - first.price;

  return (
    <Card
      size="sm"
      className="w-full max-w-md min-w-0 gap-0 border border-zinc-800 bg-zinc-900/95 py-0 text-zinc-100 shadow-md ring-0 sm:max-w-xl"
    >
      <CardContent className="space-y-3 px-3 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <TrendingDown className="size-4 text-emerald-400" />
              Price history · 30 days
            </p>
            <p className="truncate text-xs text-zinc-400">{productName}</p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "h-4 px-1.5 text-[10px]",
              source === "live"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/40 bg-amber-500/10 text-amber-300"
            )}
          >
            {source === "live" ? "Live prices" : "Demo data"}
          </Badge>
        </div>

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Lowest delivered price of ${productName} over the last 30 days`}
          className="h-28 w-full"
          preserveAspectRatio="none"
        >
          <path d={chart.area} className="fill-emerald-500/10" />
          <path
            d={chart.line}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-emerald-400"
          />
          <circle
            cx={chart.minPoint.x}
            cy={chart.minPoint.y}
            r={3}
            className="fill-emerald-300"
          />
          <circle
            cx={chart.lastPoint.x}
            cy={chart.lastPoint.y}
            r={3.5}
            className="fill-white"
          />
        </svg>

        <div className="flex justify-between text-[10px] text-zinc-500">
          <span>{formatDay(first.date)}</span>
          <span>{formatDay(last.date)}</span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="30-day low" value={`${currency} ${chart.min.toLocaleString()}`} tone="good" />
          <Stat label="Today" value={`${currency} ${last.price.toLocaleString()}`} />
          <Stat label="30-day high" value={`${currency} ${chart.max.toLocaleString()}`} tone="warn" />
        </div>

        <p className="text-[11px] text-zinc-500">
          {change === 0
            ? "Same as 30 days ago."
            : `${change < 0 ? "Down" : "Up"} ${currency} ${Math.abs(change).toLocaleString()} since ${formatDay(first.date)}.`}{" "}
          Lowest delivered price across sellers.
        </p>
      </CardContent>
    </Card>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "warn";
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
      <p className="text-[10px] text-zinc-500">{label}</p>
      <p
        className={cn(
          "text-xs font-semibold tabular-nums",
          tone === "good" && "text-emerald-300",
          tone === "warn" && "text-amber-300",
          !tone && "text-white"
        )}
      >
        {value}
      </p>
    </div>
  );
}
