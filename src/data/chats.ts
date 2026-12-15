import type { MediaInfo } from "@/lib/e2ee/engine";
import { nowTime } from "@/lib/time";

export interface ChatProductCard {
  id: string;
  productId?: string;
  category?: string;
  name: string;
  seller: string;
  price: number;
  originalPrice?: number;
  currency: string;
  stockLabel: string;
  specSummary: string;
  /** Why this is a good choice, from the AI quality check. */
  qualityReason?: string;
  /** In a group: whether it meets what each person asked for. */
  checks?: Array<{ who: string; need: string; ok: boolean }>;
  description?: string;
  specs?: string[];
  imageUrls?: string[];
  /** URL to the product's page on the seller's site. */
  sourceUrl?: string;
  /** Sold inside MsgMart, by MsgMart Store or a seller's shop: it can be ordered in the app. */
  onMsgMart?: boolean;
  /** The shop that sells it on MsgMart; 0 is MsgMart Store. */
  shopId?: number;
  /** Its id in MsgMart's store. */
  storeProductId?: number;
  /** File name of its photo in MsgMart's store. */
  storeImage?: string;
  /** Cheaper on MsgMart than anywhere the finder looked online, or about the same. */
  msgmartCheaper?: boolean;
  /** Confidence score (0-100) for extraction and matching quality. */
  confidenceScore?: number;
  /** Human-readable reasons behind confidence score. */
  confidenceReasons?: string[];
  /** Source freshness metadata for this offer. */
  freshness?: {
    fetchedAt: string;
    expiresAt: string;
    ageSeconds: number;
  };
  /** Average rating from all reviews. */
  rating?: number;
  /** Total number of reviews. */
  reviewCount?: number;
  /** Sample reviews for the product. */
  reviews?: Array<{
    author: string;
    rating: number;
    title: string;
    body: string;
    date?: string;
    verified?: boolean;
    imageUrls?: string[];
  }>;
}

export interface ChatSellerListing {
  id: string;
  seller: string;
  price: number;
  deliveryDays: number;
  deliveryFee: number;
  rating: number;
  reviews: number;
  warranty: string;
  verified: boolean;
}

export interface ChatPriceFilters {
  verifiedOnly: boolean;
  freeDelivery: boolean;
  /** Delivery within 3 days. */
  fastDelivery: boolean;
}

export interface ChatPriceComparison {
  productId: string;
  productName: string;
  currency: string;
  listings: ChatSellerListing[];
  /** "live" comes from a real price feed, "demo" is simulated sample data. */
  source: "live" | "demo";
  /** Filters mentioned in the buyer's message, used as the card's initial state. */
  filters?: Partial<ChatPriceFilters>;
}

/** A seller the buyer has chosen (and locked) for a product. */
export interface ChatDealSelection {
  productId: string;
  productName: string;
  currency: string;
  listing: ChatSellerListing;
  /** Lowest total among all sellers, to show how it compares. */
  lowestTotal: number;
  /** Set once the buyer has checked out. */
  orderId?: string;
}

export interface ChatPricePoint {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  price: number;
}

export interface ChatPriceHistory {
  productId: string;
  productName: string;
  currency: string;
  points: ChatPricePoint[];
  source: "live" | "demo";
}

export interface ChatVersusSide {
  productId: string;
  name: string;
  category: string;
  price: number;
  seller: string;
  rating: number;
  reviewCount: number;
}

export interface ChatVersusRow {
  label: string;
  a: string;
  b: string;
  better?: "a" | "b";
}

export interface ChatVersus {
  currency: string;
  a: ChatVersusSide;
  b: ChatVersusSide;
  rows: ChatVersusRow[];
}

export type ChatSpecCategory =
  | "phone"
  | "laptop"
  | "audio"
  | "tv"
  | "fridge"
  | "ac"
  | "washing-machine"
  | "appliance"
  | "shoes"
  | "clothing"
  | "watch"
  | "generic";

export interface ChatSpecForm {
  category: ChatSpecCategory;
  title?: string;
  helperText?: string;
  submitLabel?: string;
  /** What the buyer originally asked for, so the search keeps the product. */
  query?: string;
}

export type PaymentMethod = "cod" | "jazzcash" | "easypaisa" | "card";

export interface ChatOrder {
  id: string;
  productId: string;
  productName: string;
  currency: string;
  seller: string;
  price: number;
  deliveryFee: number;
  total: number;
  deliveryDays: number;
  payment: PaymentMethod;
  customer: { name: string; phone: string; address: string; city: string };
  /** ISO timestamp. */
  createdAt: string;
}

export interface PriceAlert {
  id: string;
  productId: string;
  productName: string;
  currency: string;
  targetPrice: number;
  createdAt: string;
  /** Store page to watch, for products found live. */
  sourceUrl?: string;
  /** ISO time the store page was last read for this alert. */
  lastCheckedAt?: string;
  /** Price seen when the alert was set or last checked. */
  lastPrice?: number;
  /** Set when the server already notified this drop. */
  pushedPrice?: number;
}

export interface ChatMessageItem {
  /** Set on the AI's answer to "@mart" in a group. */
  /** `decides` marks the result of a vote: the id of the answer that was voted on. */
  mart?: { summary: string; read: number; decides?: string; drop?: string };
  /** What a voice note says, once the AI has read it. */
  transcript?: string;
  /** In a group: which product each member chose; "me" is this device's owner. */
  votes?: Record<string, number>;
  id: string;
  sender: "buyer" | "other";
  text: string;
  timestamp: string;
  status?: "sent" | "delivered" | "read";
  /** Files, replies and such in chats between people. */
  media?: MediaInfo;
  replyTo?: string;
  /** Emoji by who reacted: "me", or the other person's id. */
  reactions?: Record<string, string | undefined>;
  deleted?: boolean;
  edited?: boolean;
  forwarded?: boolean;
  /** Who wrote it, in a group. */
  from?: number;
  /** Milliseconds, for the editing window. */
  sentAt?: number;
  starred?: boolean;
  /** Milliseconds after which a disappearing message is removed. */
  expiresAt?: number;
  /** Group members who got and read my message. */
  deliveredTo?: number[];
  readBy?: number[];
  /** Set once the sender was told this was read. */
  seen?: boolean;
  products?: ChatProductCard[];
  comparison?: ChatPriceComparison;
  selection?: ChatDealSelection;
  history?: ChatPriceHistory;
  versus?: ChatVersus;
  order?: ChatOrder;
  /** The AI could not answer, or a message was not sent; it can be tried again. */
  error?: {
    retryText: string;
    /** In a group: the members it did not reach, and what to tell the sender. */
    unsent?: number[];
    note?: string;
  };
  specForm?: ChatSpecForm;
  localComparison?: {
    productId: string;
    alternatives: ChatProductCard[];
  };
}

export interface GroupMember {
  userId: number;
  phone: string;
  name: string;
}

export interface ChatThreadItem {
  id: string;
  title: string;
  avatarInitials: string;
  isAi?: boolean;
  /** The app's own shop, which has its own screen. */
  isStore?: boolean;
  /** A seller's shop: a store chat like MsgMart Store, with that shop's products. */
  shopId?: number;
  online: boolean;
  lastSeen: string;
  subtitle: string;
  category: "ai" | "people";
  /** Set for chats with another person. */
  peerId?: number;
  /** A first message from someone not accepted yet. */
  request?: boolean;
  /** I blocked this person. The messages stay on this device. */
  blocked?: boolean;
  phone?: string;
  /** Profile photo, as a data URL. */
  avatar?: string;
  groupId?: string;
  members?: GroupMember[];
  adminId?: number;
  /** No longer a member of this group. */
  left?: boolean;
  /** Seconds new messages last; unset means they stay. */
  timer?: number;
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
  /** Hidden from the list; opened from "Locked chats" with a PIN or fingerprint. */
  locked?: boolean;
  /** Milliseconds of the newest message, for ordering the list. */
  lastAt?: number;
  tag: string;
  unreadCount: number;
  lastMessage: string;
  lastMessageFromBuyer?: boolean;
  updatedAt: string;
  quickReplies: string[];
  messages: ChatMessageItem[];
}

/** Sample chats once shipped with the app; browsers may still have them saved. */
export const REMOVED_THREAD_IDS = ["friend-hamza", "family-ami", "friend-zain"];

export const CHATS_DUMMY_DATA: ChatThreadItem[] = [
  {
    id: "ai-shopper",
    title: "MsgMart AI",
    avatarInitials: "AI",
    isAi: true,
    online: true,
    lastSeen: "online",
    subtitle: "AI price finder",
    category: "ai",
    tag: "AI Shop",
    unreadCount: 0,
    lastMessage: "Ask me what you want to buy",
    updatedAt: "Now",
    quickReplies: [
      "Find a phone under PKR 50000",
      "Compare laptops under PKR 150000",
      "Show earbud deals under PKR 10000",
      "Help me choose a product",
    ],
    messages: [
      { id: "ai-greeting", sender: "other", text: "Hi! Ask me what you want to buy. I can find products and compare prices.", timestamp: "" },
    ],
  },
];

/** Always in the list; its conversation lives in components/store, not here. */
export const STORE_THREAD: ChatThreadItem = {
  id: "msgmart-store",
  title: "MsgMart Store",
  avatarInitials: "🛍️",
  isStore: true,
  online: true,
  lastSeen: "online",
  subtitle: "Our own shop",
  category: "ai",
  tag: "Store",
  unreadCount: 0,
  lastMessage: "Shop by category and order",
  updatedAt: "",
  quickReplies: [],
  messages: [],
};

// Baad mein yahan real backend APIs connect kar lena
export async function getChatThreads(): Promise<ChatThreadItem[]> {
  return CHATS_DUMMY_DATA;
}

export async function sendChatMessageApi(
  threadId: string,
  text: string
): Promise<ChatMessageItem> {
  void threadId;
  return {
    id: `msg-${Date.now()}`,
    sender: "buyer",
    text,
    timestamp: nowTime(),
    status: "read",
  };
}
