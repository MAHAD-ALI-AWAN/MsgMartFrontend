import type { ChatProductCard } from "@/data/chats";

/** A WhatsApp link with the product written out; the buyer picks whom to send it to. */
export function whatsAppLink(product: Pick<ChatProductCard, "name" | "price" | "currency" | "seller" | "sourceUrl">) {
  const lines = [product.name, `${product.currency} ${product.price.toLocaleString("en-US")} at ${product.seller}`, product.sourceUrl];
  return `https://wa.me/?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
}
