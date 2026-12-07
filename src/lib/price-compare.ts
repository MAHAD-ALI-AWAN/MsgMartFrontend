import type {
  ChatPriceFilters,
  ChatSellerListing,
} from "@/data/chats";

export const FAST_DELIVERY_DAYS = 3;

export function applyFilters(
  listings: ChatSellerListing[],
  filters: Partial<ChatPriceFilters>
): ChatSellerListing[] {
  return listings.filter(
    (l) =>
      (!filters.verifiedOnly || l.verified) &&
      (!filters.freeDelivery || l.deliveryFee === 0) &&
      (!filters.fastDelivery || l.deliveryDays <= FAST_DELIVERY_DAYS)
  );
}

export function totalCost(listing: ChatSellerListing): number {
  return listing.price + listing.deliveryFee;
}

export interface ComparisonInsights {
  lowest: ChatSellerListing;
  highest: ChatSellerListing;
  averagePrice: number;
  /** Difference between the highest and the lowest total. */
  spread: number;
}

/** Listings ordered from the lowest total cost to the highest. */
export function sortByTotal(
  listings: ChatSellerListing[]
): ChatSellerListing[] {
  return [...listings].sort((a, b) => totalCost(a) - totalCost(b));
}

export function analyzeListings(
  listings: ChatSellerListing[]
): ComparisonInsights {
  const sorted = sortByTotal(listings);
  const lowest = sorted[0];
  const highest = sorted[sorted.length - 1];
  const averagePrice = Math.round(
    listings.reduce((sum, l) => sum + totalCost(l), 0) / listings.length
  );
  return {
    lowest,
    highest,
    averagePrice,
    spread: totalCost(highest) - totalCost(lowest),
  };
}

export function formatDelivery(listing: ChatSellerListing): string {
  const days =
    listing.deliveryDays === 1 ? "1 day" : `${listing.deliveryDays} days`;
  return listing.deliveryFee === 0
    ? `${days} · Free`
    : `${days} · +${listing.deliveryFee.toLocaleString()}`;
}
