import { isBigEmoji, isStickerName } from "@/lib/stickers";
import { useEffect } from "react";
import { Check, CheckCheck, RotateCcw, Sparkles, Star, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessageItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { totalCost } from "@/lib/price-compare";
import { useChatActions } from "./ChatActionsContext";
import { DealSelectionCard } from "./DealSelectionCard";
import { votesOf } from "@/lib/verdict";
import { HistoryCard } from "./HistoryCard";
import { OrderCard } from "./OrderCard";
import { PriceComparisonCard } from "./PriceComparisonCard";
import { ProductCard } from "./ProductCard";
import { VersusCard } from "./VersusCard";
import { parseVerdict, VerdictCard } from "./VerdictCard";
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
  /** How many people are in the group. */
  members?: number;
  /** The announced result of the vote on this answer. */
  decision?: ChatMessageItem;
}

export function MessageBubble({
  message,
  isAiThread,
  isSyncingProducts,
  onSendText,
  senderName,
  members = 0,
  decision,
}: MessageBubbleProps) {
  // The AI's answer is nobody's own message, even on the device that asked.
  const isBuyer = message.sender === "buyer" && !message.mart;
  const products = isAiThread || message.mart ? (message.products ?? []) : [];
  const { startCheckout, lockSeller, showLocalComparison, advanceOrder, retry, orders, vote, decide } = useChatActions();
  // A group answer still open to votes, before the result is announced.
  const voting = Boolean(message.mart && !message.mart.decides && !message.mart.drop);
  const votesFor = (index: number) => Object.values(message.votes ?? {}).filter((choice) => choice === index).length;
  const voted = voting ? votesOf(message).length : 0;
  // Everyone has voted: the device that asked announces the result.
  const complete = voting && !decision && members > 0 && voted >= members;
  useEffect(() => {
    if (complete && message.sender === "buyer") decide(message);
    // Runs once when the last vote arrives; `decide` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);
  const result = message.mart?.decides && !message.deleted ? parseVerdict(message.text) : null;
  // A sticker, or a few emoji on their own, are shown large with no bubble.
  const sticker = Boolean(message.media && isStickerName(message.media.name) && !message.text && !message.deleted);
  const bigEmoji = !message.deleted && !message.media && !message.replyTo && !message.mart && isBigEmoji(message.text ?? "");
  const loose = sticker || bigEmoji;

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
            result && "w-full sm:max-w-md",
            "relative max-w-[86%] rounded-2xl px-3.5 py-2 text-[15px] break-words shadow-sm sm:max-w-[72%] sm:text-sm",
            loose
              ? "bg-transparent px-1 shadow-none"
              : isBuyer
                ? "rounded-br-md bg-gradient-to-br from-brand-600 to-brand-700 text-white"
                : "rounded-bl-md border border-shade-800 bg-shade-900 text-shade-100"
          )}
        >
          {message.mart && (
            <p className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-brand-300">
              <Sparkles className="size-3" /> MsgMart
              <span className="font-normal text-shade-500">
                · {message.mart.drop ? "price drop" : message.mart.decides ? "vote result" : `read ${message.mart.read} ${message.mart.read === 1 ? "message" : "messages"}`}
              </span>
            </p>
          )}
          {senderName && !message.mart && <p className="mb-0.5 text-xs font-semibold text-brand-300">{senderName}</p>}
          {message.forwarded && <p className="mb-0.5 text-[11px] italic opacity-60">↪ Forwarded</p>}
          {message.replyTo && (
            <p className="mb-1 line-clamp-2 rounded-md border-l-2 border-brand-300 bg-black/20 px-2 py-1 text-xs opacity-80">{message.replyTo}</p>
          )}
          {message.media && <MediaMessage media={message.media} />}
          {message.transcript && <p className="mb-1 text-xs italic opacity-70">“{message.transcript}”</p>}
          {message.deleted ? (
            <p className="text-sm italic opacity-60">This message was deleted</p>
          ) : result ? (
            <VerdictCard verdict={result} winner={message.products?.[0]} />
          ) : (
            message.text && <p className={bigEmoji ? "text-5xl leading-tight" : "leading-relaxed whitespace-pre-line"}>{message.text}</p>
          )}
          {message.error?.note && <p role="alert" className="mt-1 text-[11px] text-rose-200">{message.error.note}</p>}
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
            <p className="mt-1 w-fit rounded-full bg-shade-950/60 px-2 py-0.5 text-sm">
              {Object.values(message.reactions ?? {}).filter(Boolean).join("")}
            </p>
          )}
          <div
            className={cn(
              "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
              isBuyer ? "text-brand-100/80" : "text-shade-500"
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
                <CheckCheck className="size-3.5 text-brand-100/70" aria-label="Delivered" />
              ) : (
                <Check className="size-3.5 text-brand-100/70" aria-label="Sent" />
              ))}
          </div>
        </div>
        {!isAiThread && !isBuyer && <MessageActions message={message} />}
      </div>

      {products.length > 0 && (
        <div className="w-full max-w-md min-w-0 space-y-2">
          <p className="flex items-center gap-1.5 px-1 text-[11px] font-medium tracking-wide text-shade-500 uppercase">
            <Sparkles className="size-3 text-brand-400" />
            {products.length} {products.length === 1 ? "result" : "results"} ·{" "}
            {products.some((product) => product.qualityReason) ? "best first" : "lowest to highest"}
            {isSyncingProducts && <span className="animate-pulse normal-case">· updating details...</span>}
            {voting && members > 0 && <span className="ml-auto normal-case">{decision ? "vote closed" : `${voted} of ${members} voted`}</span>}
          </p>
          {products.map((product, index) => (
            <ProductCard
              vote={voting ? { mine: message.votes?.me === index, count: votesFor(index), closed: Boolean(decision), onVote: () => vote(message, message.votes?.me === index ? -1 : index) } : undefined}
              key={product.id}
              messageId={message.id}
              product={product}
              onCompare={message.mart ? undefined : () => showLocalComparison(message.id, product)}
            />
          ))}
          {voting && !decision && !complete && message.sender === "buyer" && voted > 0 && (
            <button type="button" onClick={() => decide(message)} className="h-8 w-full rounded-full border border-brand-500/40 text-xs text-brand-200 hover:bg-brand-500/10">
              Finalize now
            </button>
          )}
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
