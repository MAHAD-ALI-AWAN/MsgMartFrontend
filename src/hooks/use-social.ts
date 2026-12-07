"use client";

import { useCallback } from "react";
import { useStoredState } from "@/lib/local-store";
import { storeKey, useSession, userKeyOf } from "@/lib/session";

export interface StatusItem {
  id: string;
  text: string;
  imageUrl?: string;
  privacy: "public" | "followers" | "private";
  createdAt: string;
}

export interface SocialPost {
  id: string;
  author: string;
  avatar?: string;
  text: string;
  productId?: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface UserSettings {
  language: "en" | "ur";
  currency: "PKR";
  emailAlerts: boolean;
  pushAlerts: boolean;
  priceAlerts: boolean;
  orderAlerts: boolean;
  socialPrivacy: "public" | "followers" | "private";
  compactMode: boolean;
  dominanceThresholdLow: number;
  dominanceThresholdMedium: number;
  dominanceThresholdHigh: number;
}

export interface AppNotification {
  id: string;
  type: "order" | "price" | "social" | "reward";
  title: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface LockedDealItem {
  id: string;
  productId: string;
  productName: string;
  currency: string;
  seller: string;
  price: number;
  deliveryFee: number;
  deliveryDays: number;
  rating: number;
  reviews: number;
  warranty: string;
  verified: boolean;
  lowestTotal: number;
  lockedAt: string;
}

const NO_STATUSES: StatusItem[] = [];
const NO_POSTS: SocialPost[] = [];
const NO_CART: CartItem[] = [];
const NO_NOTIFICATIONS: AppNotification[] = [];

const DEFAULT_SETTINGS: UserSettings = {
  language: "en",
  currency: "PKR",
  emailAlerts: true,
  pushAlerts: true,
  priceAlerts: true,
  orderAlerts: true,
  socialPrivacy: "public",
  compactMode: false,
  dominanceThresholdLow: 0.3,
  dominanceThresholdMedium: 0.45,
  dominanceThresholdHigh: 0.65,
};

export function useUserKey() {
  return userKeyOf(useSession());
}

export function useStatuses() {
  const key = storeKey(useUserKey(), "statuses");
  const [statuses, setStatuses] = useStoredState<StatusItem[]>(key, NO_STATUSES);
  const addStatus = useCallback((status: Omit<StatusItem, "id" | "createdAt">) => {
    const item: StatusItem = {
      ...status,
      id: `status-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setStatuses((prev) => [item, ...prev].slice(0, 20));
  }, [setStatuses]);
  const removeStatus = useCallback((id: string) => {
    setStatuses((prev) => prev.filter((item) => item.id !== id));
  }, [setStatuses]);
  return { statuses, addStatus, removeStatus };
}

export function useSocialFeed() {
  const key = storeKey(useUserKey(), "feed");
  const [posts, setPosts] = useStoredState<SocialPost[]>(key, NO_POSTS);
  const addPost = useCallback((post: Omit<SocialPost, "id" | "createdAt" | "likes" | "liked" | "comments">) => {
    setPosts((prev) => [{
      ...post,
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      likes: 0,
      liked: false,
      comments: 0,
    }, ...prev]);
  }, [setPosts]);
  const toggleLike = useCallback((id: string) => {
    setPosts((prev) => prev.map((post) => post.id === id ? {
      ...post,
      liked: !post.liked,
      likes: post.likes + (post.liked ? -1 : 1),
    } : post));
  }, [setPosts]);
  return { posts, addPost, toggleLike };
}

export function useCart() {
  const key = storeKey(useUserKey(), "cart");
  const [items, setItems] = useStoredState<CartItem[]>(key, NO_CART);
  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) => quantity <= 0
      ? prev.filter((item) => item.productId !== productId)
      : prev.map((item) => item.productId === productId ? { ...item, quantity } : item));
  }, [setItems]);
  const addItem = useCallback((productId: string) => {
    setItems((prev) => prev.some((item) => item.productId === productId)
      ? prev.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item)
      : [...prev, { productId, quantity: 1 }]);
  }, [setItems]);
  const clearCart = useCallback(() => setItems([]), [setItems]);
  return { items, addItem, setQuantity, clearCart };
}

export function useSettings() {
  const key = storeKey(useUserKey(), "settings");
  const [settings, setSettings] = useStoredState<UserSettings>(key, DEFAULT_SETTINGS);
  return { settings, setSettings };
}

export function useNotifications() {
  const key = storeKey(useUserKey(), "notifications");
  const [notifications, setNotifications] = useStoredState<AppNotification[]>(key, NO_NOTIFICATIONS);
  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((item) => item.id === id ? { ...item, read: true } : item));
  }, [setNotifications]);
  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, [setNotifications]);
  const addNotification = useCallback((item: Pick<AppNotification, "type" | "title" | "text">) => {
    setNotifications((prev) => [
      { ...item, id: `note-${Date.now()}-${prev.length}`, createdAt: new Date().toISOString(), read: false },
      ...prev,
    ].slice(0, 50));
  }, [setNotifications]);
  return { notifications, markRead, markAllRead, addNotification };
}

export function useLockedDeals() {
  const key = storeKey(useUserKey(), "locked-deals");
  const [deals, setDeals] = useStoredState<LockedDealItem[]>(key, []);
  const lockDeal = useCallback((deal: Omit<LockedDealItem, "id" | "lockedAt">) => {
    setDeals((prev) => [
      { ...deal, id: `deal-${Date.now()}`, lockedAt: new Date().toISOString() },
      ...prev.filter((item) => item.productId !== deal.productId),
    ]);
  }, [setDeals]);
  const removeDeal = useCallback((id: string) => setDeals((prev) => prev.filter((deal) => deal.id !== id)), [setDeals]);
  const clearDeals = useCallback(() => setDeals([]), [setDeals]);
  return { deals, lockDeal, removeDeal, clearDeals };
}
