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
  description?: string;
  specs?: string[];
  imageUrls?: string[];
  /** URL to the product's page on the seller's site. */
  sourceUrl?: string;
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
  id: string;
  sender: "buyer" | "other";
  text: string;
  timestamp: string;
  status?: "sent" | "delivered" | "read";
  products?: ChatProductCard[];
  comparison?: ChatPriceComparison;
  selection?: ChatDealSelection;
  history?: ChatPriceHistory;
  versus?: ChatVersus;
  order?: ChatOrder;
  /** The AI could not answer; the buyer can retry the same text. */
  error?: { retryText: string };
  specForm?: ChatSpecForm;
  localComparison?: {
    productId: string;
    alternatives: ChatProductCard[];
  };
}

export interface ChatThreadItem {
  id: string;
  title: string;
  avatarInitials: string;
  isAi?: boolean;
  online: boolean;
  lastSeen: string;
  subtitle: string;
  category: "ai" | "people";
  tag: string;
  unreadCount: number;
  lastMessage: string;
  lastMessageFromBuyer?: boolean;
  updatedAt: string;
  quickReplies: string[];
  messages: ChatMessageItem[];
}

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
    unreadCount: 1,
    lastMessage: "Ask me what you want to buy",
    updatedAt: "Now",
    quickReplies: [
      "Find a phone under PKR 50000",
      "Compare laptops under PKR 150000",
      "Show earbud deals under PKR 10000",
      "Help me choose a product",
    ],
    messages: [],
  },
  {
    id: "friend-hamza",
    title: "Hamza Tariq",
    avatarInitials: "HT",
    online: true,
    lastSeen: "online",
    subtitle: "Friend · Islamabad",
    category: "people",
    tag: "Friend",
    unreadCount: 0,
    lastMessage: "Kal shaam 6 baje F-9 park chalte hain?",
    updatedAt: "6:50 PM",
    quickReplies: ["Haan done", "7 baje milte hain", "Call kar lo"],
    messages: [
      {
        id: "f-1",
        sender: "other",
        text: "Yar assignment submit ho gayi?",
        timestamp: "6:45 PM",
      },
      {
        id: "f-2",
        sender: "buyer",
        text: "Haan bas abhi bheji hai.",
        timestamp: "6:47 PM",
        status: "read",
      },
      {
        id: "f-3",
        sender: "other",
        text: "Kal shaam 6 baje F-9 park chalte hain?",
        timestamp: "6:50 PM",
      },
    ],
  },
  {
    id: "family-ami",
    title: "Ami",
    avatarInitials: "AM",
    online: false,
    lastSeen: "last seen today at 5:15 PM",
    subtitle: "Family",
    category: "people",
    tag: "Family",
    unreadCount: 2,
    lastMessage: "Ghar aate waqt doodh aur bread le aana",
    updatedAt: "5:15 PM",
    quickReplies: ["Ji le aata hoon", "Abhi nikal raha hoon", "Kuch aur chahiye?"],
    messages: [
      {
        id: "fam-1",
        sender: "other",
        text: "Kab tak aao ge?",
        timestamp: "5:12 PM",
      },
      {
        id: "fam-2",
        sender: "other",
        text: "Ghar aate waqt doodh aur bread le aana",
        timestamp: "5:15 PM",
      },
    ],
  },
  {
    id: "friend-zain",
    title: "Zainab",
    avatarInitials: "ZB",
    online: false,
    lastSeen: "last seen yesterday",
    subtitle: "Friend",
    category: "people",
    tag: "Friend",
    unreadCount: 0,
    lastMessage: "Notes share kar dena jab free ho",
    updatedAt: "Yesterday",
    quickReplies: ["Bhej deta hoon", "Thori dair mein share karta hoon"],
    messages: [
      {
        id: "z-1",
        sender: "other",
        text: "Notes share kar dena jab free ho",
        timestamp: "Yesterday",
      },
    ],
  },
];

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
