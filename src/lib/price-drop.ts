// Watches the price of what a group chose and tells the group when it falls.
import { getCountry } from "@/lib/country";
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const CHECK_MS = 6 * 60 * 60 * 1000;
const WATCH_MS = 30 * 24 * 60 * 60 * 1000;
// Smaller changes are not worth a message.
const WORTH = 0.98;

export interface Drop {
  thread: ChatThreadItem;
  id: string;
  text: string;
  mart: NonNullable<ChatMessageItem["mart"]>;
  products: NonNullable<ChatMessageItem["products"]>;
}

/**
 * Only results this device's owner posted are watched, so one member speaks.
 * `checked` remembers when each was last read and is updated here.
 */
export async function findDrops(threads: ChatThreadItem[], checked: Record<string, number>, now = Date.now()): Promise<Drop[]> {
  const due = threads
    .filter((thread) => thread.groupId && !thread.left)
    .flatMap((thread) =>
      thread.messages
        .filter((m) => m.sender === "buyer" && m.mart?.decides && !m.error && now - (m.sentAt ?? 0) < WATCH_MS)
        // OLX pages cannot be read.
        .filter((m) => m.products?.[0]?.sourceUrl && m.products[0].seller !== "OLX" && now - (checked[m.id] ?? 0) >= CHECK_MS)
        .map((message) => ({ thread, message }))
    )
    .slice(0, 10);
  if (!due.length) return [];

  const response = await apiFetch("/api/ai/price-check", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
    body: JSON.stringify({ urls: [...new Set(due.map(({ message }) => message.products![0].sourceUrl!))] }),
  });
  if (!response.ok) return [];
  const { prices } = (await response.json()) as { prices: Array<{ url: string; price: number; inStock?: boolean }> };

  return due.flatMap(({ thread, message }): Drop[] => {
    checked[message.id] = now;
    const product = message.products![0];
    const price = prices.find((entry) => entry.url === product.sourceUrl && entry.inStock !== false)?.price;
    // Compared with the lowest already announced, so one fall is told once.
    const known = Math.min(product.price, ...thread.messages.filter((m) => m.mart?.drop === message.id).map((m) => m.products?.[0]?.price ?? Infinity));
    if (!price || price > known * WORTH) return [];
    return [{
      thread,
      id: `msg-drop-${message.id}-${price}`,
      text: `📉 Price gir gayi: ${product.name} ab ${getCountry().currency} ${price.toLocaleString("en-US")} (pehle ${getCountry().currency} ${known.toLocaleString("en-US")}).`,
      mart: { summary: message.mart!.summary, read: 0, drop: message.id },
      products: [{ ...product, price, originalPrice: known }],
    }];
  });
}
