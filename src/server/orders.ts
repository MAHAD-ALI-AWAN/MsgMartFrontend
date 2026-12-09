// Runs in the server build and, in the phone app, in the app itself.
import { refuseSignedOut } from "@/server/auth";
import type { AiReply, Lang } from "@/data/ai-types";
import { CURRENCY } from "@/data/catalog";
import type { ChatOrder } from "@/data/chats";
import { tr } from "@/data/lang";
import { readCatalog } from "@/server/catalog";
import { getListings } from "@/server/market";
import { cleanString, validateCheckout } from "@/server/validate";
import { totalCost } from "@/lib/price-compare";
import { nowTime } from "@/lib/time";

/** The message shown in the chat once an order is placed. */
function orderPlacedReply(lang: Lang, order: ChatOrder): AiReply {
  const total = `${CURRENCY} ${order.total.toLocaleString("en-US")}`;
  const days = `${order.deliveryDays} ${order.deliveryDays === 1 ? "day" : "days"}`;
  return {
    message: {
      id: `ai-rep-${Date.now()}`,
      sender: "other",
      timestamp: nowTime(),
      text: tr(
        lang,
        `Order ${order.id} placed: ${order.productName} from ${order.seller}, total ${total}. Expected delivery in about ${days}. Demo checkout: no real payment was taken.`,
        `Order ${order.id} ho gaya: ${order.productName}, ${order.seller} se, total ${total}. Delivery takreeban ${order.deliveryDays} din mein. Demo checkout: koi real payment nahi li gayi.`
      ),
      order,
    },
    quickReplies: ["My orders", "My wishlist", "Running shoes under 8k"],
    lang,
  };
}

export async function placeOrder(request: Request) {
  const refused = await refuseSignedOut(request);
  if (refused) return refused;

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
  const catalog = await readCatalog(request);
  if (!catalog) {
    return Response.json({ error: "Products could not be loaded. Please try again." }, { status: 502 });
  }
  const productId = cleanString(input.productId, 60);
  const item = catalog.products.find((product) => product.id === productId);
  if (!item) {
    return Response.json({ error: "Unknown product." }, { status: 400 });
  }
  const market = await getListings(item, catalog.sellers);
  const sellerId = cleanString(input.sellerId, 80);
  const listing = market.listings.find((l) => l.id === sellerId);
  if (!listing) {
    return Response.json(
      { error: "That seller is no longer available. Please pick again." },
      { status: 409 }
    );
  }

  const order: ChatOrder = {
    id: `MM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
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
