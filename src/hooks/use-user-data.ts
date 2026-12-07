import { useCallback } from "react";
import { CHATS_DUMMY_DATA, type ChatOrder, type ChatThreadItem, type PriceAlert } from "@/data/chats";
import { useStoredState } from "@/lib/local-store";
import { advancedCreatedAt } from "@/lib/order-tracking";
import { storeKey, useSession, userKeyOf } from "@/lib/session";

const NO_STRINGS: string[] = [];
const NO_ORDERS: ChatOrder[] = [];
const NO_ALERTS: PriceAlert[] = [];

export function useUserKey(): string {
  return userKeyOf(useSession());
}

export function useThreadsStore() {
  const userKey = useUserKey();
  const [threads, setThreads] = useStoredState<ChatThreadItem[]>(
    storeKey(userKey, "threads"),
    CHATS_DUMMY_DATA
  );
  return { userKey, threads, setThreads };
}

export function useWishlist() {
  const userKey = useUserKey();
  const [wishlist, setWishlist] = useStoredState<string[]>(
    storeKey(userKey, "wishlist"),
    NO_STRINGS
  );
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

export function useAlerts() {
  const userKey = useUserKey();
  const [alerts, setAlerts] = useStoredState<PriceAlert[]>(
    storeKey(userKey, "alerts"),
    NO_ALERTS
  );
  return { alerts, setAlerts };
}

export function useOrders() {
  const userKey = useUserKey();
  const [orders, setOrders] = useStoredState<ChatOrder[]>(
    storeKey(userKey, "orders"),
    NO_ORDERS
  );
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
