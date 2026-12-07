import type {
  ChatMessageItem,
  ChatOrder,
  PriceAlert,
} from "@/data/chats";

export type Lang = "en" | "ur";

/** What the client tells the AI about the conversation and the buyer. */
export interface AiContext {
  location?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  /** Catalog id of the product most recently shown or compared. */
  productId?: string;
  /** True when a seller is locked but not yet checked out. */
  hasOpenSelection?: boolean;
  wishlist: string[];
  orders: ChatOrder[];
  alerts: PriceAlert[];
  selectedListing?: {
    seller: string;
    price: number;
    deliveryFee: number;
    deliveryDays: number;
    warranty: string;
    verified: boolean;
  };
  selectedProductName?: string;
  recentProducts?: Array<{
    name: string;
    seller: string;
    price: number;
    currency: string;
    sourceUrl?: string;
  }>;
}

/** Changes the client should apply to its saved state. */
export type AiEffect =
  | { type: "wishlist-add"; productId: string }
  | { type: "wishlist-remove"; productId: string }
  | { type: "alert-add"; alert: PriceAlert }
  | { type: "alert-remove"; alertId: string }
  | { type: "open-checkout" };

export interface AiReply {
  message: ChatMessageItem;
  quickReplies: string[];
  effects?: AiEffect[];
  lang: Lang;
}
