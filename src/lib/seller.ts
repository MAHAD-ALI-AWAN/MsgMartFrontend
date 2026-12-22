// The seller console's calls: a buyer's own shop inside MsgMart.
import { getCountry } from "@/lib/country";
import { getAccessToken } from "@/lib/session";
import type { OrderStatus, StoreCategory, StoreFront, StoreOrder, StoreProduct } from "@/lib/store";
import { apiFetch } from "@/lib/api-client";

export interface Shop {
  id: number;
  /** Where the shop is, once the owner has saved it from the shop. */
  payoutMethod?: string;
  payoutAccount?: string;
  payoutName?: string;
  lat?: number | null;
  lng?: number | null;
  name: string;
  about: string;
  emoji: string;
  city: string;
  deliveryFee: number;
  freeDeliveryFrom: number;
  /** Who delivers this shop's orders. */
  deliveryBy?: "shop" | "msgmart";
  /** Where buyers may collect orders themselves; empty when the shop only delivers. */
  pickupAddress?: string;
  active: boolean;
  closedReason: string;
  /** Closed by itself because a day's commission is unpaid. */
  blockedForDues?: boolean;
  banner: string;
  /** The offer box as the seller set it; null for the usual one. */
  front: StoreFront | null;
  /** MsgMart's owner checked who runs it. */
  verified: boolean;
}

/** What the seller earned and what they owe MsgMart, on delivered orders. */
export interface ShopMoney {
  deliveredOrders: number;
  deliveredSales: number;
  /** Of the delivered sales: paid in cash to the seller, and paid by card to MsgMart. */
  cashSales?: number;
  cardSales?: number;
  commission: number;
  earned: number;
  paid: number;
  /** Above 0 the shop owes MsgMart; below 0 MsgMart owes the shop (card money held, or an advance). */
  owed: number;
  percent: number;
}

export interface ShopPayment {
  id: number;
  amount: number;
  note: string;
  at: string;
}

export interface SellerThread {
  id: number;
  buyerName: string;
  last: string;
  lastAt: string | null;
  unread: number;
}

/** A product a seller offers inside a chat message. */
export interface OfferedProduct {
  id: number;
  name: string;
  emoji: string;
  price: number;
  oldPrice: number | null;
  stock: number;
  available: boolean;
}

export interface ShopMessage {
  id: number;
  from: "buyer" | "seller";
  text: string;
  at: string;
  product?: OfferedProduct | null;
}

export const COURIERS = ["TCS", "Leopards", "M&P", "Trax", "PostEx", "Call Courier", "Pakistan Post", "Own rider", "Other"] as const;

export interface SellerStats {
  shop: Shop;
  products: number;
  /** Products buyers can see; with none, the shop is not in their chat lists. */
  onSale: number;
  orders: number;
  sales: number;
  toShip: number;
  openReturns: number;
  ordersThisWeek: number;
  days: Array<{ day: string; orders: number; sales: number }>;
  lowStock: Array<{ id: number; name: string; stock: number }>;
  /** Products on sale at a discount. */
  onDiscount: number;
  money: ShopMoney;
  unreadMessages: number;
  followers: number;
}

export type CouponKind = "percent" | "amount" | "delivery";

export interface SellerCoupon {
  code: string;
  about: string;
  kind: CouponKind;
  value: number;
  maxDiscount: number;
  minimum: number;
  firstOrderOnly: boolean;
  active: boolean;
}

export interface SellerReview {
  id: number;
  productId: number;
  product: string;
  emoji: string;
  author: string;
  rating: number;
  body: string;
  hidden: boolean;
  hiddenReason: string;
  createdAt: string;
  /** The shop's public answer. */
  reply: string;
}

export interface Variant {
  label: string;
  stock: number;
}

export type SellerProduct = StoreProduct & { active: boolean; stock: number; variants?: Variant[] | null; held?: boolean; heldReason?: string; dealEndsAt?: string | null };
export type SellerOrder = StoreOrder & { next: Array<OrderStatus | "refused" | "itemproblem">; returnState: string | null };

export interface SellerReturn {
  id: number;
  orderId: number;
  reason: string;
  note: string;
  state: "open" | "approved" | "rejected";
  reply: string;
  decidedBy: string;
  aiCheck: string;
  aiNote: string;
  createdAt: string;
  order: { customerName: string; city: string; total: number; lines: Array<{ name: string; qty: number }> } | null;
}

export interface ProductForm {
  categoryId: string;
  brand: string;
  name: string;
  price: number;
  oldPrice: number;
  stock: number;
  emoji: string;
  description: string;
  specs: string[];
  active: boolean;
  variants: Variant[];
}

export type { StoreCategory };

export async function sellerApi<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await apiFetch(`/api/seller/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}`, "X-Country": getCountry().code },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "The seller console is unavailable.");
  return data as T;
}

export interface ShopDues {
  overdue: number;
  unconfirmed: number;
  toPay: number;
  today: number;
  /** Card money MsgMart holds for the shop beyond what the shop owes. */
  owedToShop?: number;
  pending: number;
  paid: number;
  commission: number;
  deadline: string;
}

export interface Statement {
  id: number;
  month: string;
  codOrders: number;
  codSales: number;
  codCommission: number;
  cardOrders: number;
  cardSales: number;
  cardCommission: number;
  /** Above 0 the shop owes MsgMart; below 0 MsgMart pays the shop. */
  net: number;
  payoutAt: string | null;
  payoutRef: string;
}

export interface Settlement {
  id: number;
  amount: number;
  method: string;
  reference: string;
  hasReceipt: boolean;
  state: "pending" | "approved" | "rejected";
  note: string;
  advance?: boolean;
  createdAt: string;
  decidedAt: string | null;
}

export interface Settlements {
  dues: ShopDues;
  blocked: boolean;
  lateDays: number;
  methods: string[];
  /** A new shop's limits: active until 30 days or 10 delivered orders, or while an advance backs it. */
  probation: { active: boolean; backed: boolean; daysLeft: number; ordersLeft: number; openLimit: number; credit: number };
  advance: { min: number; max: number };
  settlements: Settlement[];
}

export interface ScorePart {
  key: string;
  label: string;
  points: number;
  max: number;
  note: string;
}

export interface ShopScore {
  score: number;
  rank: number;
  isNew?: boolean;
  of: number;
  parts: ScorePart[];
}

/** Sends the photo or screenshot of a commission payment's receipt. */
export async function uploadReceipt(settlementId: number, photo: Blob) {
  const response = await apiFetch(`/api/seller/settlements/${settlementId}/receipt`, {
    method: "POST",
    headers: { "Content-Type": photo.type || "image/jpeg", Authorization: `Bearer ${getAccessToken()}` },
    body: photo,
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "The receipt was not sent.");
}

/** A receipt as a picture URL for this page (the request needs the sign-in). */
export async function receiptUrl(settlementId: number) {
  const response = await apiFetch(`/api/seller/settlements/${settlementId}/receipt`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  if (!response.ok) throw new Error("The receipt could not be opened.");
  return URL.createObjectURL(await response.blob());
}

/** The receipt of the transfer MsgMart sent for one order, as a picture URL for this page. */
export async function moneyReceiptUrl(orderId: number) {
  const response = await apiFetch(`/api/seller/money/${orderId}/receipt`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  if (!response.ok) throw new Error("The receipt could not be opened.");
  return URL.createObjectURL(await response.blob());
}

/** Uploads a product's photo; answers with its file name. */
export async function uploadProductPhoto(productId: number, photo: Blob) {
  const response = await apiFetch(`/api/seller/products/${productId}/image`, {
    method: "POST",
    headers: { "Content-Type": photo.type || "image/jpeg", Authorization: `Bearer ${getAccessToken()}` },
    body: photo,
  });
  const data = (await response.json().catch(() => ({}))) as { image?: string; message?: string | string[] };
  if (!response.ok) throw new Error((Array.isArray(data.message) ? data.message[0] : data.message) ?? "The photo was not saved.");
  return data.image ?? "";
}

export interface ShopInsights {
  range: number;
  days: Array<{ day: string; orders: number; sales: number }>;
  totals: { orders: number; sales: number; sold: number; average: number; salesChange: number | null; ordersChange: number | null; before: { sales: number; orders: number } };
  topProducts: Array<{ id: number; name: string; qty: number; sales: number }>;
  status: Array<{ name: string; orders: number }>;
  payment: { cash: number; card: number };
  weekdays: Array<{ name: string; orders: number }>;
  cities: Array<{ name: string; orders: number }>;
  buyers: { total: number; repeat: number };
}
