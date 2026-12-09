"use client";

import { createContext, useContext } from "react";
import type { ChatDealSelection, ChatMessageItem, ChatOrder, ChatSpecCategory } from "@/data/chats";

export interface SpecFormSubmission {
  category: ChatSpecCategory;
  prompt: string;
  preferences: Record<string, unknown>;
}

export interface ChatActions {
  sendText: (text: string) => void;
  submitSpecForm: (submission: SpecFormSubmission) => void;
  enrichProduct: (input: {
    messageId: string;
    productId?: string;
    sourceUrl?: string;
    productName: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  orders: ChatOrder[];
  startCheckout: (messageId: string, selection: ChatDealSelection) => void;
  advanceOrder: (orderId: string) => void;
  retry: (messageId: string, text: string) => void;
  replyTo: (message: ChatMessageItem) => void;
  edit: (message: ChatMessageItem) => void;
  forward: (message: ChatMessageItem) => void;
  star: (message: ChatMessageItem) => void;
  react: (message: ChatMessageItem, emoji: string) => void;
  /** On the group decision board. */
  vote: (message: ChatMessageItem, choice: number) => void;
  /** Ends the vote on an answer this device's owner asked for. */
  decide: (message: ChatMessageItem) => void;
  remove: (message: ChatMessageItem, everyone: boolean) => void;
  lockSeller: (messageId: string, productName: string, currency: string, listing: import("@/data/chats").ChatSellerListing, lowestTotal: number) => void;
  showLocalComparison: (messageId: string, product: import("@/data/chats").ChatProductCard) => void;
}

const ChatActionsContext = createContext<ChatActions | null>(null);

export const ChatActionsProvider = ChatActionsContext.Provider;

export function useChatActions(): ChatActions {
  const value = useContext(ChatActionsContext);
  if (!value) {
    throw new Error("useChatActions must be used inside ChatActionsProvider");
  }
  return value;
}
