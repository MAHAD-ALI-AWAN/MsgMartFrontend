"use client";

// A buyer's own conversation with a seller's shop: questions the AI cannot answer.
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { storeApi } from "@/lib/store";
import type { OfferedProduct } from "@/lib/seller";
import { cn } from "@/lib/utils";

interface ShopMessage {
  id: number;
  from: "buyer" | "seller";
  text: string;
  at: string;
  product?: OfferedProduct | null;
}

const when = (at: string) => new Date(at).toLocaleString([], { dateStyle: "short", timeStyle: "short" });

export function AskSeller({ shopId, shopName, open, onOpenChange, onRead, onBuy }: { shopId: number; shopName: string; open: boolean; onOpenChange: (open: boolean) => void; onRead?: () => void; onBuy?: (productId: number) => void }) {
  const [messages, setMessages] = useState<ShopMessage[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(
    () =>
      storeApi<{ messages: ShopMessage[] }>(`shops/${shopId}/messages`).then(
        ({ messages: rows }) => {
          setMessages(rows);
          onRead?.();
        },
        (problem: Error) => setError(problem.message),
      ),
    [shopId, onRead],
  );
  useEffect(() => {
    if (!open) return;
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(timer);
  }, [open, load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      setMessages((await storeApi<{ messages: ShopMessage[] }>(`shops/${shopId}/messages`, { text: text.trim() })).messages);
      setText("");
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-shade-800 bg-shade-900 text-shade-100 sm:max-w-md" data-private>
        <DialogHeader>
          <DialogTitle className="text-white">Ask {shopName}</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">The seller answers here and you get a notification. They see your name from your orders with them, not your phone number.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[50vh] min-h-32 space-y-2 overflow-y-auto">
          {!messages ? (
            <Loader2 className="size-5 animate-spin text-shade-400" />
          ) : !messages.length ? (
            <p className="text-sm text-shade-400">Ask about sizes, colours, delivery time, anything.</p>
          ) : (
            messages.map((message) => (
              <div key={message.id} className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", message.from === "buyer" ? "ml-auto bg-brand-600 text-white" : "bg-shade-800 text-shade-100")}>
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
                {message.product && (
                  <div className="mt-2 rounded-xl bg-shade-950/70 p-2 text-shade-100">
                    <p className="flex items-center gap-2 text-sm font-semibold"><span className="text-xl">{message.product.emoji}</span><span className="min-w-0 flex-1 truncate">{message.product.name}</span></p>
                    <p className="mt-1 text-sm">PKR {message.product.price.toLocaleString()}{message.product.oldPrice ? <span className="ml-2 text-xs text-shade-500 line-through">{message.product.oldPrice.toLocaleString()}</span> : null}</p>
                    {message.product.available && onBuy
                      ? <Button type="button" className="mt-2 h-9 w-full rounded-full bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => onBuy(message.product!.id)}>Buy now</Button>
                      : <p className="mt-1 text-xs text-amber-300">Not available right now</p>}
                  </div>
                )}
                <p className="mt-0.5 text-right text-[10px] opacity-70">{message.from === "seller" ? `${shopName} · ` : ""}{when(message.at)}</p>
              </div>
            ))
          )}
          <div ref={end} />
        </div>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <form onSubmit={send} className="flex gap-2">
          <input className="h-10 min-w-0 flex-1 rounded-full border border-shade-700 bg-shade-950 px-4 text-sm text-white" value={text} onChange={(event) => setText(event.target.value.slice(0, 1000))} placeholder="Your question" aria-label="Your question" />
          <Button type="submit" className="size-10 rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={busy || !text.trim()} aria-label="Send">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
