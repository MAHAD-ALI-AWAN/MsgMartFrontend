"use client";

// One search across MsgMart Store and every seller's shop, cheapest first.
import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, storeApi } from "@/lib/store";

interface Found {
  id: number;
  name: string;
  brand: string;
  emoji: string;
  price: number;
  oldPrice: number | null;
  stock: number;
  shopId: number;
  shop: string;
  shopEmoji: string;
  verified: boolean;
}

/** Asks the chat list to open a shop's chat (MsgMart Store for 0). */
export const openShopChat = (shopId: number) => window.dispatchEvent(new CustomEvent("msgmart:open-shop", { detail: shopId }));

export function SearchAll({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const words = query.trim();
    const timer = window.setTimeout(() => {
      setError("");
      if (words.length < 2) return setResults(null);
      setBusy(true);
      storeApi<{ results: Found[] }>(`search?q=${encodeURIComponent(words)}`)
        .then(
          ({ results: rows }) => setResults(rows),
          (problem: Error) => {
            setResults(null);
            setError(problem.message);
          }
        )
        .finally(() => setBusy(false));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const cheapest = results?.length ? Math.min(...results.filter((item) => item.stock).map((item) => item.price)) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-shade-800 bg-shade-900 text-shade-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-white">Search all shops</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">MsgMart Store and every seller&apos;s shop, cheapest first. Tap one to open that shop&apos;s chat.</DialogDescription>
        </DialogHeader>
        <label className="flex h-10 items-center gap-2 rounded-full border border-shade-700 bg-shade-950 px-3">
          <Search className="size-4 text-shade-400" />
          <input autoFocus className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none" value={query} onChange={(event) => setQuery(event.target.value.slice(0, 80))} placeholder="e.g. redmi 13c, lawn suit" aria-label="Search all shops" />
          {busy && <Loader2 className="size-4 animate-spin text-shade-400" />}
        </label>
        <div className="max-h-[55vh] overflow-y-auto">
          {error && <p role="alert" className="py-3 text-sm text-rose-300">{error}</p>}
          {results && !results.length && <p className="py-3 text-sm text-shade-400">Nothing found in any shop.</p>}
          <ul className="divide-y divide-shade-800">
            {results?.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-shade-800/40"
                  onClick={() => {
                    openShopChat(item.shopId);
                    onOpenChange(false);
                  }}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-shade-950 text-xl" aria-hidden>{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-white">{item.name}</span>
                    <span className="flex items-center gap-1 text-xs text-shade-400">
                      {item.shopEmoji} {item.shop}
                      {item.verified && item.shopId > 0 && <BadgeCheck className="size-3.5 text-sky-400" aria-label="Verified seller" />}
                      {!item.stock && <span className="text-amber-300"> · sold out</span>}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold text-white">{money(item.price)}</span>
                    {item.stock > 0 && item.price === cheapest && results.length > 1 && <span className="block text-[10px] text-emerald-300">Cheapest</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
