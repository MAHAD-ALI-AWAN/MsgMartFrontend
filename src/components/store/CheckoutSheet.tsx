"use client";

import { useEffect, useState } from "react";
import { Banknote, CreditCard, Loader2, MapPin, TicketPercent, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCountry } from "@/lib/country";
import { money, storeApi, type Price } from "@/lib/store";

export interface Delivery {
  customerName: string;
  contact: string;
  address: string;
  city: string;
  /** Where the buyer was, when they chose to share it for this order. */
  lat?: number;
  lng?: number;
}

const FIELDS: Array<{ key: "customerName" | "contact" | "address" | "city"; label: string; min: number; max: number; auto: string }> = [
  { key: "customerName", label: "Full name", min: 2, max: 60, auto: "name" },
  { key: "contact", label: "Phone number", min: 7, max: 20, auto: "tel" },
  { key: "address", label: "House, street, area", min: 8, max: 200, auto: "street-address" },
  { key: "city", label: "City", min: 2, max: 60, auto: "address-level2" },
];

export type Payment = "cod" | "card";

export function CheckoutSheet({ subtotal, deliveryFee, coupons, start, startCode, shopId, cardOk: cardAllowed, onClose, onPlace }: {
  subtotal: number;
  deliveryFee: number;
  coupons: Array<{ code: string; about: string }>;
  start: Delivery;
  /** A coupon the buyer already chose in the chat, tried as the sheet opens. */
  startCode?: string;
  /** The seller's shop being ordered from; its own coupons apply. */
  shopId?: number;
  /** Whether paying by card is offered. */
  cardOk?: boolean;
  onClose: () => void;
  /** Throws with the reason when the order is refused. */
  onPlace: (delivery: Delivery, coupon: string, payment: Payment) => Promise<void>;
}) {
  // Card and cash are offered as the person's country allows.
  const country = useCountry();
  const cardOk = Boolean(cardAllowed) && country.cardEnabled;
  const cashOk = country.codEnabled || !cardOk;
  const [code, setCode] = useState(startCode ?? "");
  /** The code in use, and what it was worth for the subtotal it was asked about. */
  const [applied, setApplied] = useState(startCode ?? "");
  const [quoted, setQuoted] = useState<{ code: string; subtotal: number; price: Price }>();
  const [couponNote, setCouponNote] = useState("");
  const price = applied && quoted?.code === applied && quoted.subtotal === subtotal ? quoted.price : undefined;
  const checking = Boolean(applied) && !price;
  const total = price?.total ?? subtotal + deliveryFee;
  // Asked again whenever the cart changes under the sheet.
  useEffect(() => {
    if (!applied) return;
    let stale = false;
    storeApi<Price>("coupon", { subtotal, code: applied, ...(shopId ? { shopId } : {}) }).then(
      (next) => {
        if (!stale) setQuoted({ code: applied, subtotal, price: next });
      },
      (problem: Error) => {
        if (stale) return;
        setApplied("");
        setCouponNote(problem.message);
      }
    );
    return () => {
      stale = true;
    };
  }, [applied, subtotal, shopId]);

  function apply(next: string) {
    setCode(next);
    setCouponNote("");
    setApplied(next);
  }
  const [form, setForm] = useState({ customerName: start.customerName, contact: start.contact, address: start.address, city: start.city });
  // The buyer's place, only when they tap the button: never taken on its own, and never kept for the next order.
  const [spot, setSpot] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [spotNote, setSpotNote] = useState("");
  function useMyPlace() {
    setSpotNote("");
    if (!navigator.geolocation) return setSpotNote("This phone cannot share its location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setSpot({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: Math.round(position.coords.accuracy) });
        setLocating(false);
      },
      (problem) => {
        setSpotNote(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart. You can still place the order with your address." : "Your location could not be found. You can still place the order with your address.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chosen, setPayment] = useState<Payment>("cod");
  const payment: Payment = cashOk ? chosen : "card";
  /** The card company's charge for this total, asked of the server when the buyer picks card. */
  const [cardCharge, setCardCharge] = useState<{ total: number; fee: number }>();
  const cardFee = cardOk && payment === "card" && cardCharge?.total === total ? cardCharge.fee : 0;
  const cardChecking = cardOk && payment === "card" && cardCharge?.total !== total;
  useEffect(() => {
    if (!cardOk || payment !== "card") return;
    let stale = false;
    storeApi<{ cardFee: number }>("card-fee", { total, country: country.code }).then(
      (next) => {
        if (!stale) setCardCharge({ total, fee: next.cardFee });
      },
      () => undefined
    );
    return () => {
      stale = true;
    };
  }, [cardOk, payment, total, country.code]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onPlace({ ...form, ...(spot ? { lat: spot.lat, lng: spot.lng } : {}) }, price?.coupon ?? "", cardOk ? payment : "cod");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The order could not be placed.");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="text-base text-white">Checkout</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">{cardOk ? "Pay by card now, or in cash when your order arrives." : shopId ? "You pay in cash when your order arrives." : "Demo store: nothing is charged and nothing is shipped."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-2.5">
          {FIELDS.map(({ key, label, min, max, auto }) => (
            <Input key={key} required minLength={min} maxLength={max} autoComplete={auto} aria-label={label} placeholder={label} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="h-11 border-shade-700 bg-shade-900 text-white placeholder:text-shade-500" />
          ))}
          <div className="space-y-1.5 rounded-2xl border border-shade-700 p-3">
            {spot ? (
              <p className="flex items-center gap-2 text-xs text-emerald-300">
                <MapPin className="size-4 shrink-0" />
                <span className="flex-1">Your location is added (about {spot.accuracy} m). The rider sees it on a map once they accept your order.</span>
                <button type="button" aria-label="Remove my location" onClick={() => setSpot(null)} className="text-shade-400 hover:text-white"><X className="size-4" /></button>
              </p>
            ) : (
              <Button type="button" variant="outline" disabled={locating} onClick={useMyPlace} className="h-9 w-full rounded-full border-brand-500/50 text-xs text-brand-200">
                {locating ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <MapPin className="mr-1.5 size-4" />}Use my location for delivery
              </Button>
            )}
            <p className="px-1 text-[11px] leading-snug text-shade-500">Optional. Helps the rider find you. Only your delivery rider sees it, only for this order.</p>
            {spotNote && <p role="alert" className="text-xs text-amber-300">{spotNote}</p>}
          </div>
          <div className="space-y-2 rounded-2xl border border-dashed border-shade-700 p-3">
            {price ? (
              <p className="flex items-center gap-2 text-sm text-emerald-300">
                <TicketPercent className="size-4" /> <span className="flex-1">{price.coupon} applied</span>
                <button type="button" aria-label="Remove coupon" onClick={() => { setApplied(""); setCode(""); }} className="text-shade-400 hover:text-white">
                  <X className="size-4" />
                </button>
              </p>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input value={code} maxLength={20} onChange={(event) => setCode(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (code.trim().length > 1) apply(code); } }} placeholder="Coupon code" aria-label="Coupon code" className="h-9 border-shade-700 bg-shade-900 text-sm text-white placeholder:text-shade-500" />
                  <Button type="button" variant="outline" disabled={code.trim().length < 2} onClick={() => apply(code)} className="h-9 border-brand-500/50 text-xs text-brand-200">Apply</Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {coupons.map((coupon) => (
                    <button key={coupon.code} type="button" title={coupon.about} onClick={() => apply(coupon.code)} className="rounded-full bg-brand-500/15 px-2.5 py-1 text-[11px] font-semibold text-brand-200 hover:bg-brand-500/30">
                      {coupon.code}
                    </button>
                  ))}
                </div>
                {couponNote && <p role="alert" className="text-xs text-amber-300">{couponNote}</p>}
              </>
            )}
          </div>
          <dl className="space-y-1 px-1 text-xs text-shade-400">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
            {price && price.discount > 0 && <div className="flex justify-between text-emerald-300"><dt>Discount</dt><dd>- {money(price.discount)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{(price?.deliveryFee ?? deliveryFee) ? money(price?.deliveryFee ?? deliveryFee) : "Free"}</dd></div>
            {payment === "card" && cardOk && <div className="flex justify-between"><dt>Card charges</dt><dd>{cardChecking ? "…" : money(cardFee)}</dd></div>}
            <div className="flex justify-between text-sm font-bold text-white"><dt>To pay</dt><dd>{money(total + cardFee)}</dd></div>
          </dl>
          {payment === "card" && cardOk && <p className="px-1 text-[11px] leading-snug text-shade-500">Card charges are the payment company&apos;s fee for taking your card payment. They are added only when you pay by card; cash on delivery has none.</p>}
          {cardOk ? (
            <div role="radiogroup" aria-label="How you pay" className={`grid gap-2 ${cashOk ? "grid-cols-2" : "grid-cols-1"}`}>
              {([["cod", "Cash on delivery", Banknote], ["card", "Pay by card", CreditCard]] as const).filter(([value]) => value === "card" || cashOk).map(([value, label, Icon]) => (
                <button key={value} type="button" role="radio" aria-checked={payment === value} onClick={() => setPayment(value)} className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm ${payment === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-shade-700 bg-shade-900 text-shade-300"}`}>
                  <Icon className="size-4 text-brand-300" /> {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl bg-shade-900 px-3 py-2.5 text-sm text-shade-200">
              <Banknote className="size-4 text-brand-300" /> Cash on delivery
            </p>
          )}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <Button type="submit" disabled={busy || checking || cardChecking} className="h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
            {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            {cardOk && payment === "card" ? "Pay by card" : "Place order"} · {money(total + cardFee)}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
