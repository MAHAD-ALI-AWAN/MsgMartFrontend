"use client";

import { useCallback, useEffect, useState } from "react";
import { Bike, Crown, Loader2, Minus, Plus, Store, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCountry } from "@/lib/country";
import { MAX_QTY, money, storeApi, type CartItem, type StoreOrder } from "@/lib/store";
import { CheckoutSheet, type Delivery, type Fulfilment, type Payment } from "./CheckoutSheet";

interface Summary {
  shops: Array<{ shopId: number; name: string; deliveryBy: string; lines: Array<{ productId: number; name: string; emoji: string; price: number; qty: number; variant: string | null; stock: number; variants: Array<{ label: string; stock: number }> | null }>; subtotal: number; deliveryFee: number }>;
  several: boolean;
  problem: string | null;
  /** The whole trip, priced by its road kilometres; missing until the buyer's place is known. */
  trip: { km: number; perKm: number; base: number; fee: number; stops: number[] } | null;
  needsLocation: boolean;
  subtotal: number;
  deliveryFee: number;
  premium: boolean;
}

/** The whole cart, shop by shop, ordered as one trip for one MsgMart rider. Several shops is a Premium feature. */
export function MultiShopCart({ cart, setCart, start, onClose, onOrdered }: {
  cart: CartItem[];
  /** Sizes, colours and amounts are changed here, for every shop, without going back to each shop. */
  setCart: (update: (prev: CartItem[]) => CartItem[]) => void;
  start: Delivery;
  onClose: () => void;
  onOrdered: (order: StoreOrder & { bundleIds?: number[] }, keys: string[]) => void;
}) {
  const [summary, setSummary] = useState<Summary>();
  const [failed, setFailed] = useState("");
  const [checkout, setCheckout] = useState(false);
  const [busy, setBusy] = useState(false);
  const [price] = useState(500);
  /** The buyer's place, taken only when they tap: the trip is priced by distance. */
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [spotNote, setSpotNote] = useState("");
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    const items = cart.map(({ id, qty }) => {
      const cut = id.indexOf(":");
      return { productId: Number(cut < 0 ? id : id.slice(0, cut)), qty, ...(cut < 0 ? {} : { variant: id.slice(cut + 1) }) };
    });
    try {
      // A person back from the payment page: Premium may have just been paid.
      await storeApi("premium/check", {}).catch(() => undefined);
      setSummary(await storeApi<Summary>("cart/shops", { items, ...(spot ?? {}) }));
    } catch (problem) {
      setFailed(problem instanceof Error ? problem.message : "The cart could not be loaded.");
    }
  }, [cart, spot]);

  function useMyPlace() {
    setSpotNote("");
    if (!navigator.geolocation) return setSpotNote("This phone cannot share its location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setSpot({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      (problem) => {
        setSpotNote(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart. Turn it on in your phone's settings, then try again." : "Your location could not be found.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  }

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const again = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", again);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", again);
    };
  }, [load]);

  async function getPremium() {
    setBusy(true);
    try {
      const { url } = await storeApi<{ url: string }>("premium", {});
      window.location.assign(url);
    } catch (problem) {
      setFailed(problem instanceof Error ? problem.message : "Premium could not start.");
    } finally {
      setBusy(false);
    }
  }

  const keyOf = (line: { productId: number; variant: string | null }) => (line.variant ? `${line.productId}:${line.variant}` : String(line.productId));
  function setQty(line: { productId: number; variant: string | null }, qty: number) {
    const key = keyOf(line);
    setCart((prev) => (qty <= 0 ? prev.filter((item) => item.id !== key) : prev.map((item) => (item.id === key ? { ...item, qty } : item))));
  }
  /** A size or colour picked for a line; the same one already in the cart is joined to it. */
  function setVariant(line: { productId: number; variant: string | null; qty: number }, variant: string) {
    const from = keyOf(line);
    const to = `${line.productId}:${variant}`;
    setCart((prev) => {
      const moved = prev.find((item) => item.id === from);
      if (!moved) return prev;
      const rest = prev.filter((item) => item.id !== from);
      const same = rest.find((item) => item.id === to);
      return same ? rest.map((item) => (item.id === to ? { ...item, qty: Math.min(MAX_QTY, item.qty + moved.qty) } : item)) : [...prev.map((item) => (item.id === from ? { ...item, id: to } : item))];
    });
  }

  async function place(form: Delivery, _coupon: string, payment: Payment, how: Fulfilment) {
    void how;
    if (!summary) return;
    const items = summary.shops.flatMap((shop) => shop.lines.map((line) => ({ productId: line.productId, qty: line.qty, ...(line.variant ? { variant: line.variant } : {}) })));
    const order = await storeApi<StoreOrder & { bundleIds?: number[] }>("orders", { ...form, ...(spot && form.lat === undefined ? spot : {}), country: getCountry().code, ...(payment === "card" ? { payment } : {}), subtotal: summary.subtotal, items });
    onOrdered(order, cart.map(({ id }) => id));
    // A card order, or a cash order's advance: one payment covers every order of the trip.
    if (payment === "card" || ((order.advance ?? 0) > 0 && !order.paid)) {
      const result = await storeApi<{ paid: boolean; url?: string }>(`orders/${order.id}/pay`, {}).catch(() => null);
      if (result?.url) window.location.assign(result.url);
    }
  }

  if (failed) return <p className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-shade-900 p-3 text-sm text-rose-200">{failed}</p>;
  if (!summary) return <p className="flex items-center gap-2 text-sm text-shade-400"><Loader2 className="size-4 animate-spin" /> Loading your cart…</p>;
  const ok = summary.several && !summary.problem;
  const needSize = summary.shops.some((shop) => shop.lines.some((line) => line.variants && !line.variant));

  return (
    <section aria-label="Cart from all shops" className="w-full max-w-md space-y-3 rounded-2xl border border-brand-500/40 bg-shade-900 p-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white"><Bike className="size-4 text-brand-300" /> One trip from {summary.shops.length} shops</h3>
      {summary.shops.map((shop) => (
        <div key={shop.shopId} className="rounded-xl bg-shade-950 p-2.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-white"><Store className="size-3.5" /> {shop.name}</p>
          <ul className="mt-1 space-y-2 text-[11px] text-shade-300">
            {shop.lines.map((line) => (
              <li key={`${line.productId}-${line.variant}`} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate">{line.emoji} {line.name}</span>
                  <span>{money(line.price * line.qty)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {line.variants ? (
                    <select
                      aria-label={`Size or colour of ${line.name}`}
                      value={line.variant ?? ""}
                      onChange={(event) => setVariant(line, event.target.value)}
                      className={`h-7 min-w-0 flex-1 rounded-md border bg-shade-900 px-1 text-[11px] text-white ${line.variant ? "border-shade-700" : "border-amber-500"}`}
                    >
                      <option value="" disabled>Pick a size / colour</option>
                      {line.variants.map((variant) => <option key={variant.label} value={variant.label} disabled={!variant.stock}>{variant.label}{variant.stock ? "" : " (sold out)"}</option>)}
                    </select>
                  ) : <span className="flex-1" />}
                  <Button type="button" variant="ghost" size="icon" aria-label={line.qty > 1 ? `One fewer ${line.name}` : `Remove ${line.name}`} onClick={() => setQty(line, line.qty - 1)} className="size-7 rounded-full">{line.qty > 1 ? <Minus className="size-3.5" /> : <Trash2 className="size-3.5" />}</Button>
                  <span className="w-4 text-center font-semibold text-white">{line.qty}</span>
                  <Button type="button" variant="ghost" size="icon" aria-label={`One more ${line.name}`} disabled={line.qty >= Math.min(MAX_QTY, (line.variants?.find((variant) => variant.label === line.variant)?.stock ?? line.stock))} onClick={() => setQty(line, line.qty + 1)} className="size-7 rounded-full"><Plus className="size-3.5" /></Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <dl className="space-y-1 border-t border-shade-800 pt-2 text-xs text-shade-400">
        <div className="flex justify-between"><dt>Items</dt><dd>{money(summary.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>{summary.trip ? `Trip: ${money(summary.trip.base)} + ${Math.max(1, Math.ceil(summary.trip.km - 1e-9))} km × ${money(summary.trip.perKm)}` : "Trip delivery"}</dt><dd>{summary.trip ? money(summary.trip.fee) : "needs your place"}</dd></div>
        {summary.deliveryFee - (summary.trip?.fee ?? 0) > 0 && <div className="flex justify-between"><dt>MsgMart service charge</dt><dd>{money(summary.deliveryFee - (summary.trip?.fee ?? 0))}</dd></div>}
        <div className="flex justify-between text-sm font-bold text-white"><dt>Total</dt><dd>{summary.needsLocation ? `${money(summary.subtotal + summary.deliveryFee)} + trip` : money(summary.subtotal + summary.deliveryFee)}</dd></div>
      </dl>
      <p className="text-[11px] text-shade-500">One rider goes shop to shop and then to you. The delivery is a starting charge plus a rate for each kilometre of the whole trip (at least 1 km), paid once to the rider.</p>
      {ok && summary.needsLocation && (
        <div className="space-y-1.5">
          <Button type="button" disabled={locating} onClick={useMyPlace} className="h-9 w-full rounded-full bg-sky-600 text-white hover:bg-sky-500">{locating ? "Finding you…" : "Use my location to price the trip"}</Button>
          {spotNote && <p className="text-[11px] text-amber-300">{spotNote}</p>}
        </div>
      )}
      {!summary.several && <p className="text-xs text-shade-300">Your cart has items from one shop only. Order it from that shop&apos;s chat.</p>}
      {summary.problem && <p className="text-xs text-amber-300">{summary.problem}</p>}
      {ok && !summary.premium && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-200"><Crown className="size-3.5" /> Premium feature</p>
          <p className="text-[11px] text-amber-100/80">One rider collects from all these shops in one trip. Premium costs {money(price)} a month, paid by card.</p>
          <Button type="button" disabled={busy} onClick={() => void getPremium()} className="h-9 w-full rounded-full bg-amber-500 text-black hover:bg-amber-400">{busy ? "Opening…" : `Get Premium · ${money(price)}/month`}</Button>
        </div>
      )}
      {ok && needSize && <p className="text-xs text-amber-300">Pick a size or colour for the items marked above.</p>}
      {ok && summary.premium && !checkout && !summary.needsLocation && <Button disabled={needSize} type="button" onClick={() => setCheckout(true)} className="h-10 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">Checkout · {money(summary.subtotal + summary.deliveryFee)}</Button>}
      {ok && summary.premium && checkout && !summary.needsLocation && !needSize && (
        <CheckoutSheet inline cardOk subtotal={summary.subtotal} deliveryFee={summary.deliveryFee} coupons={[]} start={start} onClose={() => setCheckout(false)} onPlace={place} />
      )}
      <Button type="button" variant="ghost" onClick={onClose} className="h-8 w-full rounded-full text-xs text-shade-300">Close</Button>
    </section>
  );
}
