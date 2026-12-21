"use client";

// A group's shared cart: everyone adds their own things, one person orders.
import { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, Minus, Plus, Users, X } from "lucide-react";
import { dialogClass } from "@/components/chats/PickDialog";
import { ThreadAvatar } from "@/components/chats/ThreadAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ChatThreadItem } from "@/data/chats";
import { useUserKey } from "@/hooks/use-user-data";
import { useStoredState } from "@/lib/local-store";
import { getCountry } from "@/lib/country";
import { storeKey, useSession } from "@/lib/session";
import { findProducts, MAX_QTY, money, readRequest, serviceFeeOf, storeApi, type Catalog, type GroupCart, type StoreOrder, type StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";
import { CheckoutSheet, type Delivery, type Fulfilment, type Payment } from "./CheckoutSheet";
import { CommitteePanel } from "./Committee";

const NO_DELIVERY: Delivery = { customerName: "", contact: "", address: "", city: "" };
/** Others add while this is open. */
const REFRESH_MS = 4000;
const sheet = cn(dialogClass, "max-h-[90dvh] max-w-md overflow-y-auto");
const step = "flex size-6 items-center justify-center rounded-full bg-shade-800 text-shade-200 hover:bg-shade-700 disabled:opacity-40";

export function GroupPicker({ open, groups, onPick, onClose }: {
  open: boolean;
  groups: ChatThreadItem[];
  onPick: (thread: ChatThreadItem) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">Group order</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">Order together with one of your groups.</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 overflow-y-auto">
          {groups.length === 0 && <p className="text-sm text-shade-500">You are not in a group yet. Make one from the Chats tab.</p>}
          {groups.map((thread) => (
            <button key={thread.id} type="button" className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-shade-900" onClick={() => onPick(thread)}>
              <ThreadAvatar className="size-8" initials={thread.avatarInitials} image={thread.avatar} />
              <span className="truncate">{thread.title}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function GroupOrder({ thread, canTell, onClose, onTell }: {
  thread: ChatThreadItem;
  /** False while this device cannot send messages. */
  canTell: boolean;
  onClose: () => void;
  /** Sends a message to the group. */
  onTell: (text: string) => void;
}) {
  const userKey = useUserKey();
  const session = useSession();
  const [saved, setDelivery] = useStoredState<Delivery | null>(storeKey(userKey, "store-delivery"), NO_DELIVERY);
  const delivery = saved ?? NO_DELIVERY;
  const [catalog, setCatalog] = useState<Catalog>();
  const [cart, setCart] = useState<GroupCart>();
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [told, setTold] = useState("");
  const [checkout, setCheckout] = useState(false);
  const [tab, setTab] = useState<"cart" | "committee">("cart");
  const path = `groups/${thread.groupId}`;

  const refresh = useCallback(() => storeApi<GroupCart>(`${path}/cart`).then(setCart, (problem: Error) => setError(problem.message)), [path]);
  const loadCatalog = useCallback(() => storeApi<Catalog>("catalog").then(setCatalog, (problem: Error) => setError(problem.message)), []);
  useEffect(() => {
    void loadCatalog();
    void refresh();
    // Back from the Premium payment page: ask whether it went through.
    const back = () => document.visibilityState === "visible" && void storeApi("premium/check", {}).then(() => refresh(), () => undefined);
    document.addEventListener("visibilitychange", back);
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh, loadCatalog]);

  const byId = new Map<number, { id: number; name: string; emoji: string; price: number; stock: number; shop?: string }>(catalog?.products.map((product) => [product.id, product]));
  // Products of any shop: the server says what they are.
  for (const product of cart?.products ?? []) byId.set(product.id, product);
  const lines = (cart?.items ?? []).flatMap((item) => {
    const product = byId.get(item.productId);
    return product ? [{ ...item, product }] : [];
  });
  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
  const trip = cart?.trip ?? null;
  const fee = trip ? trip.deliveryFee : catalog ? (subtotal < catalog.delivery.freeFrom ? catalog.delivery.fee : 0) + serviceFeeOf(catalog.delivery, subtotal) : 0;
  const needsPremium = Boolean(trip?.several) && !cart?.premium;
  const owners = [...new Set(lines.map((line) => line.userId))];
  const isHost = cart?.hostId === cart?.me;

  const nameOf = (userId: number) => {
    if (userId === cart?.me) return "You";
    const member = thread.members?.find((item) => item.userId === userId);
    return member?.name || member?.phone || "Someone who left";
  };
  /** In a message everyone reads, "You" would be wrong. */
  const publicName = (userId: number) => {
    const member = thread.members?.find((item) => item.userId === userId);
    return member?.name || member?.phone || "Member";
  };
  const mine = (productId: number) => cart?.items.find((item) => item.userId === cart.me && item.productId === productId)?.qty ?? 0;

  async function setQty(productId: number, qty: number, userId?: number) {
    setBusy(true);
    setError("");
    try {
      setCart(await storeApi<GroupCart>(`${path}/items`, { productId, qty, ...(userId ? { userId } : {}) }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  async function place(form: Delivery, coupon: string, payment: Payment = "cod", how?: Fulfilment) {
    // MsgMart Store, which this is, always delivers.
    setDelivery({ customerName: form.customerName, contact: form.contact, address: form.address, city: form.city });
    let order: StoreOrder;
    try {
      order = await storeApi<StoreOrder>(`${path}/order`, { ...form, coupon, subtotal, country: getCountry().code, ...(payment === "card" ? { payment } : {}), ...(how?.slot ? { slot: how.slot } : {}) });
    } catch (problem) {
      // A price or the cart may have changed: show it as it is now.
      void loadCatalog();
      void refresh();
      throw problem;
    }
    await refresh();
    setCheckout(false);
    // A cash order with an advance is paid the same way, for the advance only.
    if (payment === "card" || ((order.advance ?? 0) > 0 && !order.paid)) {
      try {
        const result = await storeApi<{ paid: boolean; url?: string }>(`orders/${order.id}/pay`, {});
        if (result.url) window.location.assign(result.url);
      } catch (problem) {
        setError(`${problem instanceof Error ? problem.message : "The card payment could not start."} Your order #${order.id} is saved; open it in the shop chat and tap Pay now.`);
      }
    }
  }

  async function getPremium() {
    setBusy(true);
    try {
      const { url } = await storeApi<{ url: string }>("premium", {});
      window.location.assign(url);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Premium could not start.");
    } finally {
      setBusy(false);
    }
  }

  function tell(key: string, text: string) {
    onTell(text);
    setTold(key);
  }

  const typed = search.trim();
  const request = typed ? readRequest(typed) : null;
  const local: StoreProduct[] = !catalog ? [] : findProducts(catalog.products, request?.kind === "products" ? request.query : {}).slice(0, typed ? 6 : 3);
  // What other shops sell, found by name.
  const [remote, setRemote] = useState<Array<{ id: number; name: string; emoji: string; price: number; stock: number; shop: string }>>([]);
  useEffect(() => {
    if (typed.length < 2) return;
    let stale = false;
    const timer = setTimeout(() => {
      storeApi<{ results: Array<{ id: number; name: string; emoji: string; price: number; stock: number; shop: string; shopId: number }> }>(`search?q=${encodeURIComponent(typed)}`).then(({ results }) => !stale && setRemote(results.filter((item) => item.shopId > 0).slice(0, 6)), () => undefined);
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [typed]);
  const found: Array<{ id: number; name: string; emoji: string; price: number; stock: number; shop?: string }> = [...local, ...(typed.length >= 2 ? remote.filter((item) => !local.some((product) => product.id === item.id)) : [])];

  if (checkout && catalog) {
    return (
      <CheckoutSheet
        subtotal={subtotal}
        deliveryFee={fee}
        coupons={catalog.coupons}
        cardOk
        start={{ ...delivery, contact: delivery.contact || (session?.phoneSet ? session.phone.replace(/\s/g, "") : "") }}
        onClose={() => setCheckout(false)}
        onPlace={place}
      />
    );
  }

  const last = cart?.last;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={sheet}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base text-white">
            <Users className="size-4 text-brand-300" /> {tab === "cart" ? "Group order" : "Committee"} · <span className="truncate">{thread.title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-shade-400">
            {tab === "committee" ? "Everyone puts in the same each month; one member takes it." : !cart?.hostId ? "Add the first item and you will be the one who places the order." : isHost ? "You started this order, so you place it." : `${nameOf(cart.hostId)} started this order and will place it.`}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-1 rounded-full bg-shade-900 p-1" role="tablist" aria-label="Group shopping">
          {(["cart", "committee"] as const).map((value) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={cn("h-8 rounded-full text-xs font-medium", tab === value ? "bg-brand-600 text-white" : "text-shade-400 hover:text-white")}>
              {value === "cart" ? "Shared cart" : "Committee"}
            </button>
          ))}
        </div>

        {tab === "committee" ? (
          <CommitteePanel thread={thread} canTell={canTell} onTell={onTell} />
        ) : !cart || !catalog ? (
          !error && <Loader2 className="mx-auto size-5 animate-spin text-shade-400" aria-label="Loading" />
        ) : (
          <div className="space-y-3">
            {Boolean(cart.unavailable) && (
              <p role="status" className="text-xs text-amber-300">{cart.unavailable === 1 ? "1 item is no longer sold and was left out." : `${cart.unavailable} items are no longer sold and were left out.`}</p>
            )}
            {owners.map((userId) => {
              const own = lines.filter((line) => line.userId === userId);
              return (
                <section key={userId} aria-label={`${nameOf(userId)}'s items`} className="space-y-2 rounded-2xl border border-shade-800 bg-shade-900/60 p-3">
                  <p className="flex justify-between text-xs font-semibold text-brand-200">
                    <span className="truncate">{nameOf(userId)}</span>
                    <span>{money(own.reduce((sum, line) => sum + line.product.price * line.qty, 0))}</span>
                  </p>
                  {own.map((line) => (
                    <div key={line.productId} className="flex items-center gap-2 text-xs text-shade-200">
                      <span aria-hidden>{line.product.emoji}</span>
                      <span className="min-w-0 flex-1 truncate">{line.product.name}</span>
                      {userId === cart.me ? (
                        <>
                          <button type="button" disabled={busy} aria-label={`One less ${line.product.name}`} onClick={() => void setQty(line.productId, line.qty - 1)} className={step}><Minus className="size-3" /></button>
                          <span className="w-4 text-center">{line.qty}</span>
                          <button type="button" disabled={busy || line.qty >= Math.min(MAX_QTY, line.product.stock)} aria-label={`One more ${line.product.name}`} onClick={() => void setQty(line.productId, line.qty + 1)} className={step}><Plus className="size-3" /></button>
                        </>
                      ) : (
                        <>
                          <span>× {line.qty}</span>
                          {isHost && <button type="button" disabled={busy} aria-label={`Remove ${line.product.name}`} onClick={() => void setQty(line.productId, 0, userId)} className={step}><X className="size-3" /></button>}
                        </>
                      )}
                    </div>
                  ))}
                </section>
              );
            })}

            <div className="space-y-2">
              <Input value={search} maxLength={60} onChange={(event) => setSearch(event.target.value)} placeholder="Add your item: earbuds, watch under 10000..." aria-label="Search products to add" className="h-10 border-shade-700 bg-shade-900 text-sm text-white placeholder:text-shade-500" />
              {found.map((product) => (
                <div key={product.id} className="flex items-center gap-2 text-xs">
                  <span aria-hidden>{product.emoji}</span>
                  <span className="min-w-0 flex-1 truncate text-shade-200">{product.name}{product.shop ? <span className="text-shade-500"> · {product.shop}</span> : null}</span>
                  <span className="shrink-0 text-shade-400">{money(product.price)}</span>
                  <Button type="button" variant="outline" size="xs" disabled={busy || !product.stock || mine(product.id) >= Math.min(MAX_QTY, product.stock)} aria-label={`Add ${product.name}`} onClick={() => void setQty(product.id, mine(product.id) + 1)} className="border-brand-500/50 text-brand-200">
                    {!product.stock ? "Sold out" : mine(product.id) ? `Added ${mine(product.id)}` : "Add"}
                  </Button>
                </div>
              ))}
              {typed && !found.length && <p className="text-xs text-shade-500">Nothing matched that.</p>}
            </div>

            {lines.length > 0 && (
              <div className="space-y-2 border-t border-shade-800 pt-3">
                <p className="flex justify-between text-sm font-bold text-white">
                  <span>Total{fee ? ` (+ delivery ${money(fee)})` : " · free delivery"}</span>
                  <span>{money(subtotal + fee)}</span>
                </p>
                {trip?.several && (
                  <p className="rounded-xl bg-sky-500/10 p-2 text-[11px] text-sky-100">One rider collects from {trip.shops.join(", ")} in one trip (the delivery is priced by the kilometre of the whole trip when you place the order). {trip.problem ?? ""}</p>
                )}
                {isHost && needsPremium && !trip?.problem && (
                  <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5">
                    <p className="text-xs font-semibold text-amber-200">Several shops is a Premium feature</p>
                    <p className="text-[11px] text-amber-100/80">The person who places the order needs Premium (PKR 500 a month, by card). Or keep everyone&apos;s items in one shop.</p>
                    <Button type="button" disabled={busy} onClick={() => void getPremium()} className="h-9 w-full rounded-full bg-amber-500 text-black hover:bg-amber-400">Get Premium · PKR 500/month</Button>
                  </div>
                )}
                {!isHost && needsPremium && <p className="text-[11px] text-amber-200">Items from several shops need the person who places the order to have Premium.</p>}
                {isHost && !needsPremium && !trip?.problem && (
                  <Button type="button" onClick={() => setCheckout(true)} className="h-10 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
                    Place group order
                  </Button>
                )}
                {isHost && trip?.problem && <p className="text-xs text-rose-300">{trip.problem}</p>}
              </div>
            )}

            <Button type="button" variant="outline" disabled={!canTell || told === "invite"} onClick={() => tell("invite", "🛒 Group order shuru hai! Upar cart button dabao aur apni cheezein add karo.")} className="h-9 w-full rounded-full border-shade-700 text-xs text-shade-200">
              <Megaphone className="mr-1.5 size-3.5" /> {told === "invite" ? "The group has been told" : "Tell the group"}
            </Button>
            {!canTell && <p className="text-center text-[11px] text-shade-500">Messages cannot be sent from this device right now. The shared cart still works.</p>}

            {last && (
              <section aria-label="Last group order" className="space-y-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                <p className="flex justify-between font-semibold text-white">
                  <span>Last order #{last.id} · <span className="capitalize">{last.status}</span></span>
                  <span>{money(last.total)}</span>
                </p>
                {last.split.map((share) => (
                  <p key={share.userId} className="flex justify-between text-shade-300">
                    <span className="truncate">{nameOf(share.userId)} · {share.items} {share.items === 1 ? "item" : "items"}</span>
                    <span className="font-semibold text-emerald-200">{money(share.amount)}</span>
                  </p>
                ))}
                {last.status !== "cancelled" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={!canTell || told === "split"}
                    onClick={() => tell("split", `🧾 Group order #${last.id}: ${money(last.total)}\n${last.split.map((share) => `• ${publicName(share.userId)}: ${money(share.amount)}`).join("\n")}`)}
                    className="mt-1 w-full border-emerald-500/40 text-emerald-200"
                  >
                    {told === "split" ? "Sent to the group" : "Send the split to the group"}
                  </Button>
                )}
              </section>
            )}
          </div>
        )}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
