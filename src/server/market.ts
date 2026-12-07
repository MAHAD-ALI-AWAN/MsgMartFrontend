import type { ChatPricePoint, ChatSellerListing } from "@/data/chats";
import {
  simulatedHistory,
  simulatedListings,
  type CatalogItem,
} from "@/data/catalog";

export type PriceSource = "live" | "demo";

export interface MarketListings {
  listings: ChatSellerListing[];
  source: PriceSource;
}

export interface MarketHistory {
  points: ChatPricePoint[];
  source: PriceSource;
}

function isListing(value: unknown): value is ChatSellerListing {
  if (!value || typeof value !== "object") return false;
  const l = value as Record<string, unknown>;
  return (
    typeof l.id === "string" &&
    typeof l.seller === "string" &&
    typeof l.price === "number" &&
    typeof l.deliveryDays === "number" &&
    typeof l.deliveryFee === "number" &&
    typeof l.rating === "number" &&
    typeof l.reviews === "number" &&
    typeof l.warranty === "string" &&
    typeof l.verified === "boolean"
  );
}

/**
 * Optional real price feed. Set PRICE_FEED_URL to a service that answers
 * `GET {PRICE_FEED_URL}?productId=<id>&name=<name>` with
 * `{ "listings": ChatSellerListing[] }`. Without it (or if it fails) the
 * built-in simulated market is used and results are flagged as "demo".
 */
async function fetchLiveListings(
  item: CatalogItem
): Promise<ChatSellerListing[] | null> {
  const base = process.env.PRICE_FEED_URL;
  if (!base) return null;
  try {
    const url = new URL(base);
    url.searchParams.set("productId", item.id);
    url.searchParams.set("name", item.name);
    const res = await fetch(url, {
      headers: process.env.PRICE_FEED_KEY
        ? { Authorization: `Bearer ${process.env.PRICE_FEED_KEY}` }
        : undefined,
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const listings = (data as { listings?: unknown })?.listings;
    if (!Array.isArray(listings) || listings.length === 0) return null;
    return listings.every(isListing) ? listings : null;
  } catch {
    return null;
  }
}

export async function getListings(item: CatalogItem): Promise<MarketListings> {
  const live = await fetchLiveListings(item);
  if (live) {
    return {
      listings: [...live].sort(
        (a, b) => a.price + a.deliveryFee - (b.price + b.deliveryFee)
      ),
      source: "live",
    };
  }
  return { listings: simulatedListings(item), source: "demo" };
}

/** History is simulated until a feed provides it. */
export async function getHistory(item: CatalogItem): Promise<MarketHistory> {
  return { points: simulatedHistory(item), source: "demo" };
}
