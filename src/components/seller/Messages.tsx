"use client";

// Buyers' questions to the shop, and the seller's answers.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, MessageCircle, Package, Send, Sparkles, X } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { field } from "@/components/ToolFields";
import { sellerApi, type SellerProduct, type SellerThread, type ShopMessage } from "@/lib/seller";
import { cn } from "@/lib/utils";
import { Message } from "./ui";

const when = (at: string | null) => (at ? new Date(at).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : "");

/** onRead: a conversation was opened, so the unread count changed. */
export function Messages({ onRead }: { onRead?: () => void }) {
  const [threads, setThreads] = useState<SellerThread[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => sellerApi<{ threads: SellerThread[] }>("messages").then(({ threads: rows }) => setThreads(rows), (problem: Error) => setError(problem.message)), []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (open) return <Conversation id={open} onLoaded={onRead} onBack={() => { setOpen(null); void load(); }} />;
  return (
    <Card icon={MessageCircle} title="Messages" description="Buyers ask from your shop's chat. Answer here: they get a notification. Their phone number stays private.">
      <Message error={error} />
      {!threads ? <Loader2 className="size-5 animate-spin text-shade-400" /> : !threads.length ? <p className="text-sm text-shade-400">No messages yet. Buyers can tap &quot;Ask the seller&quot; in your shop&apos;s chat.</p> : (
        <ul className="divide-y divide-shade-800">
          {threads.map((thread) => (
            <li key={thread.id}>
              <button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => setOpen(thread.id)}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shade-800 text-sm font-semibold text-white">{thread.buyerName.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2 text-sm text-white"><span className="truncate">{thread.buyerName}</span><span className="shrink-0 text-xs text-shade-500">{when(thread.lastAt)}</span></span>
                  <span className={cn("block truncate text-xs", thread.unread ? "font-semibold text-white" : "text-shade-400")}>{thread.last}</span>
                </span>
                {thread.unread > 0 && <span className="rounded-full bg-brand-600 px-2 text-xs text-white">{thread.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Conversation({ id, onBack, onLoaded }: { id: number; onBack: () => void; onLoaded?: () => void }) {
  const [data, setData] = useState<{ buyerName: string; messages: ShopMessage[] } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The product the seller is offering with this reply, and the shop's products to pick from. */
  const [offer, setOffer] = useState<{ id: number; name: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const [mine, setMine] = useState<SellerProduct[] | null>(null);
  const [thinking, setThinking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(
    () =>
      sellerApi<{ buyerName: string; messages: ShopMessage[] }>(`messages/${id}`).then(
        (got) => {
          setData(got);
          onLoaded?.();
        },
        (problem: Error) => setError(problem.message),
      ),
    [id, onLoaded],
  );
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [data?.messages.length]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() && !offer) return;
    setBusy(true);
    setError("");
    try {
      setData(await sellerApi(`messages/${id}`, { text: text.trim(), ...(offer ? { productId: offer.id } : {}) }));
      setText("");
      setOffer(null);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** The AI drafts an answer in the buyer's language; it goes into the box for the seller to read and change. */
  async function suggest() {
    setThinking(true);
    setError("");
    try {
      const draft = await sellerApi<{ reply: string; productId: number }>(`messages/${id}/suggest`, {});
      setText(draft.reply);
      if (draft.productId) {
        const list = mine ?? (await sellerApi<{ products: SellerProduct[] }>("products")).products;
        setMine(list);
        const found = list.find((product) => product.id === draft.productId);
        setOffer(found ? { id: found.id, name: found.name } : null);
      }
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setThinking(false);
    }
  }

  async function choose() {
    setPicking((now) => !now);
    if (!mine) setMine((await sellerApi<{ products: SellerProduct[] }>("products").catch(() => ({ products: [] as SellerProduct[] }))).products);
  }

  const last = data?.messages.at(-1);
  return (
    <Card title={data?.buyerName ?? "Conversation"}>
      <button type="button" className="mb-3 inline-flex items-center gap-1 text-xs text-brand-300 underline" onClick={onBack}><ArrowLeft className="size-3" />All messages</button>
      <div className="max-h-[55vh] space-y-2 overflow-y-auto">
        {data?.messages.map((message) => (
          <div key={message.id} className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", message.from === "seller" ? "ml-auto bg-brand-600 text-white" : "bg-shade-800 text-shade-100")}>
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
            {message.product && <p className="mt-1 rounded-lg bg-black/20 px-2 py-1 text-xs">{message.product.emoji} {message.product.name} · PKR {message.product.price.toLocaleString()} · Buy button sent</p>}
            <p className="mt-0.5 text-right text-[10px] opacity-70">{when(message.at)}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <Message error={error} />
      {offer && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <Package className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">Buy button for {offer.name} goes with your reply</span>
          <button type="button" aria-label="Remove the product" onClick={() => setOffer(null)}><X className="size-4" /></button>
        </p>
      )}
      {picking && (
        <ul className="mt-3 max-h-40 divide-y divide-shade-800 overflow-y-auto rounded-xl border border-shade-800">
          {!mine ? <li className="p-3"><Loader2 className="size-4 animate-spin text-shade-400" /></li> : mine.filter((product) => product.active && product.stock > 0).map((product) => (
            <li key={product.id}><button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-white" onClick={() => { setOffer({ id: product.id, name: product.name }); setPicking(false); }}><span>{product.emoji}</span><span className="min-w-0 flex-1 truncate">{product.name}</span><span className="text-xs text-shade-400">PKR {product.price.toLocaleString()}</span></button></li>
          ))}
          {mine && !mine.some((product) => product.active && product.stock > 0) && <li className="p-3 text-xs text-shade-400">No product in stock to offer.</li>}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <Button type="button" variant="outline" className="h-9 flex-1 rounded-full text-xs" onClick={() => void choose()}><Package className="mr-1 size-3.5" />Offer a product</Button>
        <Button type="button" variant="outline" className="h-9 flex-1 rounded-full text-xs" disabled={thinking || last?.from !== "buyer"} onClick={() => void suggest()}>{thinking ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Sparkles className="mr-1 size-3.5" />}Suggest a reply</Button>
      </div>
      <form onSubmit={send} className="mt-3 flex gap-2">
        <input className={`${field} mt-0 flex-1`} value={text} onChange={(event) => setText(event.target.value.slice(0, 1000))} placeholder="Your answer" aria-label="Your answer" />
        <Button type="submit" className="h-11 rounded-full bg-brand-600 text-white hover:bg-brand-500" disabled={busy || (!text.trim() && !offer)} aria-label="Send">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </Button>
      </form>
    </Card>
  );
}
