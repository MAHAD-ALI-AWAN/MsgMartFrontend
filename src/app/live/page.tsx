"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Radio } from "lucide-react";
import { Card, EmptyState, PageShell } from "@/components/PageShell";
import { LiveViewer } from "@/components/live/LiveViewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LiveList, LiveProduct } from "@/lib/live";
import { money, storeApi } from "@/lib/store";

export default function LivePage() {
  const [list, setList] = useState<LiveList | null>(null);
  const [products, setProducts] = useState<LiveProduct[]>([]);
  const [title, setTitle] = useState("");
  const [productId, setProductId] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(0);

  const load = useCallback(
    () =>
      storeApi<LiveList>("live").then(
        (data) => {
          setList(data);
          setError("");
        },
        (problem: Error) => setError(problem.message),
      ),
    [],
  );

  // Who is live changes while the page is open.
  useEffect(() => {
    if (open) return;
    void load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load, open]);

  useEffect(() => {
    void storeApi<LiveProduct[]>("live/products").then(setProducts, () => undefined);
  }, []);

  async function goLive(event: React.FormEvent) {
    event.preventDefault();
    setStarting(true);
    setError("");
    try {
      const { id } = await storeApi<{ id: number }>("live", { title, ...(productId ? { productId: Number(productId) } : {}) });
      setTitle("");
      setOpen(id);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setStarting(false);
    }
  }

  return (
    <PageShell title="Live" subtitle="Watch and sell live" icon={Radio}>
      {list && !list.ready && (
        <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200" role="status">
          Live video is not switched on yet. It will work once MsgMart finishes setting it up.
        </p>
      )}
      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}

      {list?.ready && (
        <Card title="Go live" description="Show your products and answer comments as they arrive." icon={Radio}>
          <form onSubmit={goLive} className="space-y-3">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required placeholder="What are you showing today?" aria-label="Title" />
            {products.length > 0 && (
              <select value={productId} onChange={(event) => setProductId(event.target.value)} aria-label="Product to pin" className="h-10 w-full rounded-lg border border-shade-700 bg-shade-900 px-3 text-sm text-shade-100">
                <option value="">No pinned product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name} - {money(product.price)}</option>
                ))}
              </select>
            )}
            <Button type="submit" disabled={starting || !title.trim()} className="w-full rounded-full bg-rose-600 text-white hover:bg-rose-500">
              {starting ? "Starting..." : "Go live"}
            </Button>
          </form>
        </Card>
      )}

      {list && list.streams.length === 0 && <EmptyState icon={Radio} title="Nobody is live right now" text="When a shop or someone you follow goes live, it shows here." />}
      <ul className="space-y-3">
        {list?.streams.map((stream) => (
          <li key={stream.id}>
            <button type="button" onClick={() => setOpen(stream.id)} className="flex w-full items-center gap-3 rounded-2xl border border-shade-800 bg-shade-900/70 p-4 text-left hover:border-rose-500/50">
              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">LIVE</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">{stream.title}</span>
                <span className="block truncate text-xs text-shade-400">{stream.mine ? "You" : stream.host}</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-shade-400"><Eye className="size-4" /> {stream.viewers}</span>
            </button>
          </li>
        ))}
      </ul>

      {open > 0 && <LiveViewer key={open} first={open} onClose={() => setOpen(0)} />}
    </PageShell>
  );
}
