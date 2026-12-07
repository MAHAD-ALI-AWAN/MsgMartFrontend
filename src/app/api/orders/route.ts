import { randomUUID } from "node:crypto";
import { CURRENCY, findCatalogItem } from "@/data/catalog";
import type { ChatOrder } from "@/data/chats";
import { orderPlacedReply } from "@/server/ai-engine";
import { getListings } from "@/server/market";
import { cleanString, validateCheckout } from "@/server/validate";
import { totalCost } from "@/lib/price-compare";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const input = (typeof body === "object" && body !== null ? body : {}) as Record<
    string,
    unknown
  >;

  const checkout = validateCheckout(input);
  if (!checkout.ok) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: checkout.errors },
      { status: 400 }
    );
  }

  // The price is always re-read on the server; the client's price is ignored.
  const item = findCatalogItem(cleanString(input.productId, 60));
  if (!item) {
    return Response.json({ error: "Unknown product." }, { status: 400 });
  }
  const market = await getListings(item);
  const sellerId = cleanString(input.sellerId, 80);
  const listing = market.listings.find((l) => l.id === sellerId);
  if (!listing) {
    return Response.json(
      { error: "That seller is no longer available. Please pick again." },
      { status: 409 }
    );
  }

  const order: ChatOrder = {
    id: `MM-${randomUUID().slice(0, 8).toUpperCase()}`,
    productId: item.id,
    productName: item.name,
    currency: CURRENCY,
    seller: listing.seller,
    price: listing.price,
    deliveryFee: listing.deliveryFee,
    total: totalCost(listing),
    deliveryDays: listing.deliveryDays,
    payment: checkout.payment,
    customer: checkout.customer,
    createdAt: new Date().toISOString(),
  };

  const lang = input.lang === "ur" ? "ur" : "en";
  return Response.json({ order, reply: orderPlacedReply(lang, order) });
}
