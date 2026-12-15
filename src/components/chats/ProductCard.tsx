"use client";

import Link from "next/link";
import { createElement, useState } from "react";
import { Bookmark, Check, ExternalLink, Heart, Share2, ShieldCheck, Star, Store, Vote } from "lucide-react";
import { openShopChat } from "@/components/store/SearchAll";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatProductCard } from "@/data/chats";
import { formatCount } from "@/data/product-details";
import { useProductDetail } from "@/lib/ai-catalog";
import { cn } from "@/lib/utils";
import { useChatActions } from "./ChatActionsContext";
import { useSavedProducts } from "@/hooks/use-user-data";
import { whatsAppLink } from "@/lib/share";
import { PriceAlertControl } from "./PriceAlertControl";
import { getCategoryIcon } from "./product-icons";
import { ProductDetailDialog } from "./ProductDetailDialog";
import { LiveProductDetailDialog } from "./LiveProductDetailDialog";

interface ProductCardProps {
  messageId: string;
  product: ChatProductCard;
  onCompare?: () => void;
  /** In a group's vote: this device owner's choice and the votes so far. */
  vote?: { mine: boolean; count: number; closed: boolean; onVote: () => void };
}

export function ProductCard({ messageId, product, onCompare, vote }: ProductCardProps) {
  void messageId;
  const [open, setOpen] = useState(false);
  const { wishlist, toggleWishlist, sendText } = useChatActions();
  const saved = Boolean(
    product.productId && wishlist.includes(product.productId)
  );
  const detail = useProductDetail(product.productId);
  const discount = product.originalPrice
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0;
  const confidence = typeof product.confidenceScore === "number"
    ? product.confidenceScore
    : null;
  const freshnessSeconds = typeof product.freshness?.ageSeconds === "number"
    ? product.freshness.ageSeconds
    : null;

  const confidenceBadge = (() => {
    if (confidence === null) return null;
    if (confidence >= 75) {
      return {
        label: `High confidence ${confidence}`,
        className: "bg-brand-500/15 px-1.5 text-[10px] font-semibold text-brand-300",
      };
    }
    if (confidence >= 55) {
      return {
        label: `Medium confidence ${confidence}`,
        className: "bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-300",
      };
    }
    return {
      label: `Low confidence ${confidence}`,
      className: "bg-rose-500/15 px-1.5 text-[10px] font-semibold text-rose-300",
    };
  })();

  const freshnessLabel = (() => {
    if (freshnessSeconds === null) return null;
    if (freshnessSeconds < 45) return "Updated just now";
    if (freshnessSeconds < 3600) return `Updated ${Math.max(1, Math.floor(freshnessSeconds / 60))}m ago`;
    return `Updated ${Math.max(1, Math.floor(freshnessSeconds / 3600))}h ago`;
  })();

  const { saved: keptProducts, toggleSaved } = useSavedProducts();
  const isKept = keptProducts.some((item) => item.sourceUrl === product.sourceUrl);

  const actions = [
    {
      label: detail ? "Details" : "View specs",
      onClick: () => setOpen(true),
      className: "text-shade-200 hover:bg-shade-800 hover:text-white",
    },
    onCompare && {
      label: "Compare",
      onClick: onCompare,
      className:
        "font-semibold text-brand-400 hover:bg-brand-500/10 hover:text-brand-300",
    },
    product.productId && {
      label: "History",
      onClick: () => sendText(`${product.name} price history`),
      className: "text-shade-200 hover:bg-shade-800 hover:text-white",
    },
    product.onMsgMart && {
      label: "Open shop",
      onClick: () => openShopChat(product.shopId ?? 0),
      icon: Store,
      className: "font-semibold text-emerald-300 hover:bg-emerald-500/10 hover:text-emerald-200",
    },
    product.sourceUrl && {
      label: "Source",
      onClick: () => {
        window.open(product.sourceUrl, "_blank", "noopener,noreferrer");
      },
      className: "text-brand-300 hover:bg-brand-500/10 hover:text-brand-200",
    },
    vote && {
      label: `${vote.mine ? "Voted" : "Vote"} · ${vote.count}`,
      onClick: vote.onVote,
      disabled: vote.closed,
      icon: vote.mine ? Check : Vote,
      pressed: vote.mine,
      className: vote.mine
        ? "bg-brand-600 font-semibold text-white hover:bg-brand-500 hover:text-white"
        : "font-semibold text-brand-300 hover:bg-brand-500/10 hover:text-brand-200",
    },
  ].filter(Boolean) as {
    label: string;
    disabled?: boolean;
    icon?: typeof Vote;
    pressed?: boolean;
    onClick: () => void | Promise<void>;
    className: string;
  }[];

  return (
    <>
      <Card
        size="sm"
        className="w-full min-w-0 gap-0 border border-shade-800 bg-shade-900/90 py-0 text-shade-100 shadow-lg shadow-black/20 ring-0"
      >
        <CardContent className="relative flex items-center gap-3 px-3 py-3">
          {product.productId && (
            <button
              type="button"
              aria-pressed={saved}
              aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
              onClick={() => toggleWishlist(product.productId!)}
              className="absolute top-2 right-2 rounded-full p-1.5 text-shade-500 transition-colors hover:bg-shade-800 hover:text-rose-400"
            >
              <Heart
                className={cn("size-4", saved && "fill-rose-500 text-rose-500")}
              />
            </button>
          )}
          {!product.productId && product.sourceUrl && (
            <button
              type="button"
              aria-pressed={isKept}
              aria-label={isKept ? "Remove from saved" : "Save product"}
              onClick={() => toggleSaved(product)}
              className="absolute top-2 right-2 rounded-full p-1.5 text-shade-500 transition-colors hover:bg-shade-800 hover:text-brand-300"
            >
              <Bookmark className={cn("size-4", isKept && "fill-brand-400 text-brand-400")} />
            </button>
          )}
          <button
            type="button"
            disabled={!detail}
            onClick={() => setOpen(true)}
            aria-label={`View ${product.name} details`}
            className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/20 to-brand-500/5 text-brand-400 ring-1 ring-brand-500/20 transition-colors enabled:hover:ring-brand-400/60"
          >
          {createElement(getCategoryIcon(product.category ?? detail?.category), {
            className: "size-8",
            strokeWidth: 1.5,
          })}
          </button>

          <div className="min-w-0 flex-1 space-y-1 pr-5">
            <div className="flex items-center gap-1.5">
              <Badge
                variant="outline"
                className="h-4 shrink-0 border-shade-700 px-1.5 text-[10px] font-normal text-shade-400"
              >
                {product.stockLabel}
              </Badge>
              {product.onMsgMart && (
                <Badge className="h-4 shrink-0 bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-300">
                  {product.msgmartCheaper ? "Best price · MsgMart" : "On MsgMart"}
                </Badge>
              )}
              {discount > 0 && (
                <Badge className="h-4 shrink-0 bg-brand-500/15 px-1.5 text-[10px] font-semibold text-brand-300">
                  {discount}% OFF
                </Badge>
              )}
              {confidenceBadge && (
                <Badge title={product.confidenceReasons?.join(" | ") ?? "Confidence from source, price, and extraction quality"} className={cn("h-4 shrink-0", confidenceBadge.className)}>
                  {confidenceBadge.label}
                </Badge>
              )}
            </div>
            <p className="truncate text-sm font-semibold text-white">
              {product.name}
            </p>
            {detail ? (
              <p className="flex items-center gap-1 text-xs text-shade-400">
                <Star className="size-3 fill-amber-400 text-amber-400" />
                <span className="font-medium text-shade-200">
                  {detail.rating.toFixed(1)}
                </span>
                <span>({formatCount(detail.reviewCount)})</span>
                <span className="text-shade-600">·</span>
                <span className="truncate">{product.specSummary}</span>
              </p>
            ) : (
              <p className="truncate text-xs text-shade-400">
                {product.specSummary}
              </p>
            )}
            {!detail && product.rating !== undefined && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex items-center gap-1 text-[11px] text-shade-400 hover:text-shade-200"
              >
                <Star className="size-3 fill-amber-400 text-amber-400" />
                <span className="font-medium text-shade-200">{product.rating.toFixed(1)}</span>
                {product.reviewCount !== undefined && <span>({formatCount(product.reviewCount)})</span>}
              </button>
            )}
            {product.qualityReason && (
              <p className="truncate text-[11px] text-amber-300" title={product.qualityReason}>
                ★ {product.qualityReason}
              </p>
            )}
            <div className="flex items-baseline gap-2 pt-0.5">
              <span className="text-base leading-none font-bold text-white tabular-nums">
                <span className="mr-1 text-[11px] font-medium text-shade-400">
                  {product.currency}
                </span>
                {product.price.toLocaleString()}
              </span>
              {product.originalPrice && (
                <span className="text-[11px] text-shade-500 tabular-nums line-through">
                  {product.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-shade-500">
              {product.onMsgMart ? "Sold on MsgMart" : "Source"} · {product.seller}
            </p>
            {freshnessLabel && (
              <p className="truncate text-[11px] text-shade-500">{freshnessLabel}</p>
            )}
            {product.price > 0 && product.currency === "PKR" && (
              <p className="flex gap-3 text-[11px] text-brand-300">
                <Link href={`/installments?${new URLSearchParams({ price: String(Math.round(product.price)), name: product.name })}`} className="hover:text-brand-200">Installments</Link>
                <Link href={`/goals?${new URLSearchParams({ price: String(Math.round(product.price)), name: product.name, url: product.sourceUrl ?? "" })}`} className="hover:text-brand-200">Save up</Link>
              </p>
            )}
            {product.seller === "OLX" && (
              <Link href={`/shield?ad=${encodeURIComponent(`${product.name} - ${product.currency} ${product.price} - ${product.specSummary}`)}`} className="mr-3 inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200">
                <ShieldCheck className="size-3" />
                Scam check
              </Link>
            )}
            {product.sourceUrl && (
              <a
                href={whatsAppLink(product)}
                target="_blank"
                rel="noreferrer"
                className="mr-3 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:text-brand-200"
              >
                <Share2 className="size-3" />
                WhatsApp
              </a>
            )}
            {product.sourceUrl && (
              <a
                href={product.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-brand-300 hover:text-brand-200"
                onClick={(event) => event.stopPropagation()}
              >
                <ExternalLink className="size-3" />
                Open store page
              </a>
            )}
          </div>
        </CardContent>

        {/* OLX pages cannot be read, so their price cannot be watched. */}
        {product.sourceUrl && product.seller !== "OLX" && <PriceAlertControl product={product} />}

        <div
          className={cn(
            "grid gap-px border-t border-shade-800 bg-shade-800",
            actions.length === 4
              ? "grid-cols-4"
              : actions.length === 3
              ? "grid-cols-3"
              : actions.length === 2
                ? "grid-cols-2"
                : "grid-cols-1"
          )}
        >
          {actions.map((action, index) => (
            <Button
              key={action.label}
              type="button"
              variant="ghost"
              onClick={action.onClick}
              disabled={action.disabled}
              aria-pressed={action.pressed}
              className={cn(
                "h-10 gap-1 rounded-none bg-shade-900 text-xs font-medium",
                index === 0 && "rounded-bl-xl",
                index === actions.length - 1 && "rounded-br-xl",
                action.className
              )}
            >
              {action.icon && createElement(action.icon, { className: "size-3.5" })}
              {action.label}
            </Button>
          ))}
        </div>
      </Card>

      {detail ? (
        <ProductDetailDialog
          open={open}
          onOpenChange={setOpen}
          product={product}
          detail={detail}
          onCompare={onCompare}
        />
      ) : (
        <LiveProductDetailDialog
          open={open}
          onOpenChange={setOpen}
          product={product}
          onCompare={onCompare}
        />
      )}
    </>
  );
}
