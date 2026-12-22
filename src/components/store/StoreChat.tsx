"use client";

// The store as a chat: the buyer asks or taps, the store answers with cards.
import { getCountry } from "@/lib/country";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, BadgeCheck, Crown, Bell, BellPlus, BellRing, Flag, Gift, GitCompare, MessageCircleQuestion, RotateCcw, Search, ShoppingCart, Store, Users, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSyncedList } from "@/hooks/use-synced-list";
import { useNow } from "@/hooks/use-now";
import { useUserKey } from "@/hooks/use-user-data";
import { useStoredState } from "@/lib/local-store";
import { storeKey, useSession } from "@/lib/session";
import { askStore, AssistantRefusal, findProducts, isPastOrder, STATUS_NOTICE, MAX_QTY, money, opensText, readRequest, shopStanding, storeApi, type AssistantAnswer, type CartItem, type Catalog, type ProductQuery, type Request, type StoreOrder, type StoreProduct } from "@/lib/store";
import { askToNotify } from "@/lib/notify";
import { registerPush } from "@/lib/push";
import { nowTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CartCard, totalsOf, type CartLine } from "./CartCard";
import { MultiShopCart } from "./MultiShopCart";
import { CheckoutSheet, type Delivery, type Fulfilment, type Payment } from "./CheckoutSheet";
import { OrderTracker } from "./OrderTracker";
import { ReportDialog } from "@/components/ReportDialog";
import { AskSeller } from "./AskSeller";
import { InviteFriends } from "./InviteFriends";
import { SearchAll } from "./SearchAll";
import { ProductDialog } from "./ProductDialog";
import { ProductResults, type Shop } from "./ProductResults";
import { Composer } from "./Composer";
import { HeaderMenu } from "./HeaderMenu";
import { RationList } from "./RationList";
import { CompareBar, CompareDialog, MAX_COMPARE } from "./Compare";
import { useChatActions } from "@/components/chats/ChatActionsContext";
import { Banner, CategoryGrid } from "./Welcome";
import { AssistantBadge, AssistantText, CouponCards } from "./AssistantText";

type View = { kind: "categories" } | { kind: "coupons" } | { kind: "products"; query: ProductQuery } | { kind: "cart" } | { kind: "orders" } | { kind: "saved" } | { kind: "order"; orderId: number } | { kind: "list"; text: string };

interface Entry {
  id: string;
  from: "me" | "store";
  text: string;
  at: string;
  view?: View;
  /** What the store assistant offered to do; shown as buttons on its newest answer. */
  offer?: Offer;
}

type Offer = Pick<AssistantAnswer, "addToCart" | "compareIds" | "cancelOrderId" | "notifyIds" | "quickReplies">;

const NO_ENTRIES: Entry[] = [];
const NO_CART: CartItem[] = [];
const NO_SAVED: Array<{ id: string }> = [];
const NO_DELIVERY: Delivery = { customerName: "", contact: "", address: "", city: "" };
const MAX_ENTRIES = 30;

/** The status each order had when the buyer last saw it, so a change can be told once. */
const seenKey = (userKey: string) => storeKey(userKey, "store-order-seen");
function readSeen(userKey: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(seenKey(userKey)) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
function markSeen(userKey: string, orders: Array<Pick<StoreOrder, "id" | "status">>) {
  const seen = readSeen(userKey);
  for (const order of orders) seen[order.id] = order.status;
  localStorage.setItem(seenKey(userKey), JSON.stringify(seen));
}
const REFRESH_MS = 30_000;

/** Where the page clears this chat from. */
/** Each seller's shop keeps its own conversation; MsgMart Store keeps the old key. */
export const storeChatKey = (userKey: string, shopId = 0) => storeKey(userKey, shopId ? `store-chat-${shopId}` : "store-chat");

export function StoreChat({ className, onBack, onReset, onGroupOrder, shopId = 0 }: {
  className?: string;
  onBack: () => void;
  onReset: () => void;
  onGroupOrder: () => void;
  /** A seller's shop; 0 for MsgMart Store. */
  shopId?: number;
}) {
  const userKey = useUserKey();
  const { forward } = useChatActions();
  const [compared, setCompared] = useState<number[]>([]);
  const [comparing, setComparing] = useState(false);
  const session = useSession();
  const [entries, setEntries] = useStoredState<Entry[]>(storeChatKey(userKey, shopId), NO_ENTRIES);
  const [saved, setDelivery] = useStoredState<Delivery | null>(storeKey(userKey, "store-delivery"), NO_DELIVERY);
  const delivery = saved ?? NO_DELIVERY;
  const { items: cart, setItems: setCart } = useSyncedList<CartItem>("store-cart", NO_CART);
  const { items: savedItems, setItems: setSavedItems } = useSyncedList<{ id: string }>("store-favs", NO_SAVED);
  const [catalog, setCatalog] = useState<Catalog>();
  /** An older answer the buyer opened again. */
  const [reopened, setReopened] = useState("");
  const [away, setAway] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const [orders, setOrders] = useState<StoreOrder[]>();
  const [error, setError] = useState("");
  const [opened, setOpened] = useState<{ product: StoreProduct; start?: "reviews" } | null>(null);
  const [checkout, setCheckout] = useState(false);
  /** The checkout card sits in the chat; it is brought into view when it opens. */
  const checkoutBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (checkout) window.setTimeout(() => checkoutBox.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }, [checkout]);
  /** A coupon chosen from the chat, tried when checkout opens. */
  const [checkoutCode, setCheckoutCode] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  /** A seller's shop: the buyer follows it, and replies from it not read yet. */
  const [following, setFollowing] = useState(false);
  const [unread, setUnread] = useState(0);
  const [asking, setAsking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (!shopId) return;
    const check = () => {
      storeApi<number[]>("shops/following").then((ids) => setFollowing(ids.includes(shopId)), () => undefined);
      storeApi<Record<string, number>>("shops/unread").then((counts) => setUnread(counts[shopId] ?? 0), () => undefined);
    };
    check();
    const timer = window.setInterval(check, 30_000);
    return () => window.clearInterval(timer);
  }, [shopId]);
  const markRead = useCallback(() => {
    setUnread(0);
    // The chat list drops its badge too.
    window.dispatchEvent(new Event("msgmart:shop-read"));
  }, []);
  /** The store assistant is writing an answer. */
  const [thinking, setThinking] = useState(false);
  const now = useNow();
  const [showPast, setShowPast] = useState(false);
  const [openPast, setOpenPast] = useState(0);
  /** The assistant's answer so far, while it is being written. */
  const [live, setLive] = useState("");
  /** Sold-out products this buyer waits for. */
  const [watching, setWatching] = useState<number[]>([]);
  const [cancelling, setCancelling] = useState<StoreOrder | null>(null);

  const load = useCallback(
    () =>
      Promise.all([storeApi<Catalog>(shopId ? `catalog?shop=${shopId}` : "catalog"), storeApi<{ orders: StoreOrder[] }>("orders")]).then(
        ([next, all]) => {
          // Each shop's chat shows only the orders from that shop.
          const mine = { orders: all.orders.filter((order) => (order.shopId ?? 0) === shopId) };
          // Buyers are not shown a category with nothing in it.
          setCatalog({ ...next, categories: next.categories.filter((category) => next.products.some((product) => product.categoryId === category.id)) });
          setOrders(mine.orders);
          setError("");
          // An order the staff moved on since the buyer last looked gets a line in the chat.
          const seen = readSeen(userKey);
          const told = mine.orders.filter((order) => seen[order.id] && seen[order.id] !== order.status && STATUS_NOTICE[order.status]);
          markSeen(userKey, mine.orders);
          if (told.length) {
            setEntries((prev) =>
              [...prev, ...told.reverse().map((order): Entry => ({ id: crypto.randomUUID(), from: "store", text: STATUS_NOTICE[order.status]!(order.id), at: nowTime(), view: { kind: "order", orderId: order.id } }))].slice(-MAX_ENTRIES)
            );
          }
        },
        (problem: Error) => setError(problem.message)
      ),
    [userKey, setEntries, shopId]
  );
  const signedIn = Boolean(session?.accessToken);
  useEffect(() => {
    if (!signedIn) return;
    void load();
    storeApi<{ ids: number[] }>("restock").then(({ ids }) => setWatching(ids), () => undefined);
  }, [signedIn, load]);

  // The store's staff change prices and move orders on, so look again on coming
  // back to the app, and now and then while an order is on its way.
  // A reported problem still waiting for the store's answer counts too.
  const onTheWay = Boolean(orders?.some((order) => (order.status !== "delivered" && order.status !== "cancelled") || order.returnRequest?.state === "open"));
  useEffect(() => {
    if (!signedIn) return;
    const look = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    const timer = onTheWay ? window.setInterval(look, REFRESH_MS) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
      window.clearInterval(timer);
    };
  }, [signedIn, onTheWay, load]);

  // A new answer is shown from its question down, so a long list starts at the top.
  const toLatest = useCallback((behavior: ScrollBehavior = "smooth") => {
    const box = scroller.current;
    const turns = box?.querySelectorAll<HTMLElement>("[data-turn]");
    const turn = turns?.[turns.length - 1];
    if (box && turn) box.scrollTo({ top: box.scrollTop + turn.getBoundingClientRect().top - box.getBoundingClientRect().top - 8, behavior });
  }, []);
  const newest = entries.at(-1)?.id;
  const loaded = Boolean(catalog);
  useEffect(() => {
    if (loaded) toLatest("auto");
  }, [newest, loaded, toLatest]);

  const say = (...added: Array<Omit<Entry, "id" | "at">>) =>
    setEntries((prev) => [...prev, ...added.map((entry) => ({ ...entry, id: crypto.randomUUID(), at: nowTime() }))].slice(-MAX_ENTRIES));

  const products = catalog?.products ?? [];
  const byId = new Map(products.map((product) => [product.id, product]));
  // Products taken off the shelf drop out of the cart on their own.
  const lines: CartLine[] = cart.flatMap(({ id, qty }) => {
    const cut = id.indexOf(":");
    const product = byId.get(Number(cut < 0 ? id : id.slice(0, cut)));
    const variant = cut < 0 ? undefined : id.slice(cut + 1);
    // A size the seller no longer sells is picked again.
    if (product && variant && !product.variants?.some((item) => item.label === variant)) return [{ product, qty, key: id }];
    return product ? [{ product, qty, key: id, variant }] : [];
  });
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  /** Cart items that belong to other shops: they can be ordered together in one trip (Premium). */
  const elsewhere = cart.length - lines.length;
  const [multi, setMulti] = useState(false);
  /** A cart line is keyed by the product's id, with ":" and the size once one is picked. */
  const isOf = (key: string, id: number | string) => key.split(":")[0] === String(id).split(":")[0];
  const inCart = (id: number) => cart.reduce((sum, item) => sum + (isOf(item.id, id) ? item.qty : 0), 0);

  const setQty = (id: number | string, qty: number) =>
    setCart((prev) => {
      const key = String(id);
      if (qty < 1) return prev.filter((item) => item.id !== key);
      // The limit is per product, however many sizes of it are in the cart.
      const others = prev.reduce((sum, item) => sum + (item.id !== key && isOf(item.id, key) ? item.qty : 0), 0);
      if (others >= MAX_QTY) return prev;
      const next = { id: key, qty: Math.min(qty, MAX_QTY - others) };
      return prev.some((item) => item.id === key) ? prev.map((item) => (item.id === key ? next : item)) : [...prev, next];
    });
  /** Picks a size for a cart line; the same size already in the cart is joined to it. */
  const setVariant = (key: string, variant: string) =>
    setCart((prev) => {
      const old = prev.find((item) => item.id === key);
      if (!old) return prev;
      const next = `${key.split(":")[0]}:${variant}`;
      const same = prev.find((item) => item.id === next && item !== old);
      const rest = prev.filter((item) => item !== old && item !== same);
      return [...rest, { id: next, qty: Math.min(MAX_QTY, old.qty + (same?.qty ?? 0)) }];
    });
  /** From a product's card, which counts all its sizes together: the last line picked changes. */
  const setTotal = (id: number, total: number) => {
    const own = cart.filter((item) => isOf(item.id, id));
    const last = own.at(-1);
    if (!last) return setQty(id, total);
    setQty(last.id, last.qty + total - inCart(id));
  };
  const add = (product: StoreProduct, qty: number) => setTotal(product.id, Math.min(inCart(product.id) + qty, product.stock));
  /** "Buy now" on a product the seller offered in the chat: into the cart, then straight to checkout. */
  const buyFromChat = (productId: number) => {
    const product = (catalog?.products ?? []).find((item) => item.id === productId);
    setAsking(false);
    if (!product || product.stock < 1) return;
    if (!inCart(product.id)) add(product, 1);
    setCheckout(true);
  };
  const savedIds = savedItems.map((item) => Number(item.id));
  const shop: Shop = {
    inCart,
    setQty: setTotal,
    isSaved: (id) => savedIds.includes(id),
    toggleSaved: (id) =>
      setSavedItems((prev) => (prev.some((item) => item.id === String(id)) ? prev.filter((item) => item.id !== String(id)) : [...prev, { id: String(id) }])),
    open: (product) => setOpened({ product }),
    isCompared: (id) => compared.includes(id),
    // A fourth pick replaces the oldest one.
    toggleCompare: (id) => setCompared((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(-MAX_COMPARE))),
  };
  const comparedProducts = compared.flatMap((id) => byId.get(id) ?? []);
  /** Sends the product to a person or group, who see it as an ordinary message. */
  function share(product: StoreProduct) {
    setOpened(null);
    const text = `🛍️ MsgMart Store\n${product.emoji} ${product.name}\n${money(product.price)}${product.oldPrice ? ` (was ${money(product.oldPrice)})` : ""} · ★ ${product.rating.toFixed(1)}\n${product.specs.join(" · ")}\nKya khayal hai?`;
    forward({ id: crypto.randomUUID(), sender: "buyer", text, timestamp: nowTime() });
  }
  const rate = (productId: number) => {
    const product = byId.get(productId);
    if (product) setOpened({ product, start: "reviews" });
  };

  /** What the store says above a card it shows. */
  function answerFor(view: View) {
    let answer = "";
    const some = (count: number) => `${count} ${count === 1 ? "product" : "products"}`;
    if (view.kind === "categories") answer = "Pick a category:";
    else if (view.kind === "coupons") answer = catalog?.coupons.length ? "Coupons you can use now:" : "No coupons right now.";
    else if (view.kind === "cart") answer = count ? "Here is your cart:" : "Your cart is waiting for its first item.";
    else if (view.kind === "orders") answer = orders?.length ? "Your orders, newest first:" : "You have not ordered anything yet.";
    else if (view.kind === "saved") answer = savedIds.length ? "Your saved items:" : "Nothing saved yet. Tap the heart on any product.";
    else if (view.kind === "list") answer = view.text ? "Here is what I understood. Check the quantities:" : "Say or type everything at once, like: 2 kilo cheeni, 10 kilo aata aur ek tel.";
    else if (view.kind === "products") {
      const found = findProducts(products, view.query).length;
      const onlyDeals = view.query.deals && !view.query.category && !view.query.terms && !view.query.max && !view.query.ids;
      answer = found ? `${some(found)} for you:` : onlyDeals ? "No deals right now. Check back soon." : "Nothing matched that. Try a category, or another word.";
    }
    return answer;
  }

  /** The buyer's line, then the store's answer to it. */
  function ask(line: string, view: View) {
    if (view.kind === "orders") void load();
    setReopened("");
    say({ from: "me", text: line }, { from: "store", text: answerFor(view), view });
  }

  /**
   * A typed question (or a photo) goes to the store assistant, which knows the
   * products, deals, coupons, the cart and the buyer's orders, and answers in their
   * language as it writes. If it cannot be reached, the store searches the words
   * itself as before.
   */
  async function askAssistant(line: string, image?: string) {
    setReopened("");
    say({ from: "me", text: image ? `📷 ${line || "Photo"}` : line });
    setThinking(true);
    setLive("");
    const history = entries.slice(-6).map(({ from, text }) => ({ from, text: text.slice(0, 600) }));
    try {
      const { reply, productIds, action, ...offer } = await askStore(
        { text: line, image, history, cart: lines.map(({ product, qty }) => ({ productId: product.id, qty })), ...(shopId ? { shopId } : {}) },
        setLive
      );
      const view: View | undefined =
        // Offering to add something comes first; the cart shows once they tap.
        action === "coupons"
          ? { kind: "coupons" }
          : (action === "cart" && !offer.addToCart.length) || action === "orders" || action === "saved" || action === "categories"
          ? { kind: action }
          : productIds.length
            ? { kind: "products", query: { ids: productIds, sort: "picked" } }
            : action === "deals"
              ? { kind: "products", query: { deals: true } }
              : undefined;
      if (view?.kind === "orders" || offer.cancelOrderId) void load();
      say({ from: "store", text: reply, view, offer });
    } catch (problem) {
      if (image || problem instanceof AssistantRefusal) say({ from: "store", text: problem instanceof Error ? problem.message : "That photo could not be searched." });
      else {
        const view = readRequest(line);
        say({ from: "store", text: answerFor(view), view });
      }
    } finally {
      setThinking(false);
      setLive("");
    }
  }

  /** The buyer tapped "tell me when it is back". */
  async function follow(on: boolean) {
    try {
      await storeApi(`shops/${shopId}/follow`, { on }, "PUT");
      setFollowing(on);
    } catch (problem) {
      say({ from: "store", text: problem instanceof Error ? problem.message : "That did not work. Try again." });
      return;
    }
    if (!on) return say({ from: "store", text: `You unfollowed ${catalog?.shop?.name ?? "this shop"}.` });
    const allowed = (await askToNotify()) === "granted" && (await registerPush().catch(() => false));
    say({ from: "store", text: allowed ? `You follow ${catalog?.shop?.name ?? "this shop"}: you will hear about its new products and deals.` : `Following. Turn on notifications for MsgMart to hear about new products and deals.` });
  }

  async function watch(product: StoreProduct, on: boolean) {
    try {
      setWatching((await storeApi<{ ids: number[] }>(`products/${product.id}/restock`, { on })).ids);
    } catch (problem) {
      say({ from: "store", text: problem instanceof Error ? problem.message : "That did not work. Try again." });
      return;
    }
    if (!on) return say({ from: "store", text: `OK, no alert for ${product.name}.` });
    // The alert comes as a push, so the device must be allowed to get one.
    const allowed = (await askToNotify()) === "granted" && (await registerPush().catch(() => false));
    say({ from: "store", text: allowed ? `Done. We will notify you when ${product.name} is back in stock.` : `Saved. Turn on notifications for MsgMart to hear when ${product.name} is back.` });
  }

  /** The buttons under the assistant's newest answer. Nothing happens until one is tapped. */
  function offerButtons(offer: Offer) {
    const adding = offer.addToCart.flatMap(({ productId, qty }) => {
      const product = byId.get(productId);
      return product?.stock ? [{ product, qty }] : [];
    });
    const comparing = offer.compareIds.flatMap((id) => byId.get(id) ?? []);
    const order = orders?.find((item) => item.id === offer.cancelOrderId && (item.status === "placed" || item.status === "packed"));
    const waiting = offer.notifyIds.flatMap((id) => byId.get(id) ?? []);
    const chip = "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs";
    if (!adding.length && comparing.length < 2 && !order && !waiting.length && !offer.quickReplies.length) return null;
    return (
      <div className="flex max-w-2xl flex-wrap gap-1.5">
        {adding.length > 0 && (
          <button
            type="button"
            onClick={() => {
              for (const { product, qty } of adding) add(product, qty);
              say({ from: "store", text: "Added to your cart:", view: { kind: "cart" } });
            }}
            className={cn(chip, "border-brand-500/60 bg-brand-600 font-semibold text-white hover:bg-brand-500")}
          >
            <ShoppingCart className="size-3.5" />
            {adding.length === 1 ? `Add ${adding[0].qty > 1 ? `${adding[0].qty} × ` : ""}${adding[0].product.name}` : `Add ${adding.length} items`} · {money(adding.reduce((sum, { product, qty }) => sum + product.price * qty, 0))}
          </button>
        )}
        {comparing.length >= 2 && (
          <button
            type="button"
            onClick={() => {
              setCompared(comparing.map((product) => product.id));
              setComparing(true);
            }}
            className={cn(chip, "border-brand-500/50 bg-brand-500/15 text-brand-100 hover:bg-brand-500/25")}
          >
            <GitCompare className="size-3.5" /> Compare side by side
          </button>
        )}
        {order && (
          <button type="button" onClick={() => setCancelling(order)} className={cn(chip, "border-rose-500/50 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20")}>
            <XCircle className="size-3.5" /> Cancel order #{order.id}
          </button>
        )}
        {waiting.map((product) => {
          const on = watching.includes(product.id);
          return (
            <button key={product.id} type="button" disabled={product.stock > 0} onClick={() => void watch(product, !on)} className={cn(chip, on ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200" : "border-amber-500/50 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20")}>
              {on ? <BellRing className="size-3.5" /> : <Bell className="size-3.5" />}
              {product.stock > 0 ? `${product.name} is back` : on ? `Alert on: ${product.name}` : `Tell me when ${product.name} is back`}
            </button>
          );
        })}
        {offer.quickReplies.map((reply) => (
          <button key={reply} type="button" disabled={thinking} onClick={() => void askAssistant(reply)} className={cn(chip, "border-shade-700 bg-shade-950/70 text-shade-200 hover:border-brand-500/60 hover:text-white")}>
            {reply}
          </button>
        ))}
      </div>
    );
  }
  const askRequest = (line: string, request: Request) => ask(line, request);

  async function place(form: Delivery, coupon: string, payment: Payment = "cod", how?: Fulfilment) {
    const pickup = how?.fulfilment === "pickup";
    // Only the address is remembered for the next order; the place is for this one. A pickup keeps the old address.
    setDelivery({ customerName: form.customerName, contact: form.contact, address: pickup ? delivery.address : form.address, city: pickup ? delivery.city : form.city });
    let order: StoreOrder;
    try {
      // The subtotal on screen, so a price changed since then is not charged unseen.
      order = await storeApi<StoreOrder>("orders", { ...form, coupon, country: getCountry().code, ...(payment === "card" ? { payment } : {}), ...(pickup ? { fulfilment: "pickup" } : {}), ...(how?.slot ? { slot: how.slot } : {}), ...(how?.vehicle === "car" ? { vehicle: "car" } : {}), subtotal: totalsOf(lines, catalog!.delivery).subtotal, items: lines.map(({ product, qty, variant }) => ({ productId: product.id, qty, ...(variant ? { variant } : {}) })) });
    } catch (problem) {
      // Stock may have changed under the cart.
      void load();
      throw problem;
    }
    // Only what was ordered leaves the cart: things from other shops stay in it.
    const ordered = new Set(lines.map(({ key }) => key));
    setCart((prev) => prev.filter((item) => !ordered.has(item.id)));
    setOrders((prev) => [order, ...(prev ?? [])]);
    setCheckout(false);
    setCheckoutCode("");
    const advance = order.advance ?? 0;
    const when = order.holdUntil ? ` The shop is closed now, so it starts on it at ${new Date(order.holdUntil).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}.` : "";
    const next = advance > 0 && !order.paid ? ` Pay the ${money(advance)} advance by card and the shop sends it; the rest is cash at the door.` : "";
    say({ from: "store", text: `Thank you, ${order.customerName}. Your order #${order.id} is placed.${when}${next}`, view: { kind: "order", orderId: order.id } });
    void load();
    if (payment === "card" || (advance > 0 && !order.paid)) await payByCard(order.id);
  }

  /** Sends the buyer to the card payment page; they come back to /pay-return. */
  async function payByCard(orderId: number) {
    say({ from: "store", text: "Opening the secure payment page…" });
    try {
      const result = await storeApi<{ paid: boolean; url?: string }>(`orders/${orderId}/pay`, {});
      if (result.url) window.location.assign(result.url);
    } catch (problem) {
      say({ from: "store", text: `${problem instanceof Error ? problem.message : "The card payment could not start."} Your order #${orderId} is saved; tap Pay now on it to try again.` });
    }
  }

  async function cancel(order: StoreOrder) {
    try {
      await storeApi(`orders/${order.id}/cancel`, {});
      // The buyer did this, so the chat need not tell them again.
      markSeen(userKey, [{ id: order.id, status: "cancelled" }]);
      say({ from: "store", text: `Order #${order.id} is cancelled.` });
    } catch (problem) {
      say({ from: "store", text: problem instanceof Error ? problem.message : "The order could not be cancelled." });
    }
    void load();
  }

  function again(order: StoreOrder) {
    for (const line of order.lines) {
      const product = byId.get(line.productId);
      if (product?.stock) add(product, line.qty);
    }
    say({ from: "store", text: "Added what is still in stock to your cart:", view: { kind: "cart" } });
  }

  const categories = catalog && (
    <CategoryGrid catalog={catalog} onPick={(category) => ask(category.name, { kind: "products", query: { category: category.id } })} />
  );

  // Only the newest cart is shown; older ones would just repeat it.
  const lastCart = entries.findLast((entry) => entry.view?.kind === "cart")?.id;
  const lastAnswer = entries.findLast((entry) => entry.view)?.id;

  function cards({ id, view }: { id: string; view: View }) {
    if (!catalog || (view.kind === "cart" && (id !== lastCart || (!lines.length && !elsewhere)))) return null;
    if (view.kind === "cart") {
      return (
        <div className="space-y-2">
          {lines.length > 0 && <CartCard lines={lines} delivery={catalog.delivery} onQty={setQty} onVariant={setVariant} onCheckout={() => setCheckout(true)} />}
          {elsewhere > 0 && !multi && (
            <button type="button" onClick={() => setMulti(true)} className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-brand-500/40 bg-brand-500/10 px-3 py-2.5 text-left text-xs text-brand-100">
              <ShoppingCart className="size-4 shrink-0" />
              <span><b>{lines.length ? "Order everything together" : "Your cart has items from other shops"}</b><br />One rider collects from every shop in one trip · Premium</span>
            </button>
          )}
          {multi && (
            <MultiShopCart
              cart={cart}
              setCart={setCart}
              start={{ ...delivery, contact: delivery.contact || (session?.phoneSet ? session.phone.replace(/\s/g, "") : "") }}
              onClose={() => setMulti(false)}
              onOrdered={(order, keys) => {
                const gone = new Set(keys);
                setCart((prev) => prev.filter((item) => !gone.has(item.id)));
                setOrders((prev) => [order, ...(prev ?? [])]);
                setMulti(false);
                const ids = order.bundleIds?.length ? order.bundleIds.map((id) => `#${id}`).join(", ") : `#${order.id}`;
                say({ from: "store", text: `Thank you, ${order.customerName}. Your orders ${ids} are placed. One rider will collect them from all the shops and bring them to you.`, view: { kind: "order", orderId: order.id } });
                void load();
              }}
            />
          )}
        </div>
      );
    }
    if (view.kind === "order") return orders?.filter((order) => order.id === view.orderId).map((order) => <OrderTracker key={order.id} order={order} onCancel={cancel} onAgain={again} onRate={rate} />);
    if (view.kind === "list" && !view.text) return null;
    // Older lists fold away, so the chat stays short.
    if (id !== lastAnswer && id !== reopened) {
      return (
        <button type="button" onClick={() => setReopened(id)} className="rounded-full border border-shade-800 bg-shade-900/70 px-3 py-1 text-[11px] text-shade-400 hover:text-white">
          Show again
        </button>
      );
    }
    if (view.kind === "categories") return categories;
    if (view.kind === "coupons") {
      return (
        <CouponCards
          coupons={catalog.coupons}
          onUse={
            lines.length
              ? (code) => {
                  setCheckoutCode(code);
                  setCheckout(true);
                }
              : undefined
          }
        />
      );
    }
    if (view.kind === "list") {
      return (
        <RationList
          key={id}
          text={view.text}
          products={products}
          onAdd={(found) => {
            for (const { product, qty } of found) add(product, qty);
            say({ from: "store", text: "Added to your cart:", view: { kind: "cart" } });
          }}
        />
      );
    }
    if (view.kind === "products") return <ProductResults products={products} query={view.query} shop={shop} />;
    if (view.kind === "saved") return <ProductResults products={products} query={{ ids: savedIds }} shop={shop} />;
    if (!orders) return null;
    // Delivered and cancelled orders step aside after a few hours; they stay one tap away for reports and reorders.
    const recent = orders.filter((order) => !isPastOrder(order, now));
    const past = orders.filter((order) => isPastOrder(order, now));
    return (
      <div className="space-y-3">
        {recent.slice(0, 5).map((order) => <OrderTracker key={order.id} order={order} onCancel={cancel} onAgain={again} onRate={rate} />)}
        {!recent.length && past.length > 0 && <p className="text-xs text-shade-400">Nothing on its way right now.</p>}
        {past.length > 0 && (
          <div className="max-w-md rounded-2xl border border-shade-800 bg-shade-900/70">
            <button type="button" aria-expanded={showPast} onClick={() => setShowPast((prev) => !prev)} className="flex w-full items-center justify-between px-4 py-2.5 text-xs text-shade-300 hover:text-white">
              <span>Past orders ({past.length})</span>
              <span aria-hidden>{showPast ? "▲" : "▼"}</span>
            </button>
            {showPast && (
              <ul className="space-y-2 border-t border-shade-800 p-2">
                {past.slice(0, 20).map((order) =>
                  openPast === order.id ? (
                    <li key={order.id}>
                      <OrderTracker order={order} onCancel={cancel} onAgain={again} onRate={rate} />
                      <button type="button" onClick={() => setOpenPast(0)} className="mt-1 w-full text-center text-[11px] text-shade-500 hover:text-white">Close</button>
                    </li>
                  ) : (
                    <li key={order.id}>
                      <button type="button" onClick={() => setOpenPast(order.id)} className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left text-xs hover:bg-shade-800">
                        <span className="min-w-0 truncate text-shade-200">
                          #{order.id} · {order.lines.map((line) => line.name).join(", ")}
                        </span>
                        <span className={cn("shrink-0", order.status === "cancelled" ? "text-rose-300" : "text-emerald-300")}>
                          {order.status === "cancelled" ? "Cancelled" : "Delivered"} · {money(order.total)}
                        </span>
                      </button>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }

  const codes = catalog?.coupons.map((coupon) => coupon.code) ?? [];
  const bubble = (entry: Pick<Entry, "from" | "text" | "at"> & { assistant?: boolean }) => (
    <div className={cn("flex", entry.from === "me" ? "justify-end" : "justify-start")}>
      {entry.assistant ? (
        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-brand-500/25 bg-gradient-to-br from-shade-900 to-brand-950/60 px-3.5 py-2.5 text-sm leading-relaxed break-words text-shade-100 shadow-sm">
          <AssistantBadge />
          <p className="whitespace-pre-line">
            <AssistantText text={entry.text} codes={codes} />
            {entry.at && <span className="ml-2 text-[10px] opacity-60">{entry.at}</span>}
          </p>
        </div>
      ) : (
        <p className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm break-words", entry.from === "me" ? "rounded-br-md bg-gradient-to-br from-brand-600 to-brand-700 text-white" : "rounded-bl-md border border-shade-800 bg-shade-900 text-shade-100")}>
          {entry.text}
          {entry.at && <span className="ml-2 text-[10px] opacity-60">{entry.at}</span>}
        </p>
      )}
    </div>
  );

  return (
    <section data-area="store" className={cn("relative min-w-0 flex-1 flex-col overflow-hidden chat-wallpaper", className)}>
      <header className="flex h-16 shrink-0 items-center gap-1.5 border-b border-shade-800/80 bg-shade-900/95 px-2 sm:gap-3 sm:px-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Back to chats" onClick={onBack} className="size-9 rounded-full text-shade-300 md:hidden">
          <ArrowLeft className="size-5" />
        </Button>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-brand-500/40 bg-brand-500/15 text-brand-300">
          {catalog?.shop ? <span className="text-lg">{catalog.shop.emoji}</span> : <Store className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1 text-sm font-semibold text-white">
            <span className="truncate">{catalog?.shop ? catalog.shop.name : "MsgMart Store"}</span>
            {catalog?.shop?.verified && <BadgeCheck className="size-4 shrink-0 text-sky-400" aria-label="Verified seller" />}
            {catalog?.shop?.premium && <Crown className="size-4 shrink-0 text-amber-300" aria-label="Premium shop" />}
          </h3>
          <p className="line-clamp-2 text-[11px] leading-tight text-shade-400 sm:text-xs">
            {catalog?.shop
              ? [catalog.shop.open === false ? `Closed · ${opensText(catalog.shop.opensAt)}` : "", shopStanding(catalog.shop), catalog.shop.reviewCount ? `★ ${catalog.shop.rating} (${catalog.shop.reviewCount})` : "", catalog.shop.verified ? "Verified seller" : "A seller on MsgMart", catalog.shop.city].filter(Boolean).join(" · ")
              : "Our own shop · demo products"}
          </p>
        </div>
        {shopId > 0 && (
          <Button type="button" variant="ghost" size="icon" aria-label="Ask the seller" title="Ask the seller" onClick={() => setAsking(true)} className="relative size-9 rounded-full text-shade-300 hover:bg-shade-800">
            <MessageCircleQuestion className="size-5" />
            {unread > 0 && <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" aria-label={`Cart, ${count} items`} disabled={!catalog} onClick={() => ask("My cart", { kind: "cart" })} className="relative size-9 rounded-full text-shade-300 hover:bg-shade-800">
          <ShoppingCart className="size-5" />
          {count > 0 && <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-shade-950">{count}</span>}
        </Button>
        <HeaderMenu
          items={[
            { label: "Search all shops", icon: Search, onSelect: () => setSearching(true) },
            { label: "Invite friends", icon: Gift, onSelect: () => setInviting(true) },
            ...(shopId
              ? [
                  { label: following ? "Unfollow shop" : "Follow shop", icon: following ? BellRing : BellPlus, onSelect: () => void follow(!following) },
                  { label: "Report shop", icon: Flag, onSelect: () => setReporting(true) },
                ]
              : [{ label: "Group order", icon: Users, onSelect: onGroupOrder }]),
            { label: "Reset chat", icon: RotateCcw, onSelect: () => setConfirmReset(true) },
          ]}
        />
      </header>

      <div
        ref={scroller}
        onScroll={(event) => {
          const box = event.currentTarget;
          setAway(box.scrollHeight - box.scrollTop - box.clientHeight > 600);
        }}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 [scrollbar-color:var(--color-shade-700)_transparent] [scrollbar-width:thin] sm:p-4"
        aria-live="polite"
      >
        {bubble({ from: "store", at: "", text: `Assalam o alaikum! Welcome${catalog?.shop ? ` to ${catalog.shop.name}` : ""}. Ask me anything about the store, in English or Urdu, pick a category, or type / for shortcuts.` })}
        {catalog?.shop?.open === false && bubble({ from: "store", at: "", text: `We are closed right now. ${opensText(catalog.shop.opensAt)}. You can still order: we get it and send it once we open.` })}
        {catalog?.shop?.pickupAddress && bubble({ from: "store", at: "", text: `You can also pick up your order yourself from ${catalog.shop.pickupAddress}, with no delivery charge. Choose Pick up at checkout.` })}
        {catalog && <Banner catalog={catalog} onDeals={() => ask("Today's deals", { kind: "products", query: { deals: true } })} />}
        {categories}
        {!catalog && !error && (
          <div className="grid max-w-2xl grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Opening the store">
            {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-24 rounded-2xl bg-shade-800" />)}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 text-sm text-rose-300" role="alert">
            {error}
            <Button type="button" variant="outline" size="xs" onClick={() => void load()}>Try again</Button>
          </div>
        )}
        {entries.map((entry, index) => (
          // A turn begins with the buyer's line, or with a message the store sent by itself.
          <div key={entry.id} data-turn={entry.from === "me" || entries[index - 1]?.from !== "me" ? "" : undefined} className="space-y-2">
            {/* A cart that has since been ordered or emptied says so. */}
            {bubble(catalog && entry.view?.kind === "cart" && entry.from === "store" && !entry.offer && !lines.length && !elsewhere ? { ...entry, text: "Your cart is empty now." } : { ...entry, assistant: Boolean(entry.offer) })}
            {entry.view && cards({ id: entry.id, view: entry.view })}
            {entry.offer && index === entries.length - 1 && !thinking && offerButtons(entry.offer)}
          </div>
        ))}
        <div ref={checkoutBox}>
        {checkout && catalog && lines.length > 0 && (
          <CheckoutSheet
            inline
            subtotal={totalsOf(lines, catalog.delivery).subtotal}
            deliveryFee={totalsOf(lines, catalog.delivery).fee}
            coupons={catalog.coupons}
            startCode={checkoutCode || undefined}
            shopId={shopId || undefined}
            cardOk
            start={{ ...delivery, contact: delivery.contact || (session?.phoneSet ? session.phone.replace(/\s/g, "") : "") }}
            onClose={() => {
              setCheckout(false);
              setCheckoutCode("");
            }}
            onPlace={place}
          />
        )}
        </div>
        {thinking && live && bubble({ from: "store", text: live, at: "", assistant: true })}
        {thinking && !live && (
          <div className="flex justify-start" role="status" aria-label="The store is typing">
            <p className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-shade-800 bg-shade-900 px-3.5 py-3">
              {[0, 150, 300].map((delay) => <span key={delay} className="size-1.5 animate-bounce rounded-full bg-shade-400" style={{ animationDelay: `${delay}ms` }} />)}
            </p>
          </div>
        )}
      </div>

      <div className="relative">
        {away && entries.length > 0 && (
          <button type="button" onClick={() => toLatest()} aria-label="Go to the latest message" className="absolute right-3 bottom-2 z-10 flex size-9 items-center justify-center rounded-full border border-shade-700 bg-shade-900 text-white shadow-lg hover:bg-shade-800">
            <ArrowDown className="size-4" />
          </button>
        )}
      </div>
      <CompareBar products={comparedProducts} onRemove={shop.toggleCompare} onClear={() => setCompared([])} onOpen={() => setComparing(true)} />
      <Composer catalog={catalog} cartCount={count} onAsk={askRequest} onQuestion={(line) => void askAssistant(line)} onPhoto={(image, line) => void askAssistant(line, image)} onOpen={shop.open} />

      {opened && catalog && (
        <ProductDialog
          key={opened.product.id}
          product={byId.get(opened.product.id) ?? opened.product}
          start={opened.start}
          catalog={catalog}
          shop={shop}
          defaultName={delivery.customerName}
          onClose={() => setOpened(null)}
          onReviewed={() => void load()}
          onShare={share}
        />
      )}
      {inviting && <InviteFriends onClose={() => setInviting(false)} />}
      {comparing && comparedProducts.length > 1 && (
        <CompareDialog
          products={comparedProducts}
          onClose={() => setComparing(false)}
          onPick={(product) => {
            setComparing(false);
            setOpened({ product });
          }}
        />
      )}
      <Dialog open={Boolean(cancelling)} onOpenChange={(open) => !open && setCancelling(null)}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Cancel order #{cancelling?.id}?</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">
              {cancelling && `${cancelling.lines.map((line) => `${line.qty} × ${line.name}`).join(", ")} · ${money(cancelling.total)}. This cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setCancelling(null)} className="border-shade-700 bg-shade-900 text-shade-200">Keep it</Button>
            <Button
              type="button"
              onClick={() => {
                const order = cancelling;
                setCancelling(null);
                if (order) void cancel(order);
              }}
              className="bg-rose-600 text-white hover:bg-rose-500"
            >
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {shopId > 0 && reporting && <ReportDialog kind="shop" targetId={shopId} onClose={() => setReporting(false)} />}
      {shopId > 0 && asking && <AskSeller shopId={shopId} shopName={catalog?.shop?.name ?? "the seller"} open={asking} onOpenChange={setAsking} onRead={markRead} onBuy={buyFromChat} />}
      {searching && <SearchAll open={searching} onOpenChange={setSearching} />}
      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Reset this chat?</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">The conversation is cleared. Your cart{count ? ` (${money(totalsOf(lines, catalog!.delivery).subtotal)})` : ""} and orders stay.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setConfirmReset(false)} className="border-shade-700 bg-shade-900 text-shade-200">Cancel</Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onReset();
              }}
              className="bg-rose-600 text-white hover:bg-rose-500"
            >
              Reset chat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
