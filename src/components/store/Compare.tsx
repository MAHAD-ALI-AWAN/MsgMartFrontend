"use client";

// Up to three products side by side, the best of each row marked.
import { GitCompareArrows, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, type StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ProductArt } from "./ProductArt";

export const MAX_COMPARE = 3;

export function CompareBar({ products, onRemove, onClear, onOpen }: {
  products: StoreProduct[];
  onRemove: (id: number) => void;
  onClear: () => void;
  onOpen: () => void;
}) {
  if (!products.length) return null;
  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-brand-500/40 bg-brand-950/70 px-3 py-2">
      <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
        {products.map((product) => (
          <li key={product.id} className="relative shrink-0">
            <ProductArt product={product} className="size-10 rounded-lg text-xl" />
            <button type="button" aria-label={`Stop comparing ${product.name}`} onClick={() => onRemove(product.id)} className="absolute -top-1 -right-1 rounded-full bg-shade-950 p-0.5 text-shade-300 hover:text-white">
              <X className="size-3" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClear} className="text-xs text-shade-400 hover:text-white">Clear</button>
      <Button type="button" disabled={products.length < 2} onClick={onOpen} className="h-9 rounded-full bg-brand-600 px-4 text-xs text-white hover:bg-brand-500">
        <GitCompareArrows className="mr-1.5 size-3.5" />
        {products.length < 2 ? "Pick one more" : `Compare ${products.length}`}
      </Button>
    </div>
  );
}

interface Row {
  label: string;
  value: (product: StoreProduct) => string;
  /** Higher is better; rows without it have no winner. */
  score?: (product: StoreProduct) => number;
}

const ROWS: Row[] = [
  { label: "Price", value: (p) => money(p.price), score: (p) => -p.price },
  { label: "You save", value: (p) => (p.oldPrice ? money(p.oldPrice - p.price) : "—"), score: (p) => (p.oldPrice ?? p.price) - p.price },
  { label: "Rating", value: (p) => `★ ${p.rating.toFixed(1)} (${p.reviewCount})`, score: (p) => p.rating },
  { label: "Sold", value: (p) => p.sold.toLocaleString("en-US"), score: (p) => p.sold },
  { label: "Stock", value: (p) => (p.stock ? `${p.stock} left` : "Out") },
  { label: "Brand", value: (p) => p.brand },
];

export function CompareDialog({ products, onClose, onPick }: { products: StoreProduct[]; onClose: () => void; onPick: (product: StoreProduct) => void }) {
  const columns = { gridTemplateColumns: `4.5rem repeat(${products.length}, minmax(0, 1fr))` };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-shade-800 bg-shade-950 p-3 text-shade-100 [scrollbar-color:var(--color-shade-700)_transparent] [scrollbar-width:thin] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-base text-white">Compare</DialogTitle>
          <DialogDescription className="text-xs text-shade-500">The best value in each row is highlighted.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-x-2" style={columns}>
          <span />
          {products.map((product) => (
            <button key={product.id} type="button" onClick={() => onPick(product)} className="min-w-0 pb-2 text-left">
              <ProductArt product={product} className="h-20 w-full rounded-xl text-4xl" />
              <span className="mt-1.5 line-clamp-2 text-xs font-medium text-white">{product.name}</span>
            </button>
          ))}
          {ROWS.map((row) => {
            const best = row.score ? Math.max(...products.map(row.score)) : undefined;
            const differs = row.score ? new Set(products.map(row.score)).size > 1 : false;
            return [
              <span key={row.label} className="border-t border-shade-800 py-2 text-[11px] text-shade-500">{row.label}</span>,
              ...products.map((product) => (
                <span key={`${row.label}-${product.id}`} className={cn("border-t border-shade-800 py-2 text-xs break-words", differs && row.score!(product) === best ? "font-bold text-emerald-300" : "text-shade-200")}>
                  {row.value(product)}
                </span>
              )),
            ];
          })}
          <span className="border-t border-shade-800 py-2 text-[11px] text-shade-500">Features</span>
          {products.map((product) => (
            <ul key={product.id} className="space-y-1 border-t border-shade-800 py-2 text-[11px] text-shade-300">
              {product.specs.map((spec) => <li key={spec}>• {spec}</li>)}
            </ul>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
