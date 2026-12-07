"use client";

import { Check, ExternalLink, ShieldCheck, Star, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ChatProductCard } from "@/data/chats";
import { getCategoryIcon } from "./product-icons";
import { ProductGallery } from "./ProductGallery";

interface LiveProductDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ChatProductCard;
  onCompare?: () => void;
}

export function LiveProductDetailDialog({
  open,
  onOpenChange,
  product,
  onCompare,
}: LiveProductDetailDialogProps) {
  const Icon = getCategoryIcon(product.category);
  const specs = product.specs?.length
    ? product.specs
    : product.specSummary.split(/·|\|/).map((item) => item.trim()).filter(Boolean);
  const sourceHost = (() => {
    if (!product.sourceUrl) return null;
    try {
      return new URL(product.sourceUrl).hostname.replace(/^www\./, "");
    } catch {
      return null;
    }
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-full max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden border border-zinc-800 bg-zinc-950 p-0 text-zinc-100 ring-0 sm:max-w-xl">
        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
          <ProductGallery
            name={product.name}
            labels={["Front view", "Side view", "Close-up", "In the box"]}
            imageUrls={product.imageUrls}
            Icon={Icon}
          />

          <div className="space-y-4 px-4 py-4">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-zinc-700 text-zinc-300 capitalize">{product.category ?? "Product"}</Badge>
              <Badge variant="outline" className="border-zinc-700 text-zinc-300">{product.stockLabel}</Badge>
            </div>

            <div>
              <DialogTitle className="text-lg font-semibold text-white">{product.name}</DialogTitle>
              <DialogDescription className="mt-1 text-xs text-zinc-400">
                {product.description ?? "Grounded live product details and specifications."}
              </DialogDescription>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
                <ShieldCheck className="size-4 text-emerald-400" />
                <p className="mt-2 text-[10px] uppercase text-zinc-500">Seller</p>
                <p className="text-xs font-medium text-zinc-200">{product.seller}</p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
                <Truck className="size-4 text-emerald-400" />
                <p className="mt-2 text-[10px] uppercase text-zinc-500">Availability</p>
                <p className="text-xs font-medium text-zinc-200">{product.stockLabel}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Specifications</h3>
              <div className="overflow-hidden rounded-xl border border-zinc-800">
                {specs.length > 0 ? specs.map((spec, index) => (
                  <div key={`${spec}-${index}`} className="flex items-start gap-2 border-b border-zinc-800 px-3 py-2.5 last:border-b-0">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                    <span className="text-sm text-zinc-200">{spec}</span>
                  </div>
                )) : (
                  <p className="px-3 py-4 text-sm text-zinc-400">Specifications will appear here when the source provides them.</p>
                )}
              </div>

              {product.sourceUrl && (
                <a
                  href={product.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  <ExternalLink className="size-3.5" />
                  Open source product page
                  {sourceHost ? ` (${sourceHost})` : ""}
                </a>
              )}
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Reviews
                {product.rating !== undefined && (
                  <span className="flex items-center gap-1 normal-case text-zinc-200">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" />
                    {product.rating.toFixed(1)}
                    {product.reviewCount !== undefined && (
                      <span className="font-normal text-zinc-500">({product.reviewCount} ratings)</span>
                    )}
                  </span>
                )}
              </h3>
              {product.reviews?.length ? (
                <div className="space-y-2">
                  {product.reviews.map((review, index) => (
                    <div key={index} className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                        <span className="text-amber-400">{"★".repeat(Math.round(review.rating))}</span>
                        <span className="font-medium text-zinc-300">{review.author}</span>
                        {review.date && <span>· {review.date}</span>}
                      </p>
                      {review.title && <p className="mt-1 text-sm font-medium text-zinc-100">{review.title}</p>}
                      <p className="mt-1 text-sm text-zinc-300">{review.body}</p>
                    </div>
                  ))}
                  <p className="text-[11px] text-zinc-500">Reviews from {sourceHost ?? product.seller}.</p>
                </div>
              ) : (
                <p className="rounded-xl border border-zinc-800 px-3 py-4 text-sm text-zinc-400">
                  No reviews could be read from this store. Open the product page to see them.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-zinc-800 bg-zinc-900/95 px-4 py-3">
          <p className="text-lg font-bold text-white"><span className="mr-1 text-xs text-zinc-400">{product.currency}</span>{product.price.toLocaleString()}</p>
          {onCompare && (
            <Button type="button" onClick={() => { onOpenChange(false); onCompare(); }} className="ml-auto h-9 bg-emerald-500 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">
              Compare prices
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
