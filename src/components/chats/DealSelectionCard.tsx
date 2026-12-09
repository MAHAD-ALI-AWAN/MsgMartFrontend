import { BadgeCheck, CheckCircle2, Clock, ExternalLink, Lock, ShieldCheck, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ChatDealSelection } from "@/data/chats";
import { formatDelivery, totalCost } from "@/lib/price-compare";

interface DealSelectionCardProps {
  selection: ChatDealSelection;
  onChangeSeller: () => void;
  onCheckout: () => void;
}

export function DealSelectionCard({
  selection,
  onChangeSeller,
  onCheckout,
}: DealSelectionCardProps) {
  const { listing, currency, productName, lowestTotal, orderId } = selection;
  const total = totalCost(listing);
  const extra = total - lowestTotal;
  // A deal found on the web is another shop's, so it is bought there.
  const outside = selection.productId.startsWith("live-");

  return (
    <Card
      size="sm"
      className="w-full max-w-md min-w-0 gap-0 border border-brand-500/30 bg-shade-900/95 py-0 text-shade-100 shadow-md ring-0"
    >
      <CardContent className="space-y-3 px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          {orderId ? (
            <Badge className="h-5 gap-1 bg-sky-500/15 px-2 text-[10px] font-semibold text-sky-300">
              <CheckCircle2 className="size-3" />
              Ordered · {orderId}
            </Badge>
          ) : (
            <Badge className="h-5 gap-1 bg-brand-500/15 px-2 text-[10px] font-semibold text-brand-300">
              <Lock className="size-3" />
              Locked
            </Badge>
          )}
          {extra > 0 ? (
            <span className="text-[11px] text-amber-300">
              {currency} {extra.toLocaleString()} above lowest
            </span>
          ) : (
            <span className="text-[11px] text-brand-300">Lowest price</span>
          )}
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="truncate text-sm font-semibold text-white">
              {productName}
            </p>
            <p className="flex items-center gap-1 text-xs text-shade-300">
              {listing.seller}
              {listing.verified && (
                <BadgeCheck className="size-3.5 text-brand-400" />
              )}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-shade-400">
              <span className="inline-flex items-center gap-1">
                <Star className="size-3 fill-amber-400 text-amber-400" />
                {listing.rating.toFixed(1)}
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
            <p className="text-base font-bold text-white tabular-nums">
              {currency} {total.toLocaleString()}
            </p>
            <p className="text-[10px] text-shade-500">delivery included</p>
          </div>
        </div>
      </CardContent>

      {!orderId && (
        <div className="grid grid-cols-[1fr_1.4fr] gap-px border-t border-shade-800 bg-shade-800">
          <Button
            type="button"
            variant="ghost"
            onClick={onChangeSeller}
            className="h-10 rounded-none rounded-bl-xl bg-shade-900 text-xs font-medium text-shade-200 hover:bg-shade-800 hover:text-white"
          >
            Change seller
          </Button>
          {outside ? (
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${productName} ${listing.seller}`)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-10 items-center justify-center gap-1.5 rounded-br-xl bg-shade-900 text-xs font-semibold text-brand-400 hover:bg-brand-500/10 hover:text-brand-300"
            >
              Find it at the seller <ExternalLink className="size-3.5" />
            </a>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={onCheckout}
              className="h-10 rounded-none rounded-br-xl bg-shade-900 text-xs font-semibold text-brand-400 hover:bg-brand-500/10 hover:text-brand-300"
            >
              Proceed to checkout
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
