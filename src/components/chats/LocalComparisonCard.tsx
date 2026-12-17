"use client";

import { useEffect, useState } from "react";
import { BarChart3, Check, ExternalLink, Sparkles, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatProductCard } from "@/data/chats";
import { getAccessToken } from "@/lib/session";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";

const MAX_COMPARED = 3;

interface Comparison {
  rows: { label: string; values: string[]; better: number | null }[];
  verdict: string;
}

interface LocalComparisonCardProps {
  /** The product whose "Compare" button was tapped. */
  focusId: string;
  products: ChatProductCard[];
}

const money = (item: ChatProductCard) => `${item.currency} ${item.price.toLocaleString("en-US")}`;

export function LocalComparisonCard({ focusId, products }: LocalComparisonCardProps) {
  const [selected, setSelected] = useState<string[]>(() =>
    [...products]
      .sort((a, b) => Number(b.id === focusId) - Number(a.id === focusId))
      .slice(0, MAX_COMPARED)
      .map((item) => item.id)
  );
  const chosen = products.filter((item) => selected.includes(item.id));
  const key = chosen.map((item) => item.id).join("|");

  const [result, setResult] = useState<{ key: string; data?: Comparison; error?: string } | null>(null);
  const current = result?.key === key ? result : null;

  useEffect(() => {
    const picked = key.split("|");
    if (picked.length < 2) return;
    let active = true;
    // A short pause so that changing several chips asks only once.
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch("/api/ai/compare", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
          body: JSON.stringify({
            products: products
              .filter((item) => picked.includes(item.id))
              .map(({ name, price, specs, specSummary, rating, reviewCount }) => ({
                name,
                price,
                specs: specs?.length ? specs : [specSummary],
                rating,
                reviewCount,
              })),
          }),
        });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as Comparison;
        if (active) setResult({ key, data });
      } catch {
        if (active) setResult({ key, error: "AI comparison is not available right now." });
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // The chosen ids decide when to ask again; product details syncing later should not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.length > 2 ? prev.filter((item) => item !== id) : prev;
      return [...prev, id].slice(-MAX_COMPARED);
    });
  }

  const byPrice = [...products].sort((a, b) => a.price - b.price);
  const highest = byPrice[byPrice.length - 1]?.price ?? 0;

  if (products.length < 2) {
    return (
      <Card size="sm" className="w-full max-w-md border border-shade-800 bg-shade-900/95 text-shade-400 ring-0">
        <CardContent className="px-4 py-5 text-sm">At least two products are needed to compare.</CardContent>
      </Card>
    );
  }

  const columns = { gridTemplateColumns: `5rem repeat(${chosen.length}, minmax(0, 1fr))` };
  const bestPrice = Math.min(...chosen.map((item) => item.price));
  const bestRating = Math.max(...chosen.map((item) => item.rating ?? 0));

  const row = (label: string, cells: React.ReactNode[], better: number | null, rowKey = label) => (
    <div key={rowKey} className="grid items-start gap-2 border-t border-shade-800/80 px-3 py-2 text-[11px]" style={columns}>
      <span className="text-shade-500">{label}</span>
      {cells.map((cell, index) => (
        <span key={index} className={cn("min-w-0 break-words", better === index ? "font-semibold text-brand-300" : "text-shade-200")}>
          {better === index && <Check className="mr-0.5 inline size-3" />}
          {cell}
        </span>
      ))}
    </div>
  );

  return (
    <Card size="sm" className="w-full max-w-md min-w-0 gap-0 border border-shade-800 bg-shade-900/95 py-0 text-shade-100 ring-0 sm:max-w-xl">
      <CardContent className="px-0">
        <p className="flex items-center gap-1.5 px-3 pt-3 text-sm font-semibold text-white">
          <BarChart3 className="size-4 text-brand-400" />
          Compare
        </p>
        <p className="px-3 text-[11px] text-shade-500">Tap a bar to add or remove it (2 to 3 products).</p>

        {/* Price graph: bar length is proportional to price, so gaps are shown truthfully. */}
        <div className="space-y-1.5 px-3 py-3">
          {byPrice.map((item) => {
            const on = selected.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(item.id)}
                className={cn("block w-full rounded-lg border px-2 py-1.5 text-left", on ? "border-brand-500/40 bg-brand-500/5" : "border-transparent hover:bg-shade-800/60")}
              >
                <span className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className={cn("min-w-0 truncate", on ? "text-white" : "text-shade-400")}>{item.name}</span>
                  <span className="shrink-0 font-semibold text-shade-200 tabular-nums">{money(item)}</span>
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-shade-800">
                  <span
                    className={cn("block h-full rounded-full", item.price === byPrice[0].price ? "bg-brand-400" : on ? "bg-brand-700" : "bg-shade-600")}
                    style={{ width: `${Math.max(4, (item.price / highest) * 100)}%` }}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-2 border-t border-shade-800 bg-shade-950/60 px-3 py-2 text-[11px] font-semibold text-white" style={columns}>
          <span />
          {chosen.map((item) => (
            <span key={item.id} className="line-clamp-2 min-w-0">{item.name}</span>
          ))}
        </div>
        {row("Price", chosen.map(money), chosen.findIndex((item) => item.price === bestPrice))}
        {row(
          "Rating",
          chosen.map((item) =>
            item.rating ? (
              <span key={item.id}>
                <Star className="mr-0.5 inline size-3 fill-amber-400 text-amber-400" />
                {item.rating.toFixed(1)}
                {item.reviewCount ? ` (${item.reviewCount})` : ""}
              </span>
            ) : "—"
          ),
          bestRating > 0 ? chosen.findIndex((item) => item.rating === bestRating) : null
        )}
        {row("Stock", chosen.map((item) => item.stockLabel), null)}
        {current?.data?.rows.map((entry, index) => row(entry.label, entry.values, entry.better, `${entry.label}-${index}`))}
        {row(
          "Store",
          chosen.map((item) =>
            item.sourceUrl ? (
              <a key={item.id} href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-300 hover:text-brand-200">
                Open <ExternalLink className="size-3" />
              </a>
            ) : item.seller
          ),
          null
        )}

        <div className="border-t border-shade-800 bg-brand-500/5 px-3 py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-300">
            <Sparkles className="size-3.5" />
            AI advice
          </p>
          <p className={cn("mt-1 text-sm", current?.data ? "text-shade-100" : "text-shade-500")}>
            {current?.data?.verdict || current?.error || "Comparing..."}
          </p>
          {current?.data && current.data.rows.length > 0 && (
            <p className="mt-1.5 text-[10px] text-shade-500">Specifications are summarised by AI. Confirm them on the store page.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
