"use client";

// Sellers' shops, each shown as its own chat in the list, next to MsgMart Store.
import { useEffect, useState } from "react";
import { STORE_THREAD, type ChatThreadItem } from "@/data/chats";
import { useSession } from "@/lib/session";
import { opensText, shopStanding, storeApi, type ShopInfo } from "@/lib/store";

const LOOK_EVERY = 60 * 1000;

export const shopThreadId = (shopId: number) => `shop-${shopId}`;

const threadOf = (shop: ShopInfo): ChatThreadItem => ({
  ...STORE_THREAD,
  id: shopThreadId(shop.id),
  shopId: shop.id,
  title: shop.name,
  avatarInitials: shop.emoji,
  subtitle: [shop.open === false ? `Closed · ${opensText(shop.opensAt)}` : "", shopStanding(shop), shop.verified ? "✔ Verified" : "Shop", shop.city].filter(Boolean).join(" · "),
  tag: "Shop",
  lastMessage: shop.about || "Shop by category and order",
});

export function useShopThreads() {
  const signedIn = Boolean(useSession()?.accessToken);
  const [threads, setThreads] = useState<ChatThreadItem[]>([]);

  useEffect(() => {
    if (!signedIn) return;
    const look = () =>
      Promise.all([storeApi<{ shops: ShopInfo[] }>("shops"), storeApi<Record<string, number>>("shops/unread").catch(() => ({}) as Record<string, number>)]).then(
        // A seller's unread reply shows on the shop's chat.
        ([{ shops }, unread]) => setThreads(shops.map((shop) => ({ ...threadOf(shop), ...(unread[shop.id] ? { unreadCount: unread[shop.id], lastMessage: "New reply from the seller" } : {}) }))),
        () => undefined,
      );
    void look();
    const timer = window.setInterval(look, LOOK_EVERY);
    window.addEventListener("msgmart:shop-read", look);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("msgmart:shop-read", look);
    };
  }, [signedIn]);

  return signedIn ? threads : [];
}
