import type { ChatSellerListing } from "@/data/chats";
import { sortByTotal } from "@/lib/price-compare";

export type Category =
  | "headphones"
  | "shoes"
  | "desk"
  | "phone"
  | "watch"
  | "laptop";

export interface CatalogItem {
  id: string;
  category: Category;
  name: string;
  /** Typical market price; simulated seller prices are derived from it. */
  price: number;
  originalPrice: number;
  stockLabel: string;
  specSummary: string;
}

export const CURRENCY = "PKR";

export const CATEGORY_LABEL: Record<Category, { en: string; ur: string }> = {
  headphones: { en: "headphones", ur: "headphones" },
  shoes: { en: "running shoes", ur: "joote" },
  desk: { en: "desk accessories", ur: "desk accessories" },
  phone: { en: "phones", ur: "phones" },
  watch: { en: "smart watches & bands", ur: "smart watches aur bands" },
  laptop: { en: "laptops", ur: "laptops" },
};

export const CATEGORY_KEYWORDS: Record<Category, string[]> = {
  headphones: ["headphone", "headset", "earbud", "earphone", "anc", "airpod", "buds"],
  shoes: ["shoe", "sneaker", "runner", "running", "joota", "jutay", "joote"],
  desk: ["keyboard", "mouse", "combo", "desk"],
  phone: ["phone", "mobile", "smartphone"],
  watch: ["watch", "band", "smartwatch"],
  laptop: ["laptop", "notebook"],
};

/** A demo seller, as saved in the database. */
export interface SellerProfile {
  id: string;
  seller: string;
  factor: number;
  days: number;
  fee: number;
  rating: number;
  reviews: number;
  warranty: string;
  verified: boolean;
}

export function roundTo50(value: number): number {
  return Math.round(value / 50) * 50;
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** Simulated seller listings (lowest total first) for a product. */
export function simulatedListings(
  item: CatalogItem,
  sellers: SellerProfile[]
): ChatSellerListing[] {
  return sortByTotal(
    sellers.map((profile) => {
      const jitter = ((hashString(`${item.id}:${profile.id}`) % 7) - 3) * 0.004;
      return {
        id: profile.id,
        seller: profile.seller,
        price: roundTo50(item.price * (profile.factor + jitter)),
        deliveryDays: profile.days,
        deliveryFee: profile.fee,
        rating: profile.rating,
        reviews: profile.reviews,
        warranty: profile.warranty,
        verified: profile.verified,
      };
    })
  );
}
