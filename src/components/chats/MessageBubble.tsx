import { Check, CheckCheck, RotateCcw, Sparkles, Star, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessageItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { totalCost } from "@/lib/price-compare";
import { useChatActions } from "./ChatActionsContext";
import { DealSelectionCard } from "./DealSelectionCard";
import { HistoryCard } from "./HistoryCard";
import { OrderCard } from "./OrderCard";
import { PriceComparisonCard } from "./PriceComparisonCard";
import { ProductCard } from "./ProductCard";
import { VersusCard } from "./VersusCard";
import { LocalComparisonCard } from "./LocalComparisonCard";
import { MediaMessage } from "./MediaMessage";
import { MessageActions } from "./MessageActions";
import { SpecIntakeCard } from "./SpecIntakeCard";

interface MessageBubbleProps {
  message: ChatMessageItem;
  isAiThread: boolean;
  isSyncingProducts?: boolean;
  onSendText: (text: string) => void;
  /** Who wrote it, shown in groups. */
  senderName?: string;
}

export function MessageBubble({
  message,
  isAiThread,
  isSyncingProducts,
  onSendText,
  senderName,
}: MessageBubbleProps) {
  const isBuyer = message.sender === "buyer";
  const products = isAiThread ? (message.products ?? []) : [];
  const { startCheckout, lockSeller, showLocalComparison, advanceOrder, retry, orders } = useChatActions();

  return (
    <div className="min-w-0 space-y-2">
      <div
        className={cn(
          "min-w-0",
          message.text || message.error || message.media || message.deleted ? "flex" : "hidden",
          isBuyer ? "justify-end" : "justify-start",
          "gap-1"
        )}
      >
        {!isAiThread && isBuyer && <MessageActions message={message} />}
        <div
          className={cn(
            "relative max-w-[86%] rounded-2xl px-3.5 py-2 text-[15px] break-words shadow-sm sm:max-w-[72%] sm:text-sm",
            isBuyer
              ? "rounded-br-md bg-gradient-to-br from-emerald-600 to-emerald-700 text-white"
              : "rounded-bl-md border border-zinc-800 bg-zinc-900 text-zinc-100"
          )}
        >
          {senderName && <p className="mb-0.5 text-xs font-semibold text-emerald-300">{senderName}</p>}
          {message.forwarded && <p className="mb-0.5 text-[11px] italic opacity-60">↪ Forwarded</p>}
          {message.replyTo && (
            <p className="mb-1 line-clamp-2 rounded-md border-l-2 border-emerald-300 bg-black/20 px-2 py-1 text-xs opacity-80">{message.replyTo}</p>
          )}
          {message.media && <MediaMessage media={message.media} />}
          {message.deleted ? (
            <p className="text-sm italic opacity-60">This message was deleted</p>
          ) : (
            message.text && <p className="leading-relaxed whitespace-pre-line">{message.text}</p>
          )}
          {message.error && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => retry(message.id, message.error!.retryText)}
              className="mt-2 gap-1 border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
            >
              <RotateCcw className="size-3" />
              Retry
            </Button>
          )}
          {Object.values(message.reactions ?? {}).some(Boolean) && (
            <p className="mt-1 w-fit rounded-full bg-zinc-950/60 px-2 py-0.5 text-sm">
              {Object.values(message.reactions ?? {}).filter(Boolean).join("")}
            </p>
          )}
          <div
            className={cn(
              "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
              isBuyer ? "text-emerald-100/80" : "text-zinc-500"
            )}
          >
            {message.starred && <Star className="size-3 fill-current" aria-label="Starred" />}
            {message.expiresAt && <Timer className="size-3" aria-label="Disappearing" />}
            {message.edited && <span>edited</span>}
            <span>{message.timestamp}</span>
            {isBuyer && !message.error && !message.deleted && (isAiThread || message.status) &&
              // One tick: sent. Two: delivered. Two blue: read.
              (message.status === "read" ? (
                <CheckCheck className="size-3.5 text-sky-300" aria-label="Read" />
              ) : message.status === "delivered" ? (
                <CheckCheck className="size-3.5 text-emerald-100/70" aria-label="Delivered" />
              ) : (
                <Check className="size-3.5 text-emerald-100/70" aria-label="Sent" />
              ))}
          </div>
        </div>
        {!isAiThread && !isBuyer && <MessageActions message={message} />}
      </div>

      {products.length > 0 && isSyncingProducts && (
        <div className="w-full max-w-md min-w-0 space-y-2">
          <p className="flex items-center gap-1.5 px-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
            <Sparkles className="size-3 animate-pulse text-emerald-400" />
            Syncing full product details...
          </p>
          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="h-3.5 w-2/5 rounded bg-zinc-800" />
            <div className="h-12 w-full rounded bg-zinc-800" />
            <div className="h-12 w-full rounded bg-zinc-800" />
          </div>
        </div>
      )}

      {products.length > 0 && !isSyncingProducts && (
        <div className="w-full max-w-md min-w-0 space-y-2">
          <p className="flex items-center gap-1.5 px-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
            <Sparkles className="size-3 text-emerald-400" />
            {products.length} {products.length === 1 ? "result" : "results"} ·{" "}
            {products.some((product) => product.qualityReason) ? "best first" : "lowest to highest"}
          </p>
          {products.map((product) => (
            <ProductCard
              key={product.id}
              messageId={message.id}
              product={product}
              onCompare={() => showLocalComparison(message.id, product)}
            />
          ))}
        </div>
      )}

      {isAiThread && !isBuyer && message.specForm && (
        <SpecIntakeCard form={message.specForm} />
      )}

      {isAiThread && message.comparison && (
        <PriceComparisonCard
          comparison={message.comparison}
          onSelect={(listing) => {
            const lowestTotal = Math.min(...message.comparison!.listings.map((item) => totalCost(item)));
            lockSeller(
              message.id,
              message.comparison!.productName,
              message.comparison!.currency,
              listing,
              lowestTotal
            );
          }}
        />
      )}

      {isAiThread && message.selection && (
        <DealSelectionCard
          selection={message.selection}
          onChangeSeller={() =>
            onSendText(`Compare prices for ${message.selection?.productName}`)
          }
          onCheckout={() => startCheckout(message.id, message.selection!)}
        />
      )}

      {isAiThread && message.history && (
        <HistoryCard history={message.history} />
      )}

      {isAiThread && message.versus && <VersusCard versus={message.versus} />}

      {isAiThread && message.order && (
        <OrderCard
          order={orders.find((o) => o.id === message.order!.id) ?? message.order}
          onAdvance={advanceOrder}
        />
      )}

      {isAiThread && message.localComparison && (
        <LocalComparisonCard
          // Restart the selection when another card's "Compare" is tapped.
          key={message.localComparison.productId}
          focusId={message.localComparison.productId}
          products={products.filter((item) => item.price > 0)}
        />
      )}
    </div>
  );
}
