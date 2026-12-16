"use client";

import { Minus, Plus, Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_QTY, money, serviceFeeOf, type Catalog, type StoreProduct } from "@/lib/store";

export interface CartLine {
  product: StoreProduct;
  qty: number;
  /** The cart item's id: the product's, then ":" and the size for one picked. */
  key: string;
  /** The size or colour picked, for a product that has them. */
  variant?: string;
}

/** What is left of the line's product, in the size picked. */
export const stockOf = (line: CartLine) => (line.product.variants?.length ? (line.product.variants.find((variant) => variant.label === line.variant)?.stock ?? 0) : line.product.stock);
/** A product sold in sizes needs one picked before checkout. */
export const needsSize = (line: CartLine) => Boolean(line.product.variants?.length) && !line.variant;

export const totalsOf = (lines: CartLine[], delivery: Catalog["delivery"]) => {
  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
  // The shop's own charge goes when the cart is big enough; MsgMart's service charge stays on orders over its limit.
  const shipping = !lines.length || subtotal >= delivery.freeFrom ? 0 : delivery.fee;
  const fee = shipping + (lines.length ? serviceFeeOf(delivery, subtotal) : 0);
  return { subtotal, fee, shipping, total: subtotal + fee };
};

export function CartCard({ lines, delivery, onQty, onCheckout, onVariant }: {
  lines: CartLine[];
  delivery: Catalog["delivery"];
  onQty: (key: string, qty: number) => void;
  onCheckout: () => void;
  onVariant: (key: string, variant: string) => void;
}) {
  if (!lines.length) return <p className="w-fit rounded-2xl border border-shade-800 bg-shade-900 px-4 py-3 text-sm text-shade-400">Your cart is empty.</p>;
  const { subtotal, fee, shipping, total } = totalsOf(lines, delivery);
  // More than is left cannot be ordered; the buyer lowers it first.
  const short = lines.some((line) => needsSize(line) || line.qty > stockOf(line));

  return (
    <section aria-label="Your cart" className="w-full max-w-md space-y-3 rounded-2xl border border-shade-800 bg-shade-900 p-3">
      <ul className="space-y-2">
        {lines.map((line) => {
          const { product, qty, key } = line;
          const left = needsSize(line) ? product.stock : stockOf(line);
          return (
          <li key={key} className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-shade-950 text-xl" aria-hidden>{product.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-white">{product.name}</span>
              <span className="block text-[11px] text-shade-400">{money(product.price * qty)}</span>
              {product.variants?.length ? (
                <select
                  aria-label={`Size or colour of ${product.name}`}
                  value={line.variant ?? ""}
                  onChange={(event) => onVariant(key, event.target.value)}
                  className={`mt-0.5 h-6 rounded-md border bg-shade-950 px-1 text-[11px] text-white ${line.variant ? "border-shade-700" : "border-amber-500"}`}
                >
                  <option value="" disabled>Pick a size / colour</option>
                  {product.variants.map((variant) => <option key={variant.label} value={variant.label} disabled={!variant.stock}>{variant.label}{variant.stock ? "" : " (sold out)"}</option>)}
                </select>
              ) : null}
              {!needsSize(line) && qty > left && <span className="block text-[11px] text-rose-300">Only {left} left</span>}
            </span>
            <Button type="button" variant="ghost" size="icon" aria-label={qty > 1 ? `One fewer ${product.name}` : `Remove ${product.name}`} onClick={() => onQty(key, qty - 1)} className="size-7 rounded-full text-shade-300">
              {qty > 1 ? <Minus className="size-3.5" /> : <Trash2 className="size-3.5" />}
            </Button>
            <span className="w-5 text-center text-xs font-semibold text-white">{qty}</span>
            <Button type="button" variant="ghost" size="icon" aria-label={`One more ${product.name}`} disabled={qty >= Math.min(MAX_QTY, left)} onClick={() => onQty(key, qty + 1)} className="size-7 rounded-full text-shade-300">
              <Plus className="size-3.5" />
            </Button>
          </li>
          );
        })}
      </ul>
      <dl className="space-y-1 border-t border-shade-800 pt-2 text-xs text-shade-400">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Delivery</dt><dd>{fee ? money(fee) : "Free"}</dd></div>
        <div className="flex justify-between text-sm font-bold text-white"><dt>Total</dt><dd>{money(total)}</dd></div>
      </dl>
      {/* A shop without free delivery sends an unreachable amount. */}
      {shipping > 0 && delivery.freeFrom < Number.MAX_SAFE_INTEGER && (
        <p className="flex items-center gap-1.5 text-[11px] text-brand-200">
          <Truck className="size-3.5" /> Add {money(delivery.freeFrom - subtotal)} more and the shop&apos;s delivery charge is free.
        </p>
      )}
      <Button type="button" disabled={short} onClick={onCheckout} className="h-10 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
        Checkout · {money(total)}
      </Button>
    </section>
  );
}
