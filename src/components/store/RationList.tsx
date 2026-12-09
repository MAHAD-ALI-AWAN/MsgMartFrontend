"use client";

import { useState } from "react";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readList } from "@/lib/ration";
import { MAX_QTY, money, type StoreProduct } from "@/lib/store";

const step = "flex size-6 items-center justify-center rounded-full bg-shade-800 text-shade-200 hover:bg-shade-700 disabled:opacity-40";

/** What was understood from a spoken or typed list, to check before it goes in the cart. */
export function RationList({ text, products, onAdd }: {
  text: string;
  products: StoreProduct[];
  onAdd: (lines: Array<{ product: StoreProduct; qty: number }>) => void;
}) {
  const items = readList(text, products) ?? [];
  const [changed, setChanged] = useState<Record<number, number>>({});
  const [added, setAdded] = useState(false);
  const lines = items.flatMap((item, index) => {
    const qty = changed[index] ?? item.qty;
    return item.product && qty > 0 && item.product.stock > 0 ? [{ index, product: item.product, qty, phrase: item.phrase }] : [];
  });
  const missing = items.filter((item) => !item.product || !item.product.stock);
  const set = (index: number, qty: number) => setChanged((prev) => ({ ...prev, [index]: qty }));

  return (
    <section aria-label="Your list" className="w-full max-w-md space-y-2 rounded-2xl border border-shade-800 bg-shade-900 p-3">
      {lines.map(({ index, product, qty, phrase }) => (
        <div key={index} className="flex items-center gap-2 text-xs">
          <span aria-hidden className="text-base">{product.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-white">{product.name}</span>
            <span className="block truncate text-[10px] text-shade-500">“{phrase}” · {money(product.price)} each</span>
          </span>
          <button type="button" aria-label={`One less ${product.name}`} onClick={() => set(index, qty - 1)} className={step}><Minus className="size-3" /></button>
          <span className="w-4 text-center text-shade-200">{qty}</span>
          <button type="button" aria-label={`One more ${product.name}`} disabled={qty >= Math.min(MAX_QTY, product.stock)} onClick={() => set(index, qty + 1)} className={step}><Plus className="size-3" /></button>
        </div>
      ))}
      {missing.length > 0 && <p className="text-xs text-amber-300">Not found: {missing.map((item) => item.phrase).join(", ")}</p>}
      {lines.length > 0 && (
        <Button
          type="button"
          disabled={added}
          onClick={() => {
            setAdded(true);
            onAdd(lines);
          }}
          className="h-9 w-full rounded-full bg-brand-600 text-xs text-white hover:bg-brand-500"
        >
          {added ? <Check className="mr-1.5 size-3.5" /> : <ShoppingCart className="mr-1.5 size-3.5" />}
          {added ? "Added to cart" : `Add all · ${money(lines.reduce((sum, line) => sum + line.product.price * line.qty, 0))}`}
        </Button>
      )}
    </section>
  );
}
