"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, Clock, ShieldCheck, Star, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  ChatPriceComparison,
  ChatPriceFilters,
  ChatSellerListing,
} from "@/data/chats";
import {
  analyzeListings,
  applyFilters,
  formatDelivery,
  sortByTotal,
  totalCost,
} from "@/lib/price-compare";
import { cn } from "@/lib/utils";

type SortKey = "low" | "high";

const SORT_TABS: { id: SortKey; label: string }[] = [
  { id: "low", label: "Low to high" },
  { id: "high", label: "High to low" },
];

const FILTER_CHIPS: { key: keyof ChatPriceFilters; label: string }[] = [
  { key: "verifiedOnly", label: "Verified" },
  { key: "freeDelivery", label: "Free delivery" },
  { key: "fastDelivery", label: "Fast (3 days or less)" },
];

interface PriceComparisonCardProps {
  comparison: ChatPriceComparison;
  onSelect: (listing: ChatSellerListing) => void;
}

export function PriceComparisonCard({
  comparison,
  onSelect,
}: PriceComparisonCardProps) {
  const [sortKey, setSortKey] = useState<SortKey>("low");
  const [filters, setFilters] = useState<ChatPriceFilters>({
    verifiedOnly: false,
    freeDelivery: false,
    fastDelivery: false,
    ...comparison.filters,
  });
  const { currency, productName, source } = comparison;

  const visible = useMemo(
    () => applyFilters(comparison.listings, filters),
    [comparison.listings, filters]
  );
  const listings = visible.length > 0 ? visible : comparison.listings;
  const noMatches = visible.length === 0;
  const insights = useMemo(() => analyzeListings(listings), [listings]);

  const sorted = useMemo(() => {
    const ascending = sortByTotal(listings);
    return sortKey === "low" ? ascending : [...ascending].reverse();
  }, [listings, sortKey]);

  const maxTotal = totalCost(insights.highest);

  function renderBadges(listing: ChatSellerListing) {
    return (
      <>
        {listing.id === insights.lowest.id && (
          <Badge className="h-4 gap-1 bg-emerald-500 px-1.5 text-[10px] font-semibold text-zinc-950">
            <TrendingDown className="size-2.5" />
            Lowest
          </Badge>
        )}
        {listing.id === insights.highest.id && listings.length > 1 && (
          <Badge
            variant="outline"
            className="h-4 border-amber-500/40 bg-amber-500/10 px-1.5 text-[10px] text-amber-300"
          >
            Highest
          </Badge>
        )}
      </>
    );
  }

  return (
    <Card
      size="sm"
      className="w-full max-w-md min-w-0 gap-3 border border-zinc-800 bg-zinc-900/95 text-zinc-100 shadow-md ring-0 sm:max-w-xl"
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-1.5 truncate text-sm text-white">
              Price comparison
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
            </CardTitle>
            <CardDescription className="truncate text-xs text-zinc-400">
              {productName} · {listings.length}{" "}
              {listings.length === 1 ? "seller" : "sellers"}
            </CardDescription>
          </div>
          <Tabs
            value={sortKey}
            onValueChange={(value) => setSortKey(value as SortKey)}
          >
            <TabsList className="group-data-horizontal/tabs:h-7 bg-zinc-800/80">
              {SORT_TABS.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="px-2 text-[11px]"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>

      <div className="flex flex-wrap items-center gap-1.5 px-3">
        {FILTER_CHIPS.map((chip) => {
          const on = filters[chip.key];
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setFilters((prev) => ({ ...prev, [chip.key]: !prev[chip.key] }))
              }
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                on
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  : "border-zinc-700 bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {noMatches && (
        <p className="mx-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
          No seller matches these filters, so all sellers are shown.
        </p>
      )}

      <CardContent className="px-0">
        {sorted.map((listing, index) => {
          const total = totalCost(listing);
          const isLowest = listing.id === insights.lowest.id;
          const widthPct = Math.max(8, Math.round((total / maxTotal) * 100));
          return (
            <div key={listing.id}>
              {index > 0 && <Separator className="bg-zinc-800" />}
              <div
                className={cn(
                  "space-y-2 px-3 py-2.5",
                  isLowest && "bg-emerald-500/5"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-white">
                        {listing.seller}
                      </span>
                      {listing.verified && (
                        <BadgeCheck className="size-3.5 shrink-0 text-emerald-400" />
                      )}
                      {renderBadges(listing)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3 fill-amber-400 text-amber-400" />
                        {listing.rating.toFixed(1)}
                        <span className="text-zinc-500">
                          ({listing.reviews.toLocaleString()})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatDelivery(listing)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="size-3" />
                        {listing.warranty}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        "text-sm font-semibold",
                        isLowest ? "text-emerald-400" : "text-white"
                      )}
                    >
                      {currency} {total.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      {listing.deliveryFee > 0
                        ? `${listing.price.toLocaleString()} + delivery`
                        : "delivery included"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        isLowest ? "bg-emerald-500" : "bg-zinc-600"
                      )}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant={isLowest ? "default" : "outline"}
                    onClick={() => onSelect(listing)}
                    className={cn(
                      "shrink-0 px-3 font-medium",
                      isLowest
                        ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        : "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-white"
                    )}
                  >
                    Select
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>

      <CardFooter className="gap-2 border-zinc-800 bg-transparent px-3 py-2 text-[11px] text-zinc-400">
        <TrendingDown className="size-3.5 shrink-0 text-emerald-400" />
        <span>
          {currency} {insights.spread.toLocaleString()} difference between the
          lowest and highest{listings.length < comparison.listings.length ? " shown" : ""}. Totals include delivery fees.
        </span>
      </CardFooter>
    </Card>
  );
}
