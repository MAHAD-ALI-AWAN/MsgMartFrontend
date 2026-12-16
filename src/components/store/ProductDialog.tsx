"use client";

import { ReportLink } from "@/components/ReportDialog";
import { useState } from "react";
import { Banknote, Check, GitCompareArrows, Minus, Plus, Send, ShoppingCart, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useNow } from "@/hooks/use-now";
import { discountOf, findProducts, timeLeft, LOW_STOCK, MAX_QTY, money, serviceFeeOf, type Catalog, type StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ProductArt, SaveButton, Stars } from "./ProductArt";
import type { Shop } from "./ProductResults";
import { Reviews } from "./Reviews";

export function ProductDialog({ product, start = "details", catalog, shop, defaultName, onClose, onReviewed, onShare }: {
  product: StoreProduct;
  start?: "details" | "reviews";
  catalog: Catalog;
  shop: Shop;
  defaultName: string;
  onClose: () => void;
  onReviewed: () => void;
  onShare: (product: StoreProduct) => void;
}) {
  const [tab, setTab] = useState<"details" | "reviews">(start);
  const [qty, setQty] = useState(1);
  const now = useNow();
  const held = shop.inCart(product.id);
  const room = Math.max(0, Math.min(MAX_QTY, product.stock) - held);
  const adding = Math.min(qty, room);
  const similar = findProducts(catalog.products, { category: product.categoryId }).filter((item) => item.id !== product.id).slice(0, 6);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden border-shade-800 bg-shade-950 p-0 text-shade-100 sm:max-w-md">
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--color-shade-700)_transparent] [scrollbar-width:thin]">
          <div className="group relative">
            <ProductArt product={product} className="h-44 w-full text-8xl" />
            {product.oldPrice && <span className="absolute bottom-2 left-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-emerald-950">{discountOf(product)}% OFF</span>}
            <SaveButton saved={shop.isSaved(product.id)} name={product.name} onToggle={() => shop.toggleSaved(product.id)} className="absolute right-3 bottom-2 size-9" />
          </div>
          <div className="space-y-3 p-4">
            <div>
              <p className="text-[11px] font-medium tracking-wider text-brand-300 uppercase">{product.brand}</p>
              <DialogTitle className="mt-0.5 text-lg leading-snug font-bold text-white">{product.name}</DialogTitle>
              <button type="button" onClick={() => setTab("reviews")} className="mt-1 flex items-center gap-1.5 text-xs text-shade-400 hover:text-white">
                <Stars value={product.rating} /> {product.rating.toFixed(1)} · {product.reviewCount} reviews · {product.sold.toLocaleString("en-US")} sold
              </button>
            </div>
            <p className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-bold text-white">{money(product.price)}</span>
              {product.oldPrice && (
                <>
                  <span className="text-sm text-shade-500 line-through">{money(product.oldPrice)}</span>
                  <span className="text-xs font-semibold text-emerald-300">You save {money(product.oldPrice - product.price)}</span>
                </>
              )}
              {timeLeft(product.dealEndsAt, now) && <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-semibold text-rose-200">⏱ Flash deal ends in {timeLeft(product.dealEndsAt, now)}</span>}
            </p>
            {product.variants?.length ? (
              <p className="text-xs text-shade-300">
                Comes in: {product.variants.map((variant) => <span key={variant.label} className={cn("mr-1 inline-block rounded-md border px-1.5", variant.stock ? "border-shade-600" : "border-shade-800 text-shade-600 line-through")}>{variant.label}</span>)}
                <span className="block text-shade-500">Pick yours in the cart.</span>
              </p>
            ) : null}

            <div className="flex gap-2">
              <button type="button" aria-pressed={shop.isCompared(product.id)} onClick={() => shop.toggleCompare(product.id)} className={cn("flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs", shop.isCompared(product.id) ? "border-brand-500 bg-brand-500/20 text-brand-100" : "border-shade-700 text-shade-200 hover:border-brand-500/50")}>
                <GitCompareArrows className="size-3.5" /> {shop.isCompared(product.id) ? "In compare" : "Compare"}
              </button>
              <button type="button" onClick={() => onShare(product)} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-shade-700 text-xs text-shade-200 hover:border-brand-500/50">
                <Send className="size-3.5" /> Send to a chat
              </button>
            </div>

            <div className="flex gap-1 rounded-full bg-shade-900 p-1" role="tablist">
              {(["details", "reviews"] as const).map((id) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("h-8 flex-1 rounded-full text-xs font-semibold capitalize", tab === id ? "bg-brand-600 text-white" : "text-shade-400 hover:text-white")}>
                  {id === "reviews" ? `Reviews (${product.reviewCount})` : "Details"}
                </button>
              ))}
            </div>

            {tab === "details" ? (
              <>
                <DialogDescription className="text-sm leading-relaxed text-shade-300">{product.description}</DialogDescription>
                <ul className="space-y-1.5">
                  {product.specs.map((spec) => (
                    <li key={spec} className="flex items-center gap-2 text-xs text-shade-200"><Check className="size-3.5 shrink-0 text-emerald-400" /> {spec}</li>
                  ))}
                </ul>
                <ul className="grid grid-cols-2 gap-2 text-[11px] text-shade-300">
                  <li className="flex items-center gap-2 rounded-xl bg-shade-900 p-2.5"><Truck className="size-4 shrink-0 text-brand-300" /> {(() => { const charge = (product.price >= catalog.delivery.freeFrom ? 0 : catalog.delivery.fee) + serviceFeeOf(catalog.delivery, product.price); return charge ? `Delivery ${money(charge)}` : "Free delivery"; })()}</li>
                  <li className="flex items-center gap-2 rounded-xl bg-shade-900 p-2.5"><Banknote className="size-4 shrink-0 text-brand-300" /> Cash on delivery or card</li>
                </ul>
              </>
            ) : (
              <Reviews productId={product.id} defaultName={defaultName} onSaved={onReviewed} />
            )}
            <p className="text-right"><ReportLink kind="product" targetId={product.id} /></p>

            {similar.length > 0 && (
              <section className="space-y-2 border-t border-shade-800 pt-3">
                <h5 className="text-xs font-semibold text-white">You may also like</h5>
                <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {similar.map((item) => (
                    <li key={item.id} className="w-28 shrink-0">
                      <button type="button" onClick={() => shop.open(item)} className="group w-full overflow-hidden rounded-xl border border-shade-800 bg-shade-900 text-left hover:border-brand-500/50">
                        <ProductArt product={item} className="h-16 w-full text-3xl" />
                        <span className="block p-2">
                          <span className="block truncate text-[11px] text-shade-300">{item.name}</span>
                          <span className="block text-xs font-bold text-white">{money(item.price)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-shade-800 bg-shade-900/90 p-3">
          {product.stock > 0 && product.stock <= LOW_STOCK && <p className="mb-2 text-center text-[11px] font-medium text-amber-300">Only {product.stock} left in stock</p>}
          {room > 0 ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-full bg-shade-950 p-1">
                <Button type="button" variant="ghost" size="icon" aria-label="Fewer" disabled={adding <= 1} onClick={() => setQty(adding - 1)} className="size-8 rounded-full text-white">
                  <Minus className="size-4" />
                </Button>
                <span className="w-6 text-center text-sm font-semibold text-white" aria-live="polite">{adding}</span>
                <Button type="button" variant="ghost" size="icon" aria-label="More" disabled={adding >= room} onClick={() => setQty(adding + 1)} className="size-8 rounded-full text-white">
                  <Plus className="size-4" />
                </Button>
              </div>
              <Button
                type="button"
                onClick={() => {
                  shop.setQty(product.id, held + adding);
                  onClose();
                }}
                className="h-11 flex-1 rounded-full bg-brand-600 text-sm font-semibold text-white hover:bg-brand-500"
              >
                <ShoppingCart className="mr-1.5 size-4" /> Add · {money(product.price * adding)}
              </Button>
            </div>
          ) : (
            <p className="py-2 text-center text-sm text-shade-400">{product.stock ? `You have all ${held} in your cart.` : "Out of stock"}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
