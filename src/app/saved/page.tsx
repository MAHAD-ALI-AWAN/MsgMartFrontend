"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Bookmark, ExternalLink, RefreshCw, Share2, Trash2 } from "lucide-react";
import { LocalComparisonCard } from "@/components/chats/LocalComparisonCard";
import { PriceHistory } from "@/components/chats/PriceHistory";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSavedProducts } from "@/hooks/use-user-data";
import { useIsClient } from "@/lib/local-store";
import { getAccessToken } from "@/lib/session";
import { whatsAppLink } from "@/lib/share";
import { cn } from "@/lib/utils";

const money = (value: number) => `PKR ${value.toLocaleString("en-US")}`;
// The most pages one price check reads.
const CHECK_LIMIT = 20;

export default function SavedPage() {
  const isClient = useIsClient();
  const { saved, toggleSaved } = useSavedProducts();
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const [comparing, setComparing] = useState(false);
  const items = isClient ? saved : [];
  // Compare with the newest price when one has been read.
  const current = items.map((item) => ({ ...item, price: prices[item.sourceUrl] ?? item.price }));

  async function checkPrices() {
    setChecking(true);
    setNote("");
    try {
      const res = await fetch("/api/ai/price-check", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
        body: JSON.stringify({ urls: items.slice(0, CHECK_LIMIT).map((item) => item.sourceUrl) }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { prices: { url: string; price: number }[] };
      setPrices(Object.fromEntries(data.prices.map((entry) => [entry.url, entry.price])));
      setNote(`Read ${data.prices.length} of ${items.length} store pages just now.`);
    } catch {
      setNote("Prices could not be checked. Please sign in and try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-3 px-3 sm:px-6">
          <Link
            href="/chats"
            aria-label="Back to chats"
            className="flex size-9 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <h1 className="text-sm font-semibold text-white">Saved products</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {items.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-zinc-800 px-6 py-12 text-center">
            <Bookmark className="size-8 text-zinc-500" />
            <p className="mt-4 text-sm font-medium text-white">Nothing saved yet</p>
            <p className="mt-1 max-w-xs text-xs text-zinc-500">Tap the bookmark on a product to keep it here.</p>
            <Link href="/chats" className={cn(buttonVariants({ size: "sm" }), "mt-4 bg-emerald-600 text-white hover:bg-emerald-500")}>
              Go to chat
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={checkPrices} disabled={checking} className="bg-emerald-600 text-white hover:bg-emerald-500">
                <RefreshCw className={cn("mr-1.5 size-4", checking && "animate-spin")} />
                Check current prices
              </Button>
              {items.length > 1 && (
                <Button type="button" variant="outline" onClick={() => setComparing((value) => !value)} className="border-zinc-700 bg-zinc-900 text-zinc-200">
                  {comparing ? "Hide comparison" : "Compare"}
                </Button>
              )}
              {note && <p className="text-xs text-zinc-400" role="status">{note}</p>}
            </div>

            {comparing && items.length > 1 && (
              <LocalComparisonCard key={current.map((item) => item.id).join("|")} focusId={current[0].id} products={current} />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((item) => {
                const now = prices[item.sourceUrl];
                const change = now === undefined ? 0 : now - item.price;
                return (
                  <article key={item.sourceUrl} className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <h2 className="line-clamp-2 text-sm font-semibold text-white">{item.name}</h2>
                        <p className="mt-0.5 text-xs text-zinc-500">{item.seller}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleSaved(item)}
                        aria-label={`Remove ${item.name} from saved`}
                        className="rounded-lg p-2 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-white tabular-nums">{money(now ?? item.price)}</p>
                      <p className={cn("text-xs", change < 0 ? "text-emerald-300" : change > 0 ? "text-rose-300" : "text-zinc-500")}>
                        {now === undefined
                          ? "Price when you saved it"
                          : change === 0
                            ? "Same as when you saved it"
                            : `${money(Math.abs(change))} ${change < 0 ? "cheaper" : "more"} than when you saved it`}
                      </p>
                    </div>
                    <PriceHistory url={item.sourceUrl} />
                    <div className="mt-auto flex items-center gap-4 text-xs font-medium text-emerald-300">
                      <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-200">
                        <ExternalLink className="size-3" />
                        Open store
                      </a>
                      <a href={whatsAppLink({ ...item, price: now ?? item.price })} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-200">
                        <Share2 className="size-3" />
                        WhatsApp
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
