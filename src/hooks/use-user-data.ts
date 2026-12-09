import { useCallback, useMemo } from "react";
import { CHATS_DUMMY_DATA, REMOVED_THREAD_IDS, type ChatOrder, type ChatProductCard, type ChatThreadItem, type PriceAlert } from "@/data/chats";
import { useStoredState } from "@/lib/local-store";
import { useSyncedList } from "@/hooks/use-synced-list";
import { advancedCreatedAt } from "@/lib/order-tracking";
import { storeKey, useSession, userKeyOf } from "@/lib/session";

const NO_STRINGS: string[] = [];
const NO_ORDERS: ChatOrder[] = [];
const NO_ALERTS: PriceAlert[] = [];
const NO_SAVED: SavedProduct[] = [];
const MAX_SAVED = 30;

export type SavedProduct = ChatProductCard & { sourceUrl: string; savedAt: string };

export function useUserKey(): string {
  return userKeyOf(useSession());
}

export function useThreadsStore() {
  const userKey = useUserKey();
  const [stored, setThreads] = useStoredState<ChatThreadItem[]>(
    storeKey(userKey, "threads"),
    CHATS_DUMMY_DATA
  );
  const threads = useMemo(() => stored.filter((thread) => !REMOVED_THREAD_IDS.includes(thread.id)), [stored]);
  return { userKey, threads, setThreads };
}

export function useWishlist() {
  const { items: wishlist, setItems: setWishlist } = useSyncedList<string>("wishlist", NO_STRINGS);
  const toggleWishlist = useCallback(
    (productId: string) =>
      setWishlist((prev) =>
        prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId]
      ),
    [setWishlist]
  );
  return { wishlist, setWishlist, toggleWishlist };
}

/** Live store products the buyer kept for later. */
export function useSavedProducts() {
  const { items: saved, setItems: setSaved } = useSyncedList<SavedProduct>("saved", NO_SAVED);
  const toggleSaved = useCallback(
    (product: ChatProductCard) => {
      const url = product.sourceUrl;
      if (!url) return;
      setSaved((prev) => {
        if (prev.some((item) => item.sourceUrl === url)) return prev.filter((item) => item.sourceUrl !== url);
        // Review text and photos are left out to keep browser storage small.
        const kept = { ...product, reviews: undefined, imageUrls: undefined };
        return [{ ...kept, id: url, sourceUrl: url, savedAt: new Date().toISOString() }, ...prev].slice(0, MAX_SAVED);
      });
    },
    [setSaved]
  );
  return { saved, toggleSaved };
}

export function useAlerts() {
  const { items: alerts, setItems: setAlerts } = useSyncedList<PriceAlert>("alerts", NO_ALERTS);
  return { alerts, setAlerts };
}

export function useOrders() {
  const { items: orders, setItems: setOrders } = useSyncedList<ChatOrder>("orders", NO_ORDERS);
  /** Demo helper: jump an order to its next tracking step. */
  const advanceOrder = useCallback(
    (orderId: string) =>
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const createdAt = advancedCreatedAt(order, Date.now());
          return createdAt ? { ...order, createdAt } : order;
        })
      ),
    [setOrders]
  );
  return { orders, setOrders, advanceOrder };
}
