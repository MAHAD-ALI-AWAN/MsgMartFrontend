"use client";

import { useState } from "react";
import { Minus, Plus, ShoppingCart, SlidersHorizontal, Star } from "lucide-react";
import { useNow } from "@/hooks/use-now";
import { applyFilters, discountOf, timeLeft, findProducts, LOW_STOCK, MAX_QTY, money, PRICE_BANDS, type Filters, type ProductQuery, type Sort, type StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ProductArt, SaveButton } from "./ProductArt";

const SORTS: Array<[Sort, string]> = [["picked", "Best match"], ["popular", "Best selling"], ["rating", "Top rated"], ["low", "Price: low to high"], ["high", "Price: high to low"]];
const PAGE = 6;

export interface Shop {
  inCart: (id: number) => number;
  setQty: (id: number, qty: number) => void;
  isSaved: (id: number) => boolean;
  toggleSaved: (id: number) => void;
  open: (product: StoreProduct) => void;
  isCompared: (id: number) => boolean;
  toggleCompare: (id: number) => void;
}

export function ProductResults({ products, query, shop }: { products: StoreProduct[]; query: ProductQuery; shop: Shop }) {
  const [sort, setSort] = useState<Sort>(query.sort ?? "popular");
  const [shown, setShown] = useState(PAGE);
  const [filters, setFilters] = useState<Filters>({});
  const [filtering, setFiltering] = useState(false);
  const all = findProducts(products, query, sort);
  if (!all.length) return null;
  const found = applyFilters(all, filters);
  const brands = [...new Set(all.map((product) => product.brand))].sort();
  const active = (filters.band !== undefined ? 1 : 0) + (filters.brands?.length ?? 0) + (filters.sale ? 1 : 0) + (filters.topRated ? 1 : 0);
  const chip = (on: boolean) => cn("shrink-0 rounded-full border px-3 py-1 text-[11px] transition-colors", on ? "border-brand-500 bg-brand-500/20 text-brand-100" : "border-shade-800 bg-shade-900 text-shade-400 hover:text-white");

  return (
    <div className="w-full max-w-2xl space-y-2.5">
      {all.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" onWheel={(event) => event.currentTarget.scrollBy({ left: event.deltaY })}>
          <button type="button" aria-expanded={filtering} onClick={() => setFiltering(!filtering)} className={cn(chip(filtering || active > 0), "flex items-center gap-1 font-semibold")}>
            <SlidersHorizontal className="size-3" /> Filter{active ? ` (${active})` : ""}
          </button>
          {SORTS.filter(([id]) => id !== "picked" || query.sort === "picked").map(([id, label]) => (
            <button key={id} type="button" aria-pressed={sort === id} onClick={() => setSort(id)} className={chip(sort === id)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {filtering && (
        <div className="space-y-2.5 rounded-2xl border border-shade-800 bg-shade-900 p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Price">
            {PRICE_BANDS.map((band, index) => (
              <button key={band.label} type="button" aria-pressed={filters.band === index} onClick={() => setFilters({ ...filters, band: filters.band === index ? undefined : index })} className={chip(filters.band === index)}>
                {band.label}
              </button>
            ))}
          </div>
          {brands.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Brand">
              {brands.map((brand) => {
                const on = filters.brands?.includes(brand) ?? false;
                return (
                  <button key={brand} type="button" aria-pressed={on} onClick={() => setFilters({ ...filters, brands: on ? filters.brands!.filter((item) => item !== brand) : [...(filters.brands ?? []), brand] })} className={chip(on)}>
                    {brand}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" aria-pressed={Boolean(filters.sale)} onClick={() => setFilters({ ...filters, sale: !filters.sale })} className={chip(Boolean(filters.sale))}>On sale</button>
            <button type="button" aria-pressed={Boolean(filters.topRated)} onClick={() => setFilters({ ...filters, topRated: !filters.topRated })} className={chip(Boolean(filters.topRated))}>4.5★ and up</button>
            <span className="ml-auto text-[11px] text-shade-500">{found.length} of {all.length}</span>
            {active > 0 && <button type="button" onClick={() => setFilters({})} className="text-[11px] text-brand-300 hover:underline">Clear</button>}
          </div>
        </div>
      )}
      {!found.length && <p className="rounded-2xl border border-dashed border-shade-700 p-4 text-center text-xs text-shade-400">No product fits these filters.</p>}
      <ul className="grid grid-cols-2 gap-2.5 xl:grid-cols-3">
        {found.slice(0, shown).map((product) => (
          <ProductTile key={product.id} product={product} shop={shop} />
        ))}
      </ul>
      {found.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="h-9 w-full rounded-full border border-shade-700 bg-shade-900/80 text-xs font-medium text-shade-200 hover:border-brand-500/50 hover:text-white">
          Show more · {found.length - shown} left
        </button>
      )}
    </div>
  );
}

function ProductTile({ product, shop }: { product: StoreProduct; shop: Shop }) {
  const now = useNow();
  const qty = shop.inCart(product.id);
  const most = Math.min(MAX_QTY, product.stock);

  return (
    <li className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-shade-800 bg-shade-900 transition-colors hover:border-brand-500/50">
      <button type="button" onClick={() => shop.open(product)} className="flex min-w-0 flex-1 flex-col text-left" aria-label={`Details of ${product.name}`}>
        <ProductArt product={product} className="h-28 w-full text-5xl" />
        <span className="flex w-full flex-1 flex-col gap-1 p-3 pb-2">
          <span className="text-[10px] font-medium tracking-wider text-shade-500 uppercase">{product.brand}</span>
          <span className="line-clamp-2 text-xs leading-snug font-medium text-white">{product.name}</span>
          <span className="flex items-center gap-1 text-[11px] text-shade-400">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            <span className="font-semibold text-shade-200">{product.rating.toFixed(1)}</span> ({product.reviewCount})
          </span>
          <span className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
            <span className="text-[15px] font-bold text-white">{money(product.price)}</span>
            {product.oldPrice && <span className="text-[11px] text-shade-500 line-through">{product.oldPrice.toLocaleString("en-US")}</span>}
          </span>
          {timeLeft(product.dealEndsAt, now) && <span className="text-[10px] font-semibold text-rose-300">⏱ Ends in {timeLeft(product.dealEndsAt, now)}</span>}
          {product.variants?.length ? <span className="text-[10px] text-shade-400">{product.variants.length} sizes / colours</span> : null}
          {product.stock > 0 && product.stock <= LOW_STOCK && <span className="text-[10px] font-medium text-amber-300">Only {product.stock} left</span>}
        </span>
      </button>
      {product.oldPrice && <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-emerald-950">{discountOf(product)}% OFF</span>}
      <SaveButton saved={shop.isSaved(product.id)} name={product.name} onToggle={() => shop.toggleSaved(product.id)} className="absolute top-1.5 right-1.5" />
      <div className="px-3 pb-3">
        {qty ? (
          <div className="flex h-9 items-center justify-between rounded-full border border-brand-500/50 bg-brand-500/10 px-1">
            <button type="button" aria-label={`One fewer ${product.name}`} onClick={() => shop.setQty(product.id, qty - 1)} className="flex size-7 items-center justify-center rounded-full text-white hover:bg-brand-500/30">
              <Minus className="size-3.5" />
            </button>
            <span className="text-xs font-semibold text-white" aria-live="polite">{qty} in cart</span>
            <button type="button" aria-label={`One more ${product.name}`} disabled={qty >= most} onClick={() => shop.setQty(product.id, qty + 1)} className="flex size-7 items-center justify-center rounded-full text-white hover:bg-brand-500/30 disabled:opacity-40">
              <Plus className="size-3.5" />
            </button>
          </div>
        ) : (
          <button type="button" disabled={!product.stock} onClick={() => shop.setQty(product.id, 1)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-brand-600 text-xs font-semibold text-white hover:bg-brand-500 disabled:bg-shade-800 disabled:text-shade-500">
            {product.stock ? <><ShoppingCart className="size-3.5" /> Add to cart</> : "Out of stock"}
          </button>
        )}
      </div>
    </li>
  );
}
