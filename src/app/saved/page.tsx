"use client";

import { getCountry } from "@/lib/country";
import Link from "next/link";
import { createElement, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Bookmark, ExternalLink, GitCompareArrows, MessageSquare, RefreshCw, Share2, Store, Trash2 } from "lucide-react";
import { LocalComparisonCard } from "@/components/chats/LocalComparisonCard";
import { getCategoryIcon } from "@/components/chats/product-icons";
import { EmptyState, PageShell } from "@/components/PageShell";
import { PriceHistory } from "@/components/chats/PriceHistory";
import { Button, buttonVariants } from "@/components/ui/button";
import type { SavedProduct } from "@/hooks/use-user-data";
import { useSavedProducts } from "@/hooks/use-user-data";
import { useIsClient } from "@/lib/local-store";
import { getAccessToken } from "@/lib/session";
import { whatsAppLink } from "@/lib/share";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";

const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
// The most pages one price check reads.
const CHECK_LIMIT = 20;

function savedOn(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : `Saved ${date.toLocaleDateString("en-US", { day: "numeric", month: "short" })}`;
}

function SavedCard({ item, now, onRemove }: { item: SavedProduct; now?: number; onRemove: () => void }) {
  const change = now === undefined ? 0 : now - item.price;
  const image = item.imageUrls?.[0];

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-shade-800 bg-shade-900/70 transition hover:border-brand-500/40 hover:shadow-lg hover:shadow-brand-500/5">
      <div className="relative flex h-40 items-center justify-center bg-gradient-to-br from-shade-800 to-shade-900">
        {image ? (
          // Store images come from many hosts, so a plain img is used.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="size-full object-contain p-4" referrerPolicy="no-referrer" />
        ) : (
          createElement(getCategoryIcon(item.category), { className: "size-12 text-shade-500" })
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name} from saved`}
          className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-shade-950/70 text-shade-300 backdrop-blur hover:bg-rose-500/20 hover:text-rose-300"
        >
          <Trash2 className="size-4" />
        </button>
        {change !== 0 && (
          <span
            className={cn(
              "absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
              change < 0 ? "bg-emerald-500/90 text-emerald-950" : "bg-rose-500/90 text-white"
            )}
          >
            {change < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
            {money(Math.abs(change))}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs text-shade-400">
            <Store className="size-3.5" />
            <span className="truncate">{item.seller}</span>
            {item.savedAt && <span className="ml-auto shrink-0 text-shade-500">{savedOn(item.savedAt)}</span>}
          </p>
          <h2 className="mt-1 line-clamp-2 text-sm font-semibold text-white">{item.name}</h2>
          {item.specSummary && <p className="mt-0.5 line-clamp-1 text-xs text-shade-500">{item.specSummary}</p>}
        </div>

        <div>
          <p className="text-xl font-bold text-white tabular-nums">{money(now ?? item.price)}</p>
          <p className={cn("text-xs", change < 0 ? "text-emerald-300" : change > 0 ? "text-rose-300" : "text-shade-500")}>
            {now === undefined
              ? "Price when you saved it"
              : change === 0
                ? "Same as when you saved it"
                : `${change < 0 ? "Cheaper" : "Costlier"} than ${money(item.price)} when you saved it`}
          </p>
        </div>

        <PriceHistory url={item.sourceUrl} />

        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <a href={item.sourceUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: "sm" }), "rounded-full bg-brand-600 text-white hover:bg-brand-500")}>
            <ExternalLink className="size-3.5" />
            Open store
          </a>
          <a
            href={whatsAppLink({ ...item, price: now ?? item.price })}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }), "rounded-full border-shade-700 bg-transparent text-shade-200 hover:bg-shade-800")}
          >
            <Share2 className="size-3.5" />
            Share
          </a>
        </div>
      </div>
    </article>
  );
}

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
      const res = await apiFetch("/api/ai/price-check", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
        body: JSON.stringify({ urls: items.slice(0, CHECK_LIMIT).map((item) => item.sourceUrl) }),
      });
      if (!res.ok) {
        const { message } = (await res.json().catch(() => ({}))) as { message?: unknown };
        const reason = [message].flat().filter(Boolean).join(". ");
        setNote(res.status === 401 ? "Please sign in and try again." : res.status === 429 ? "Too many tries. Wait a minute." : `Prices could not be checked. ${reason || "Please try again."}`);
        return;
      }
      const data = (await res.json()) as { prices: { url: string; price: number }[] };
      setPrices(Object.fromEntries(data.prices.map((entry) => [entry.url, entry.price])));
      setNote(`Read ${data.prices.length} of ${items.length} store pages just now.`);
    } catch {
      setNote("Prices could not be checked. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  const drops = items.filter((item) => prices[item.sourceUrl] !== undefined && prices[item.sourceUrl] < item.price).length;

  return (
    <PageShell
      title="Saved products"
      subtitle={items.length ? `${items.length} ${items.length === 1 ? "product" : "products"}` : "Your shortlist"}
      icon={Bookmark}
      width="max-w-5xl"
    >
      {items.length === 0 ? (
        <EmptyState icon={Bookmark} title="Nothing saved yet" text="Tap the bookmark on any product in a chat to keep it here and watch its price.">
          <Link href="/chats" className={cn(buttonVariants(), "mt-5 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500")}>
            <MessageSquare className="size-4" />
            Find products
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-shade-800 bg-shade-900/60 p-3">
            <Button type="button" onClick={checkPrices} disabled={checking} className="rounded-full bg-brand-600 px-4 text-white hover:bg-brand-500">
              <RefreshCw className={cn("size-4", checking && "animate-spin")} />
              {checking ? "Checking..." : "Check current prices"}
            </Button>
            {items.length > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setComparing((value) => !value)}
                aria-pressed={comparing}
                className={cn("rounded-full border-shade-700 bg-transparent px-4 text-shade-200 hover:bg-shade-800", comparing && "border-brand-500/50 text-brand-200")}
              >
                <GitCompareArrows className="size-4" />
                {comparing ? "Hide comparison" : "Compare all"}
              </Button>
            )}
            {note && (
              <p className="px-2 text-xs text-shade-400" role="status">
                {note}
                {drops > 0 && <span className="ml-1 text-emerald-300">{drops} cheaper now.</span>}
              </p>
            )}
          </div>

          {comparing && items.length > 1 && (
            <LocalComparisonCard key={current.map((item) => item.id).join("|")} focusId={current[0].id} products={current} />
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <SavedCard key={item.sourceUrl} item={item} now={prices[item.sourceUrl]} onRemove={() => toggleSaved(item)} />
            ))}
          </div>
        </>
      )}
    </PageShell>
  );
}
