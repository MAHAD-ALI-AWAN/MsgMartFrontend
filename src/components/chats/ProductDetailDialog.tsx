"use client";

import { Check, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChatProductCard } from "@/data/chats";
import { formatCount, type ProductDetail } from "@/data/product-details";
import { getCategoryIcon } from "./product-icons";
import { ProductGallery } from "./ProductGallery";
import { ProductReviews, Stars } from "./ProductReviews";
import { ProductSpecs } from "./ProductSpecs";

const TAB_TRIGGER_CLASS =
  "text-xs data-active:bg-emerald-500/20 data-active:text-emerald-300 dark:data-active:border-transparent dark:data-active:bg-emerald-500/20 dark:data-active:text-emerald-300";

interface ProductDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ChatProductCard;
  detail: ProductDetail;
  onCompare?: () => void;
}

export function ProductDetailDialog({
  open,
  onOpenChange,
  product,
  detail,
  onCompare,
}: ProductDetailDialogProps) {
  const Icon = getCategoryIcon(detail.category);
  const discount = product.originalPrice
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0;

  const trust = [
    { icon: ShieldCheck, label: "Warranty", value: detail.warranty },
    { icon: Truck, label: "Delivery", value: detail.delivery },
    { icon: RotateCcw, label: "Returns", value: detail.returns },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-full max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden border border-zinc-800 bg-zinc-950 p-0 text-zinc-100 ring-0 sm:max-w-xl">
        <div className="thin-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          <ProductGallery
            name={product.name}
            labels={detail.gallery}
            imageUrls={detail.imageUrls}
            Icon={Icon}
          />

          <div className="space-y-3 px-4 pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="h-5 border-zinc-700 px-2 text-[10px] text-zinc-300 capitalize"
              >
                {detail.category}
              </Badge>
              <Badge
                variant="outline"
                className="h-5 border-zinc-700 px-2 text-[10px] text-zinc-300"
              >
                {product.stockLabel}
              </Badge>
              {discount > 0 && (
                <Badge className="h-5 bg-emerald-500/15 px-2 text-[10px] font-semibold text-emerald-300">
                  {discount}% OFF
                </Badge>
              )}
            </div>

            <div className="space-y-1">
              <DialogTitle className="text-lg leading-snug font-semibold text-white">
                {product.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-400">
                {product.specSummary}
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Stars value={detail.rating} />
              <span className="font-semibold text-white">
                {detail.rating.toFixed(1)}
              </span>
              <span className="text-zinc-500">
                ({formatCount(detail.reviewCount)} reviews)
              </span>
            </div>
          </div>

          <Tabs defaultValue="overview" className="gap-3 px-4 pt-4 pb-5">
            <TabsList className="group-data-horizontal/tabs:h-9 w-full bg-zinc-900">
              <TabsTrigger value="overview" className={TAB_TRIGGER_CLASS}>
                Overview
              </TabsTrigger>
              <TabsTrigger value="specs" className={TAB_TRIGGER_CLASS}>
                Specs
              </TabsTrigger>
              <TabsTrigger value="reviews" className={TAB_TRIGGER_CLASS}>
                Reviews
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-5 outline-none">
              <p className="text-sm leading-relaxed text-zinc-300">
                {detail.description}
              </p>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                  Highlights
                </h3>
                <ul className="space-y-1.5">
                  {detail.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-zinc-200"
                    >
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {trust.map(({ icon: TrustIcon, label, value }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5"
                  >
                    <TrustIcon className="size-4 text-emerald-400" />
                    <p className="mt-1.5 text-[10px] tracking-wide text-zinc-500 uppercase">
                      {label}
                    </p>
                    <p className="text-xs leading-snug font-medium text-zinc-200">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {detail.colors.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                    Colours
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.colors.map((color) => (
                      <Badge
                        key={color}
                        variant="outline"
                        className="h-6 border-zinc-700 px-2.5 text-xs text-zinc-200"
                      >
                        {color}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                  What&apos;s in the box
                </h3>
                <ul className="grid grid-cols-1 gap-1 text-sm text-zinc-300 sm:grid-cols-2">
                  {detail.inBox.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="size-1.5 shrink-0 rounded-full bg-emerald-400/70" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="specs" className="outline-none">
              <ProductSpecs groups={detail.specs} />
            </TabsContent>

            <TabsContent value="reviews" className="outline-none">
              <ProductReviews detail={detail} />
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-zinc-800 bg-zinc-900/95 px-4 py-3">
          <div className="min-w-0">
            <p className="text-lg leading-none font-bold text-white tabular-nums">
              <span className="mr-1 text-xs font-medium text-zinc-400">
                {product.currency}
              </span>
              {product.price.toLocaleString()}
            </p>
            {product.originalPrice && (
              <p className="mt-1 text-[11px] text-zinc-500 tabular-nums line-through">
                {product.originalPrice.toLocaleString()}
              </p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {onCompare && (
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onCompare();
                }}
                className="h-9 bg-emerald-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Compare prices
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
