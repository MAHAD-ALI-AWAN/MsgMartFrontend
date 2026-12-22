"use client";

import { useEffect, useRef, useState } from "react";
import { Banknote, Bike, Clock, CreditCard, Loader2, MapPin, Store, TicketPercent, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RefundAccountForm, hasRefundAccount, useRefundAccount } from "@/components/RefundAccountForm";
import { useCountry } from "@/lib/country";
import { money, opensText, storeApi, windowText, type CheckoutOptions, type Price } from "@/lib/store";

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

/** How the order reaches the buyer, and the delivery window they picked ("" = as soon as possible). */
export interface Fulfilment {
  fulfilment: "delivery" | "pickup";
  slot: string;
  /** "car" when the buyer asked for a car delivery. */
  vehicle?: "bike" | "car";
}

export function CheckoutSheet({ subtotal, deliveryFee, coupons, start, startCode, shopId, cardOk: cardAllowed, inline, onClose, onPlace }: {
  /** Drawn inside the chat as a card instead of a pop-up. */
  inline?: boolean;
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
  onPlace: (delivery: Delivery, coupon: string, payment: Payment, how: Fulfilment) => Promise<void>;
}) {
  // Card and cash are offered as the person's country allows.
  const country = useCountry();
  const cardOk = Boolean(cardAllowed) && country.cardEnabled;
  /** Pickup, delivery windows, whether the shop is open and how paying works; missing from an older server. */
  const [options, setOptions] = useState<CheckoutOptions>();
  useEffect(() => {
    let stale = false;
    storeApi<CheckoutOptions>(shopId ? `checkout-options?shop=${shopId}` : "checkout-options").then(
      (next) => !stale && setOptions(next),
      () => undefined
    );
    return () => {
      stale = true;
    };
  }, [shopId]);
  // Cash stops for a buyer who refused too many cash parcels; card is then the way to pay.
  // MsgMart's riders take cash only up to a limit; bigger orders are paid by card.
  const dueBase = subtotal + deliveryFee;
  const overCash = Boolean(options?.codMax) && cardOk && dueBase - Math.min(options?.codAdvance ?? 0, dueBase) > (options?.codMax ?? 0);
  const cashOk = ((country.codEnabled && options?.codAllowed !== false) || !cardOk) && !overCash;
  const [fulfilment, setFulfilment] = useState<Fulfilment["fulfilment"]>("delivery");
  const pickup = fulfilment === "pickup" && Boolean(options?.pickup);
  const [slot, setSlot] = useState("");
  const slots = options?.slots ?? [];
  const [code, setCode] = useState(startCode ?? "");
  /** The code in use, and what it was worth for the subtotal it was asked about. */
  const [applied, setApplied] = useState(startCode ?? "");
  const [couponNote, setCouponNote] = useState("");
  const [chosen, setPayment] = useState<Payment>("cod");
  const payment: Payment = cashOk ? chosen : "card";
  const paysOnline = cardOk && payment === "card";
  const prepaid = options?.prepaid.percent ? options.prepaid : null;
  /** The server's price for this exact cart, coupon, pickup and way of paying. */
  // The buyer's place, only when they tap the button: never taken on its own, and never kept for the next order.
  const [spot, setSpot] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  /** MsgMart prices this shop's delivery by distance: it needs the buyer's place. */
  const byDistance = Boolean(options?.byDistance) && !pickup;
  const [pickedVehicle, setVehicle] = useState<"bike" | "car">("bike");
  const vehicle = byDistance && options?.car ? pickedVehicle : "bike";
  const ask = `${subtotal}|${applied}|${pickup ? "pickup" : "delivery"}|${paysOnline && prepaid ? "card" : "cod"}|${byDistance && spot ? `${spot.lat.toFixed(4)},${spot.lng.toFixed(4)}` : ""}|${vehicle}`;
  const needsQuote = Boolean(applied) || pickup || (paysOnline && Boolean(prepaid)) || (byDistance && Boolean(spot));
  const [quoted, setQuoted] = useState<{ ask: string; price: Price }>();
  const price = needsQuote && quoted?.ask === ask ? quoted.price : undefined;
  const checking = needsQuote && !price;
  const total = price?.total ?? subtotal + deliveryFee;
  // Asked again whenever the cart, the coupon, pickup or the way of paying changes under the sheet.
  useEffect(() => {
    if (!needsQuote) return;
    let stale = false;
    const wanted = ask;
    storeApi<Price>("coupon", { subtotal, code: applied, ...(shopId ? { shopId } : {}), fulfilment: pickup ? "pickup" : "delivery", payment: paysOnline ? "card" : "cod", ...(byDistance && spot ? { lat: spot.lat, lng: spot.lng } : {}), ...(vehicle === "car" ? { vehicle } : {}) }).then(
      (next) => {
        if (!stale) setQuoted({ ask: wanted, price: next });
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
  }, [ask, needsQuote, applied, subtotal, shopId, pickup, paysOnline, byDistance, spot, vehicle]);

  function apply(next: string) {
    setCode(next);
    setCouponNote("");
    setApplied(next);
  }
  const [form, setForm] = useState({ customerName: start.customerName, contact: start.contact, address: start.address, city: start.city });
  const [locating, setLocating] = useState(false);
  const [spotNote, setSpotNote] = useState("");
  function takeMyPlace() {
    setSpotNote("");
    if (!navigator.geolocation) return setSpotNote("This phone cannot share its location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setSpot({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: Math.round(position.coords.accuracy) });
        setLocating(false);
      },
      (problem) => {
        setSpotNote(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart." : "Your location could not be found.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  }
  // The place is always taken for a delivery order: the rider needs it, and the delivery charge may depend on it.
  const triedPlace = useRef(false);
  useEffect(() => {
    if (pickup || spot || triedPlace.current) return;
    triedPlace.current = true;
    takeMyPlace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** A cash order may start with a small advance paid by card; the rest is cash at the door. */
  const advance = cardOk && payment === "cod" && options?.codAdvance ? Math.min(options.codAdvance, total) : 0;
  /** What is paid by card now: the whole order, the advance, or nothing. */
  const online = paysOnline ? total : advance;
  /** Money may have to be sent back, so every buyer says where to before the first order. */
  const [refundTo, setRefundTo] = useRefundAccount();
  const needsRefund = refundTo !== null && !hasRefundAccount(refundTo);
  /** The card company's charge for that amount, asked of the server. */
  const [cardCharge, setCardCharge] = useState<{ total: number; fee: number }>();
  const cardFee = online > 0 && cardCharge?.total === online ? cardCharge.fee : 0;
  const cardChecking = online > 0 && cardCharge?.total !== online;
  useEffect(() => {
    if (online <= 0) return;
    let stale = false;
    storeApi<{ cardFee: number }>("card-fee", { total: online, country: country.code }).then(
      (next) => {
        if (!stale) setCardCharge({ total: online, fee: next.cardFee });
      },
      () => undefined
    );
    return () => {
      stale = true;
    };
  }, [online, country.code]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const place = pickup ? { ...form, address: "", city: "" } : { ...form, ...(spot ? { lat: spot.lat, lng: spot.lng } : {}) };
      await onPlace(place, price?.coupon ?? "", cardOk ? payment : "cod", { fulfilment: pickup ? "pickup" : "delivery", slot: pickup ? "" : slot, vehicle });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The order could not be placed.");
      setBusy(false);
    }
  }

  const heading = <p className="text-xs text-shade-400">{cardOk ? "Pay by card now, or in cash when your order arrives." : shopId ? "You pay in cash when your order arrives." : "Demo store: nothing is charged and nothing is shipped."}</p>;
  const formEl = (
        <form onSubmit={submit} className="space-y-2.5">
          {options && !options.open && (
            <p role="status" className="flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
              <Clock className="mt-0.5 size-4 shrink-0" />
              <span>The shop is closed now. {opensText(options.opensAt)}. You can still order: the shop gets it and sends it once it opens.</span>
            </p>
          )}
          {options?.pickup && (
            <div role="radiogroup" aria-label="How you get your order" className="grid grid-cols-2 gap-2">
              {([["delivery", "Delivery", Bike], ["pickup", "Pick up myself", Store]] as const).map(([value, label, Icon]) => (
                <button key={value} type="button" role="radio" aria-checked={fulfilment === value} onClick={() => setFulfilment(value)} className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm ${fulfilment === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-shade-700 bg-shade-900 text-shade-300"}`}>
                  <Icon className="size-4 text-brand-300" /> {label}
                </button>
              ))}
            </div>
          )}
          {byDistance && options?.car && (
            <div role="radiogroup" aria-label="Delivery vehicle" className="grid grid-cols-2 gap-2">
              {([["bike", "Bike", "usual rate"], ["car", "Car", `PKR ${options.car.base} for ${options.car.freeKm} km, then ${options.car.perKm}/km`]] as const).map(([value, label, note]) => (
                <button key={value} type="button" role="radio" aria-checked={vehicle === value} onClick={() => setVehicle(value)} className={`flex flex-col items-center justify-center rounded-2xl border px-3 py-2 text-sm ${vehicle === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-shade-700 bg-shade-900 text-shade-300"}`}>
                  <span>{label}</span>
                  <span className="text-[11px] text-shade-400">{note}</span>
                </button>
              ))}
            </div>
          )}
          {pickup && options?.pickup && (
            <p className="flex items-start gap-2 rounded-2xl bg-shade-900 px-3 py-2.5 text-xs text-shade-200">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-300" />
              <span>Collect from {options.pickup.address}, {options.pickup.city}. No delivery charge; MsgMart&apos;s service charge applies only to orders over PKR 1,000. The shop tells you in the chat when it is ready.</span>
            </p>
          )}
          {FIELDS.filter(({ key }) => !pickup || key === "customerName" || key === "contact").map(({ key, label, min, max, auto }) => (
            <Input key={key} required minLength={min} maxLength={max} autoComplete={auto} aria-label={label} placeholder={label} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="h-11 border-shade-700 bg-shade-900 text-white placeholder:text-shade-500" />
          ))}
          {!pickup && slots.length > 0 && (
            <label className="block space-y-1 px-1 text-xs text-shade-400">
              <span>Delivery time</span>
              <select value={slot} onChange={(event) => setSlot(event.target.value)} aria-label="Delivery time" className="h-10 w-full rounded-xl border border-shade-700 bg-shade-900 px-3 text-sm text-white">
                <option value="">{options && !options.open ? "As soon as the shop opens" : "As soon as possible"}</option>
                {slots.map((item) => (
                  <option key={item.from} value={item.from}>{windowText(item.from, item.to)}</option>
                ))}
              </select>
            </label>
          )}
          {!pickup && (
            <div className="space-y-1.5 rounded-2xl border border-shade-700 p-3">
              {spot ? (
                <p className="flex items-center gap-2 text-xs text-emerald-300">
                  <MapPin className="size-4 shrink-0" />
                  <span className="flex-1">Your location is added (about {spot.accuracy} m). Only your delivery rider sees it, only for this order.</span>
                </p>
              ) : locating ? (
                <p className="flex items-center gap-2 text-xs text-shade-300"><Loader2 className="size-4 animate-spin" /> Getting your location…</p>
              ) : (
                <>
                  <p role="alert" className="text-xs text-amber-300">{spotNote || "Your location is needed to deliver."} Turn on location for MsgMart in your phone&apos;s settings, then try again.</p>
                  <Button type="button" variant="outline" onClick={takeMyPlace} className="h-9 w-full rounded-full border-brand-500/50 text-xs text-brand-200"><MapPin className="mr-1.5 size-4" />Try again</Button>
                </>
              )}
            </div>
          )}
          <div className="space-y-2 rounded-2xl border border-dashed border-shade-700 p-3">
            {price?.coupon ? (
              <p className="flex items-center gap-2 text-sm text-emerald-300">
                <TicketPercent className="size-4" /> <span className="flex-1">{price.coupon} applied{price.invite ? " (invite reward)" : ""}</span>
                <button type="button" aria-label="Remove coupon" onClick={() => { setApplied(""); setCode(""); }} className="text-shade-400 hover:text-white">
                  <X className="size-4" />
                </button>
              </p>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input value={code} maxLength={20} onChange={(event) => setCode(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (code.trim().length > 1) apply(code); } }} placeholder="Coupon or invite code" aria-label="Coupon or invite code" className="h-9 border-shade-700 bg-shade-900 text-sm text-white placeholder:text-shade-500" />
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
            <div className="flex justify-between"><dt>{pickup ? "MsgMart service charge" : price?.distanceKm ? `Delivery · about ${price.distanceKm} km` : "Delivery"}</dt><dd>{(price?.deliveryFee ?? deliveryFee) ? money(price?.deliveryFee ?? deliveryFee) : "Free"}</dd></div>
            {!pickup && !spot && <div className="text-amber-300">Turn on your location to place the order.</div>}
            {online > 0 && <div className="flex justify-between"><dt>Card charges</dt><dd>{cardChecking ? "…" : money(cardFee)}</dd></div>}
            <div className="flex justify-between text-sm font-bold text-white"><dt>To pay</dt><dd>{money(total + cardFee)}</dd></div>
            {advance > 0 && (
              <>
                <div className="flex justify-between text-brand-200"><dt>Advance by card now</dt><dd>{money(advance + cardFee)}</dd></div>
                <div className="flex justify-between"><dt>Cash at the door</dt><dd>{money(total - advance)}</dd></div>
              </>
            )}
          </dl>
          {advance > 0 && <p className="px-1 text-[11px] leading-snug text-shade-500">The shop sends a cash order once a small advance is paid by card. It counts toward your total.</p>}
          {online > 0 && <p className="px-1 text-[11px] leading-snug text-shade-500">Card charges are the payment company&apos;s fee for taking your card payment. They are added only to what you pay by card.</p>}
          {cardOk && options && !options.codAllowed && <p className="px-1 text-[11px] leading-snug text-amber-300">Cash on delivery is off for your account because earlier cash parcels were refused at the door. You can pay by card.</p>}
          {cardOk ? (
            <div role="radiogroup" aria-label="How you pay" className={`grid gap-2 ${cashOk ? "grid-cols-2" : "grid-cols-1"}`}>
              {([["cod", "Cash on delivery", Banknote], ["card", "Pay by card", CreditCard]] as const).filter(([value]) => value === "card" || cashOk).map(([value, label, Icon]) => (
                <button key={value} type="button" role="radio" aria-checked={payment === value} onClick={() => setPayment(value)} className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm ${payment === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-shade-700 bg-shade-900 text-shade-300"}`}>
                  <Icon className="size-4 text-brand-300" /> {label}
                  {value === "card" && prepaid && <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-semibold text-emerald-300">-{prepaid.percent}%</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl bg-shade-900 px-3 py-2.5 text-sm text-shade-200">
              <Banknote className="size-4 text-brand-300" /> Cash on delivery
            </p>
          )}
          {overCash && <p className="rounded-2xl bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Cash on delivery is only for orders up to PKR {(options?.codMax ?? 0).toLocaleString()}. This order is paid by card.</p>}
          {needsRefund && <RefundAccountForm compact initial={refundTo} onSaved={setRefundTo} />}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <Button type="submit" disabled={busy || checking || cardChecking || needsRefund || (!pickup && !spot)} className="h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
            {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            {paysOnline ? `Pay by card · ${money(total + cardFee)}` : advance > 0 ? `Pay advance · ${money(advance + cardFee)}` : `Place order · ${money(total)}`}
          </Button>
        </form>
  );
  if (inline) {
    return (
      <div className="flex justify-start">
        <div className="w-full max-w-md space-y-3 rounded-2xl rounded-bl-md border border-shade-800 bg-shade-900 p-3 text-shade-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-white">Your order details</p>
              {heading}
            </div>
            <button type="button" aria-label="Close checkout" disabled={busy} onClick={onClose} className="text-shade-400 hover:text-white"><X className="size-4" /></button>
          </div>
          {formEl}
        </div>
      </div>
    );
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto border-shade-800 bg-shade-950 text-shade-100">
        <DialogHeader>
          <DialogTitle className="text-base text-white">Checkout</DialogTitle>
          <DialogDescription className="text-sm text-shade-400">{cardOk ? "Pay by card now, or in cash when your order arrives." : shopId ? "You pay in cash when your order arrives." : "Demo store: nothing is charged and nothing is shipped."}</DialogDescription>
        </DialogHeader>
        {formEl}
      </DialogContent>
    </Dialog>
  );
}
