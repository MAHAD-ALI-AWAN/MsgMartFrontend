import type { ChatPricePoint, ChatSellerListing } from "@/data/chats";
import { sortByTotal, totalCost } from "@/lib/price-compare";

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

export const AI_CATALOG: CatalogItem[] = [
  { id: "pulse-anc", category: "headphones", name: "Pulse ANC Pro Wireless", price: 8200, originalPrice: 8900, stockLabel: "In Stock", specSummary: "40h battery · Hybrid ANC · USB-C" },
  { id: "aerobass", category: "headphones", name: "AeroBass Studio Over-Ear", price: 7400, originalPrice: 7900, stockLabel: "6 Left", specSummary: "35h battery · Foldable · Low latency" },
  { id: "budslite", category: "headphones", name: "BudsLite True Wireless", price: 3200, originalPrice: 3600, stockLabel: "In Stock", specSummary: "24h with case · IPX4 · Touch controls" },
  { id: "strider", category: "shoes", name: "Strider Mesh Runner v2", price: 6300, originalPrice: 6800, stockLabel: "In Stock", specSummary: "Breathable knit · 245g · Daily run" },
  { id: "cloudflex", category: "shoes", name: "CloudFlex Road Pro", price: 7200, originalPrice: 7700, stockLabel: "In Stock", specSummary: "High-rebound foam · Grip sole" },
  { id: "trailgrip", category: "shoes", name: "TrailGrip Hiker", price: 9400, originalPrice: 10200, stockLabel: "4 Left", specSummary: "Waterproof · Rugged sole · Ankle support" },
  { id: "smartdesk", category: "desk", name: "SmartDesk Wireless Combo", price: 6900, originalPrice: 7500, stockLabel: "In Stock", specSummary: "Quiet keys · Precision mouse · Dual mode" },
  { id: "mechk84", category: "desk", name: "Mech K84 Keyboard", price: 9500, originalPrice: 10500, stockLabel: "In Stock", specSummary: "Hot-swap switches · RGB · 84 keys" },
  { id: "spark5g", category: "phone", name: "Spark Lite 5G", price: 28500, originalPrice: 30500, stockLabel: "In Stock", specSummary: "128GB · 5000mAh · 90Hz display" },
  { id: "novax5", category: "phone", name: "Nova X5 Dual SIM", price: 42900, originalPrice: 45900, stockLabel: "3 Left", specSummary: "256GB · 50MP camera · Fast charge" },
  { id: "fitpulse", category: "watch", name: "FitPulse Band 3", price: 5200, originalPrice: 5800, stockLabel: "In Stock", specSummary: "14-day battery · SpO2 · Water resistant" },
  { id: "orbit", category: "watch", name: "Orbit Smartwatch S", price: 11900, originalPrice: 12900, stockLabel: "In Stock", specSummary: "AMOLED · GPS · Calls on wrist" },
  { id: "slimbook", category: "laptop", name: "SlimBook 14 Core i5", price: 89900, originalPrice: 96000, stockLabel: "2 Left", specSummary: "16GB RAM · 512GB SSD · 1.3kg" },
];

export function findCatalogItem(id?: string): CatalogItem | undefined {
  return id ? AI_CATALOG.find((item) => item.id === id) : undefined;
}

const SELLER_PROFILES = [
  { id: "bazaar-direct", seller: "Bazaar Direct", factor: 0.955, days: 6, fee: 250, rating: 3.7, reviews: 95, warranty: "3 months", verified: false },
  { id: "techhub", seller: "TechHub PK", factor: 0.985, days: 3, fee: 150, rating: 4.6, reviews: 860, warranty: "12 months", verified: true },
  { id: "pricepoint", seller: "PricePoint PK", factor: 1, days: 2, fee: 0, rating: 4.5, reviews: 1240, warranty: "12 months", verified: true },
  { id: "gadget-galaxy", seller: "Gadget Galaxy", factor: 1.04, days: 2, fee: 0, rating: 4.4, reviews: 530, warranty: "6 months", verified: true },
  { id: "citymart", seller: "CityMart Online", factor: 1.07, days: 4, fee: 0, rating: 4.2, reviews: 310, warranty: "6 months", verified: true },
  { id: "shopnest", seller: "ShopNest", factor: 1.12, days: 3, fee: 0, rating: 4.3, reviews: 420, warranty: "12 months", verified: true },
] as const;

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

/**
 * Simulated market movement. Today is anchored at 1 so current prices stay
 * stable; earlier days wobble around it to give the history chart a shape.
 */
function marketFactor(productId: string, daysAgo: number): number {
  if (daysAgo === 0) return 1;
  const phase = (hashString(productId) % 100) / 10;
  const wave =
    Math.sin((daysAgo + phase) / 4.2) * 0.035 +
    Math.sin((daysAgo * 1.9 + phase) / 2.3) * 0.012;
  const noise =
    (((hashString(`${productId}:${daysAgo}`) % 9) - 4) / 4) * 0.004;
  return 1 + wave + noise;
}

/** Simulated seller listings (lowest total first) for a product. */
export function simulatedListings(
  item: CatalogItem,
  daysAgo = 0
): ChatSellerListing[] {
  const factor = marketFactor(item.id, daysAgo);
  return sortByTotal(
    SELLER_PROFILES.map((profile) => {
      const jitter = ((hashString(`${item.id}:${profile.id}`) % 7) - 3) * 0.004;
      return {
        id: profile.id,
        seller: profile.seller,
        price: roundTo50(item.price * (profile.factor + jitter) * factor),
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

function isoDate(daysAgo: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

/** Lowest delivered price per day for the last `days` days, oldest first. */
export function simulatedHistory(
  item: CatalogItem,
  days = 30
): ChatPricePoint[] {
  const points: ChatPricePoint[] = [];
  for (let daysAgo = days - 1; daysAgo >= 0; daysAgo--) {
    points.push({
      date: isoDate(daysAgo),
      price: totalCost(simulatedListings(item, daysAgo)[0]),
    });
  }
  return points;
}
