// The app's own demo store: what it sells, and how a typed request is read.
import { getCountry } from "@/lib/country";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

export interface StoreCategory {
  id: string;
  name: string;
  emoji: string;
}

export interface StoreProduct {
  id: number;
  categoryId: string;
  brand: string;
  name: string;
  price: number;
  oldPrice: number | null;
  stock: number;
  rating: number;
  reviewCount: number;
  sold: number;
  emoji: string;
  description: string;
  specs: string[];
  /** File name of the uploaded photo; empty shows the drawn picture. */
  image?: string;
  /** Sizes or colours, each with its stock; missing for a product without. */
  variants?: Array<{ label: string; stock: number }> | null;
  /** When a flash deal ends. */
  dealEndsAt?: string | null;
}

export interface Catalog {
  /** An announcement from the store, if any. */
  banner?: string;
  categories: StoreCategory[];
  products: StoreProduct[];
  /** fee is the shop's own delivery charge; service is MsgMart's, added to orders whose items come to more than serviceAbove. */
  delivery: { fee: number; freeFrom: number; service?: number; serviceAbove?: number; tiers?: Array<{ above: number; fee: number }> };
  coupons: Array<{ code: string; about: string }>;
  /** The offer box, as the store's staff set it. Missing from an older server. */
  front?: StoreFront;
  /** Set when this is a seller's shop rather than MsgMart Store. */
  shop?: ShopInfo | null;
}

export interface ShopInfo {
  id: number;
  name: string;
  emoji: string;
  about: string;
  city: string;
  /** In the shops list: how many products it sells. */
  products?: number;
  verified?: boolean;
  /** The shop has MsgMart Premium. */
  premium?: boolean;
  rating?: number;
  reviewCount?: number;
  /** Out of 100, from reviews, deliveries, answers and paying MsgMart on time. */
  score?: number;
  /** Place among the open shops, 1 = best; 0 = none. */
  rank?: number;
  /** On probation: ranked after established shops. */
  isNew?: boolean;
  of?: number;
  /** Open now; when closed, opensAt is the next opening (missing from an older server). */
  open?: boolean;
  opensAt?: string | null;
  hours?: ShopHours | null;
  /** Where buyers can collect their order themselves; empty when the shop only delivers. */
  pickupAddress?: string;
}

/** Opening hours as "HH:MM" in Pakistan time; closing before opening runs past midnight. */
export interface ShopHours {
  open: string;
  close: string;
  /** Weekdays the shop stays shut: 0 = Sunday ... 6 = Saturday. */
  closedDays: number[];
}

/** "Opens Wed 9:00 AM": when a closed shop opens next, in the phone's own time. */
export const opensText = (opensAt: string | null | undefined) =>
  opensAt ? `Opens ${new Date(opensAt).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "Closed for now";

/** "Wed 5:00 PM to 7:00 PM": a delivery window. */
export const windowText = (from: string, to: string) =>
  `${new Date(from).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })} to ${new Date(to).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

/** What checkout offers for a shop, from the server. */
export interface CheckoutOptions {
  open: boolean;
  opensAt: string | null;
  pickup: { address: string; city: string } | null;
  /** Two-hour delivery windows for today and tomorrow. */
  slots: Array<{ from: string; to: string }>;
  /** The small amount paid online before a cash order is sent; 0 when not asked. */
  codAdvance: number;
  /** MsgMart's rider takes cash only up to this many rupees; above it the buyer pays by card. 0 = no limit. */
  codMax?: number;
  /** True when this shop's delivery is priced by distance, so checkout needs the buyer's place. */
  byDistance?: boolean;
  /** The car rate the buyer can pick instead of a bike: its base charge (covers the first freeKm) and rupees for each further kilometre. */
  car?: { base: number; perKm: number; freeKm: number } | null;
  /** MsgMart's discount for paying the whole order online. */
  prepaid: { percent: number; max: number };
  /** False once this buyer refused too many cash parcels at the door. */
  codAllowed: boolean;
}

/** The buyer's own invite code and what it earned. */
export interface Referral {
  code: string;
  amount: number;
  minimum: number;
  invited: number;
  earned: number;
  available: number;
}

/** "🏆 Top shop #1" for the best three, else "Score 72/100". */
export const shopStanding = (shop: ShopInfo) => (shop.isNew ? "🆕 New shop" : shop.rank && shop.rank <= 3 ? `🏆 Top shop #${shop.rank}` : shop.score ? `Score ${shop.score}/100` : "");

/** An empty text hides that part; {best} and {freeFrom} are filled in. */
export interface StoreFront {
  show: boolean;
  label: string;
  headline: string;
  showCount: boolean;
  button: string;
  /** '*' is the first coupon; empty shows none. */
  coupon: string;
  perks: string[];
}

export const DEFAULT_FRONT: StoreFront = {
  show: true,
  label: "MsgMart Store",
  headline: "Up to {best}% off today",
  showCount: true,
  button: "Shop deals",
  coupon: "*",
  perks: ["Free delivery over {freeFrom}", "Cash on delivery or card"],
};

export interface Price {
  coupon: string;
  discount: number;
  deliveryFee: number;
  total: number;
  /** Road distance used for the delivery charge, when it is priced by distance. */
  distanceKm?: number;
  /** The part of discount MsgMart pays: an invite reward or the pay-online discount. */
  msgmartDiscount?: number;
  /** 'friend' or 'inviter' when an invite code was used. */
  invite?: string | null;
}

export type OrderStatus = "placed" | "packed" | "shipped" | "delivered" | "cancelled";

export interface StoreOrder {
  id: number;
  lines: Array<{ productId: number; name: string; emoji: string; price: number; qty: number; variant?: string }>;
  /** 'card' orders are paid online first and are packed once the payment is confirmed. */
  paymentMethod?: "cod" | "card";
  paid?: boolean;
  /** 'asked': the delivery code locked and the helper is waiting for the buyer's answer. */
  doorCheck?: string;
  /** Who delivers this order, and MsgMart's delivery charge inside deliveryFee. */
  deliveryBy?: "shop" | "msgmart" | "pickup";
  serviceFee?: number;
  /** The card company's charge inside the total (card orders only). */
  cardFee?: number;
  /** Given by the seller when the parcel ships. */
  courier?: string;
  trackingNo?: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  coupon: string;
  total: number;
  customerName: string;
  contact: string;
  address: string;
  city: string;
  createdAt: string;
  status: OrderStatus;
  /** When the parcel opening video was uploaded. */
  unboxingAt: string | null;
  /** The code drawn on that video. */
  unboxingTag?: string;
  /** The seller's optional packing video. */
  packingAt?: string | null;
  packingTag?: string;
  /** Set on a group order. */
  split: Share[] | null;
  /** When the store marked it delivered. */
  deliveredAt?: string | null;
  /** Who took the parcel at the door, as the rider wrote it. */
  receivedBy?: string | null;
  /** The 4-digit code the buyer tells the rider at the door; only while the parcel is on its way. */
  doorCode?: string;
  /** "item": the parcel was opened at the door and the goods were wrong or damaged. */
  refuseKind?: string;
  /** Staff found the rider's refusal was not true. */
  refusalVoided?: boolean;
  /** When it was cancelled. */
  cancelledAt?: string | null;
  /** The buyer's problem report, if they made one. */
  returnRequest?: ReturnRequest | null;
  /** The seller's shop it is from; 0 or missing for MsgMart Store. */
  shopId?: number;
  shopName?: string;
  /** Placed while the shop was closed: it is sent once the shop opens at this time. */
  holdUntil?: string | null;
  /** The delivery window the buyer picked. */
  slotFrom?: string | null;
  slotTo?: string | null;
  /** Paid online before a cash order is sent; the rest is cash at the door. */
  advance?: number;
  msgmartDiscount?: number;
  /** When the buyer refused the parcel at the door. */
  refusedAt?: string | null;
}

export type ReturnReason = "wrong" | "broken" | "missing" | "other" | "unreceived";

export interface ReturnRequest {
  id: number;
  reason: ReturnReason;
  note: string;
  state: "open" | "approved" | "rejected";
  reply: string;
  createdAt: string;
  decidedAt: string | null;
}

export interface Share {
  userId: number;
  items: number;
  amount: number;
}

export interface Committee {
  creatorId: number;
  /** What each member puts in every month. */
  amount: number;
  /** Member ids in the order of their turns. */
  turns: number[];
  createdAt: string;
  /** The month being collected; one past the end when all are done. */
  round: number;
  /** Who has paid, by month. */
  paid: Record<number, number[]>;
}

export interface GroupCart {
  me: number;
  /** Who places the order: whoever added first. */
  hostId: number | null;
  items: Array<{ userId: number; productId: number; qty: number }>;
  last: Pick<StoreOrder, "id" | "total" | "status" | "lines"> & { split: Share[] } | null;
  /** Items left out because the store no longer sells them. */
  unavailable?: number;
  /** What the items are, whichever shop sells them. */
  products?: Array<{ id: number; name: string; emoji: string; price: number; stock: number; shopId: number; shop: string }>;
  /** Set when a shop's products are in the cart: the real delivery charge, and whether it is several shops in one trip. */
  trip?: { several: boolean; problem: string | null; needsLocation?: boolean; shops: string[]; subtotal: number; deliveryFee: number } | null;
  /** Whether the person who places the order has Premium. */
  premium?: boolean;
}

/** `id` is the product's, as text: synced lists are keyed by a text id. */
export interface CartItem {
  id: string;
  qty: number;
}

export const MAX_QTY = 10;
export const LOW_STOCK = 5;

export interface Review {
  id: number;
  author: string;
  rating: number;
  body: string;
  createdAt: string;
  /** Written for the demo, not by a buyer. */
  sample: boolean;
  mine: boolean;
  /** Set only on the buyer's own review when the AI hid it. */
  hiddenReason?: string;
  /** The seller's (or MsgMart's) public answer. */
  reply?: string;
}

/** "2h 15m" left of a flash deal; empty once it is over. */
export function timeLeft(endsAt: string | null | undefined, now: number) {
  const left = endsAt && now ? new Date(endsAt).getTime() - now : 0;
  if (left <= 0) return "";
  const minutes = Math.ceil(left / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

export interface ReviewList {
  reviews: Review[];
  canReview: boolean;
  /** How many reviews the AI hid, and why; their words are not shown. */
  hidden?: Array<{ reason: string; count: number }>;
}

// One colour per shelf, behind the product's picture.
const TINTS: Record<string, string> = {
  mobiles: "from-sky-500/30",
  laptops: "from-indigo-500/30",
  audio: "from-fuchsia-500/30",
  wearables: "from-amber-500/30",
  appliances: "from-cyan-500/30",
  kitchen: "from-orange-500/30",
  men: "from-blue-500/30",
  women: "from-rose-500/30",
  islamic: "from-emerald-500/30",
  grocery: "from-lime-500/30",
  beauty: "from-pink-500/30",
  sports: "from-red-500/30",
  kids: "from-yellow-500/30",
};
export const tintOf = (category: string) => TINTS[category] ?? "from-brand-500/30";

export async function storeApi<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await apiFetch(`/api/store/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}`, "X-Country": getCountry().code },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) {
    throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "The store is unavailable.");
  }
  return data as T;
}

export type AssistantAction = "cart" | "orders" | "saved" | "categories" | "deals" | "coupons";

/** The store assistant's answer: words, and buttons the buyer may tap. */
export interface AssistantAnswer {
  reply: string;
  productIds: number[];
  action: AssistantAction | null;
  addToCart: Array<{ productId: number; qty: number }>;
  compareIds: number[];
  cancelOrderId: number | null;
  notifyIds: number[];
  quickReplies: string[];
}

/** The assistant would not answer (a banned item, too many questions): the buyer is told why. */
export class AssistantRefusal extends Error {}
const refusal = (status: number | undefined, message: string) => (status === 400 || status === 429 ? new AssistantRefusal(message) : new Error(message));

/**
 * Asks the store assistant, with onText getting its reply as it is written.
 * Throws when it cannot answer, so the caller can fall back.
 */
export async function askStore(body: { text: string; image?: string; history: Array<{ from: string; text: string }>; cart: Array<{ productId: number; qty: number }> }, onText: (text: string) => void): Promise<AssistantAnswer> {
  const response = await apiFetch("/api/store/assistant/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}`, "X-Country": getCountry().code },
    body: JSON.stringify(body),
  });
  if (!response.ok || !response.body) {
    const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
    throw refusal(response.status, (Array.isArray(data.message) ? data.message[0] : data.message) ?? "The store assistant is unavailable.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    pending += value;
    const events = pending.split("\n\n");
    pending = events.pop() ?? "";
    for (const event of events) {
      if (!event.startsWith("data:")) continue;
      const data = JSON.parse(event.slice(5)) as ({ type: "text"; text: string } | ({ type: "done" } & AssistantAnswer) | { type: "error"; message: string; status?: number });
      if (data.type === "text") onText(data.text);
      else if (data.type === "error") throw refusal(data.status, data.message);
      else return data;
    }
  }
  throw new Error("The store assistant stopped answering.");
}

/** A delivered or cancelled order moves to "Past orders" after this long, unless a reported problem is still open. */
export const PAST_AFTER_HOURS = 6;

export function isPastOrder(order: StoreOrder, now: number) {
  if (order.status !== "delivered" && order.status !== "cancelled") return false;
  if (order.returnRequest?.state === "open") return false;
  const closed = new Date((order.status === "delivered" ? order.deliveredAt : order.cancelledAt) ?? order.createdAt).getTime();
  return now - closed > PAST_AFTER_HOURS * 60 * 60 * 1000;
}

/** What the store chat says when an order moves on, so the buyer hears even without notifications. */
export const STATUS_NOTICE: Partial<Record<OrderStatus, (id: number) => string>> = {
  packed: (id) => `📦 Order #${id} is packed and will ship soon.`,
  shipped: (id) => `🚚 Order #${id} is on its way. Film opening the parcel when it arrives.`,
  delivered: (id) => `✅ Order #${id} was delivered. Something wrong? Report it here within 7 days.`,
  cancelled: (id) => `❌ Order #${id} was cancelled.`,
};

export const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
export const discountOf = (product: StoreProduct) =>
  product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;

/** "picked" keeps the order of query.ids, as the store assistant ranked them. */
export type Sort = "popular" | "low" | "high" | "rating" | "picked";

export interface Filters {
  band?: number;
  brands?: string[];
  sale?: boolean;
  topRated?: boolean;
}

export const PRICE_BANDS: Array<{ label: string; from: number; to: number }> = [
  { label: "Under 5k", from: 0, to: 4999 },
  { label: "5k – 25k", from: 5000, to: 24999 },
  { label: "25k – 100k", from: 25000, to: 99999 },
  { label: "100k+", from: 100000, to: Infinity },
];

export const applyFilters = (products: StoreProduct[], { band, brands, sale, topRated }: Filters) =>
  products.filter(
    (product) =>
      (band === undefined || (product.price >= PRICE_BANDS[band].from && product.price <= PRICE_BANDS[band].to)) &&
      (!brands?.length || brands.includes(product.brand)) &&
      (!sale || Boolean(product.oldPrice)) &&
      (!topRated || product.rating >= 4.5)
  );

export interface ProductQuery {
  category?: string;
  /** Only these products, for the saved list. */
  ids?: number[];
  terms?: string[];
  max?: number;
  deals?: boolean;
  sort?: Sort;
}

export type Request = { kind: "categories" | "cart" | "orders" | "saved" } | { kind: "products"; query: ProductQuery } | { kind: "list"; text: string };

export interface Shortcut {
  command: string;
  label: string;
  emoji: string;
  request: Request;
}

/** Typed after "/" in the store chat; every shelf has one too. */
export const shortcutsFor = (categories: StoreCategory[]): Shortcut[] => [
  { command: "/rashan", label: "Rashan list", emoji: "🧾", request: { kind: "list", text: "" } },
  { command: "/categories", label: "All categories", emoji: "🗂️", request: { kind: "categories" } },
  { command: "/deals", label: "Today's deals", emoji: "🏷️", request: { kind: "products", query: { deals: true } } },
  { command: "/top", label: "Top rated", emoji: "⭐", request: { kind: "products", query: { sort: "rating" } } },
  { command: "/cart", label: "My cart", emoji: "🛒", request: { kind: "cart" } },
  { command: "/orders", label: "My orders", emoji: "📦", request: { kind: "orders" } },
  { command: "/saved", label: "Saved items", emoji: "🤍", request: { kind: "saved" } },
  ...categories.map(({ id, name, emoji }): Shortcut => ({ command: `/${id}`, label: name, emoji, request: { kind: "products", query: { category: id } } })),
];

// Everyday words, English or Roman Urdu, for each shelf.
const SHELF_WORDS: Record<string, string[]> = {
  mobiles: ["mobile", "phone", "smartphone"],
  laptops: ["laptop", "computer", "notebook"],
  audio: ["audio", "headphone", "earbud", "earphone", "handfree", "speaker"],
  wearables: ["watch", "ghari", "smartwatch"],
  appliances: ["appliance", "electronic"],
  kitchen: ["kitchen", "bartan"],
  men: ["men", "mens", "gents", "mardana"],
  women: ["women", "womens", "ladies", "zanana"],
  islamic: ["islamic", "namaz", "prayer"],
  grocery: ["grocery", "rashan", "ration", "food"],
  beauty: ["beauty", "care", "cosmetic", "skincare"],
  sports: ["sport", "fitness", "gym", "cricket"],
  kids: ["kid", "toy", "book", "bacha", "bachon", "bachay", "khilona", "khilone"],
};

// Words that pick out only part of a shelf, as the product names spell them.
const NARROW: Record<string, string> = { cricket: "cricket", earbud: "bud", speaker: "speaker", prayer: "prayer" };

const FILLER = new Set(
  ("show me a an the i want need buy find search for some any please with and of in " +
    "mujhe chahiye chahye dikhao dikha do ka ki ke koi acha achi hai ha wala wali walay pkr rs rupees " +
    "under below less than upto up to se kam tak deal deals sale discount offer offers cheap sasta sasti best top rated popular all product products item items")
    .split(" ")
);

const singular = (word: string) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word);
const wordsOf = (text: string) => text.toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/).filter(Boolean);

/** What a typed message asks the store for. */
export function readRequest(text: string): Request {
  const typed = text.toLowerCase().trim();
  if (typed.startsWith("/")) {
    const known = shortcutsFor(Object.keys(SHELF_WORDS).map((id) => ({ id, name: id, emoji: "" }))).find((item) => item.command === typed);
    if (known) return known.request;
  }
  const plain = typed.replace(/^\/+/, "");
  if (/\b(saved|favou?rites?|wishlist)\b/.test(plain)) return { kind: "saved" };
  if (/\b(cart|basket|checkout|check out)\b/.test(plain)) return { kind: "cart" };
  if (/\b(orders?|track|tracking)\b/.test(plain)) return { kind: "orders" };
  if (/^(hi|hello|hey|salam|assalam.*|aoa|menu|categor(y|ies)|shop)\W*$/.test(plain)) return { kind: "categories" };

  const price =
    plain.match(/(?:under|below|less than|upto|up to)\s*(?:pkr|rs\.?)?\s*([\d,]+)\s*(k\b)?/) ??
    plain.match(/([\d,]+)\s*(k\b)?\s*(?:se kam|tak)\b/);
  const max = price ? Number(price[1].replace(/,/g, "")) * (price[2] ? 1000 : 1) : undefined;
  const rest = price ? plain.replace(price[0], " ") : plain;

  let category: string | undefined;
  const terms: string[] = [];
  for (const word of wordsOf(rest)) {
    if (FILLER.has(word)) continue;
    const shelf = Object.keys(SHELF_WORDS).find((id) => SHELF_WORDS[id].includes(singular(word)) || SHELF_WORDS[id].includes(word));
    // "cricket bat": the first shelf word picks the shelf, the rest must match.
    if (shelf && !category) {
      category = shelf;
      // A word narrower than its shelf still has to appear in the product.
      const narrow = NARROW[singular(word)];
      if (narrow) terms.push(narrow);
    } else if (shelf && shelf === category) {
      // A second word for the same shelf ("bachon ke khilone") adds nothing.
      if (NARROW[singular(word)]) terms.push(NARROW[singular(word)]);
    } else terms.push(singular(word));
  }

  const deals = /\b(deals?|sale|discount|offers?)\b/.test(plain);
  const sort: Sort | undefined = /\b(cheap|sast[ai])\b/.test(plain) ? "low" : /\b(best|top)\b/.test(plain) ? "rating" : max ? "high" : undefined;
  return { kind: "products", query: { category, terms: terms.length ? terms : undefined, max, deals: deals || undefined, sort } };
}

const ORDER: Record<Exclude<Sort, "picked">, (a: StoreProduct, b: StoreProduct) => number> = {
  popular: (a, b) => b.sold - a.sold,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.sold - a.sold,
};

// On these shelves the thing itself is listed before its accessories.
const MAIN: Record<string, string> = { laptops: "💻", mobiles: "📱" };

export function findProducts(products: StoreProduct[], query: ProductQuery, sort: Sort = query.sort ?? "popular") {
  return products
    .filter((product) => {
      if (query.category && product.categoryId !== query.category) return false;
      if (query.ids && !query.ids.includes(product.id)) return false;
      if (query.max && product.price > query.max) return false;
      if (query.deals && !product.oldPrice) return false;
      const words = wordsOf(`${product.name} ${product.brand} ${product.specs.join(" ")}`);
      return (query.terms ?? []).every((term) => words.some((word) => word.startsWith(term)));
    })
    .sort((a, b) => {
      if (sort === "picked") return (query.ids?.indexOf(a.id) ?? 0) - (query.ids?.indexOf(b.id) ?? 0);
      const main = sort === "popular" && query.category ? MAIN[query.category] : undefined;
      return (main ? Number(b.emoji === main) - Number(a.emoji === main) : 0) || ORDER[sort](a, b);
    });
}

/** MsgMart's service charge on items worth this much: none at or below the limit (an older server sends no limit and charges every order). */
export const serviceFeeOf = (delivery: { service?: number; serviceAbove?: number; tiers?: Array<{ above: number; fee: number }> }, subtotal: number) => {
  if (subtotal <= (delivery.serviceAbove ?? 0)) return 0;
  const tier = (delivery.tiers ?? []).filter((row) => subtotal > row.above).sort((a, b) => b.above - a.above)[0];
  return tier ? tier.fee : (delivery.service ?? 0);
};
