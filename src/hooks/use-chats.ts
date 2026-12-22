"use client";

import { getCountry } from "@/lib/country";
import { useEffect, useRef, useState } from "react";
import {
  CHATS_DUMMY_DATA,
  STORE_THREAD,
  sendChatMessageApi,
  type ChatDealSelection,
  type ChatMessageItem,
  type ChatOrder,
  type ChatThreadItem,
  type ChatProductCard,
} from "@/data/chats";
import type { AiContext, AiEffect, AiReply } from "@/data/ai-types";
import type {
  ChatActions,
  SpecFormSubmission,
} from "@/components/chats/ChatActionsContext";
import type { FilterTab } from "@/components/chats/types";
import {
  useAlerts,
  useOrders,
  useThreadsStore,
  useWishlist,
} from "@/hooks/use-user-data";
import { useLockedDeals } from "@/hooks/use-social";
import { usePriceWatch } from "@/hooks/use-price-watch";
import { usePeerChat } from "@/hooks/use-peer-chat";
import { useShopThreads } from "@/hooks/use-shop-threads";
import { groupThreadId, isPeople, peerThreadId } from "@/lib/e2ee/apply";
import { eraseFromBackup } from "@/lib/e2ee/auto-backup";
import { showNotification } from "@/lib/notify";
import { nowTime } from "@/lib/time";
import { toSearchImage } from "@/lib/photo";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const AI_THREAD_ID = "ai-shopper";
const MIN_TYPING_MS = 500;
const MAX_MESSAGES_PER_THREAD = 200;
const MAX_TEXT = 500;
// Messages between people may be longer than questions to the AI.
const MAX_PEER_TEXT = 2000;
const AUTO_SYNC_CONCURRENCY = 2;

export interface CheckoutTarget {
  messageId: string;
  selection: ChatDealSelection;
}

export type PlaceOrderResult =
  | { ok: true }
  | { ok: false; error: string; fields?: Record<string, string> };

export interface CheckoutForm {
  name: string;
  phone: string;
  address: string;
  city: string;
  payment: ChatOrder["payment"];
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** A clean AI thread without the demo conversation. */
function freshThread(threadId: string): ChatThreadItem | undefined {
  const original = CHATS_DUMMY_DATA.find((t) => t.id === threadId);
  if (!original) return undefined;
  if (!original.isAi) return original;
  const greeting: ChatMessageItem = {
    id: "ai-greeting",
    sender: "other",
    text: "Hi! Ask me about products, current prices, comparisons, availability, or shopping options. I can search the web and remember this chat.",
    timestamp: nowTime(),
  };
  return {
    ...original,
    unreadCount: 0,
    lastMessage: greeting.text,
    lastMessageFromBuyer: false,
    updatedAt: nowTime(),
    quickReplies: [
      `Find a phone under ${getCountry().currency} 50000`,
      `Compare laptops under ${getCountry().currency} 150000`,
      `Show earbud deals under ${getCountry().currency} 10000`,
      "Help me choose a product",
    ],
    messages: [greeting],
  };
}

function appendMessages(
  thread: ChatThreadItem,
  messages: ChatMessageItem[],
  patch: Partial<ChatThreadItem> = {}
): ChatThreadItem {
  const last = messages[messages.length - 1];
  return {
    ...thread,
    lastMessage: last.text || `${last.products?.length ?? 0} products found`,
    lastMessageFromBuyer: last.sender === "buyer",
    updatedAt: last.timestamp,
    ...patch,
    messages: [...thread.messages, ...messages].slice(-MAX_MESSAGES_PER_THREAD),
  };
}

const TOO_FAST = "You are sending messages very quickly. Please wait a minute and try again.";

export function useChats(initialQuery: string) {
  const { userKey, threads, setThreads } = useThreadsStore();
  const { wishlist, setWishlist, toggleWishlist } = useWishlist();
  const { alerts, setAlerts } = useAlerts();
  const { orders, setOrders, advanceOrder } = useOrders();
  const { lockDeal, clearDeals } = useLockedDeals();

  const [activeThreadId, setActiveThreadId] = useState<string>(AI_THREAD_ID);
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(
    Boolean(initialQuery)
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  // One unsent draft per chat, so it can never be sent to someone else.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const messageText = drafts[activeThreadId] ?? "";
  const setMessageText = (value: React.SetStateAction<string>) =>
    setDrafts((prev) => ({
      ...prev,
      [activeThreadId]: typeof value === "function" ? value(prev[activeThreadId] ?? "") : value,
    }));
  const [pendingAi, setPendingAi] = useState<number>(0);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );
  const [location, setLocation] = useState<AiContext["location"]>(undefined);
  const [syncingMessageIds, setSyncingMessageIds] = useState<
    Record<string, boolean>
  >({});
  const autoSyncQueue = useRef<Set<string>>(new Set());
  const [forwarding, setForwarding] = useState<ChatMessageItem | null>(null);

  const shops = useShopThreads();
  const listed = [...threads, STORE_THREAD, ...shops];
  const activeThread =
    listed.find((t) => t.id === activeThreadId) ?? threads[0];
  const peer = usePeerChat({
    setThreads,
    activeThread,
    // On phones the list covers the conversation until a chat is opened.
    conversationShown: mobileShowChat || (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches),
  });
  const isAiTyping = pendingAi > 0;

  const matching = listed.filter((thread) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      thread.title.toLowerCase().includes(q) ||
      thread.lastMessage.toLowerCase().includes(q) ||
      thread.subtitle.toLowerCase().includes(q) ||
      (q.length > 1 && thread.messages.some((message) => message.text.toLowerCase().includes(q)));

    if (!matchesSearch) return false;
    // Locked chats are only in "Locked chats", never in the list or in a search.
    if (thread.locked) return false;
    // Archived chats stay out of the way unless asked for.
    if (activeFilter === "archived") return Boolean(thread.archived);
    if (thread.archived && !q) return false;
    if (activeFilter === "unread") return thread.unreadCount > 0;
    if (activeFilter === "ai") return thread.category === "ai";
    if (activeFilter === "people") return thread.category === "people";
    return true;
  });
  // Pinned first, then the assistant, then whoever wrote last.
  const rank = (thread: ChatThreadItem) => (thread.pinned ? 2 : thread.isAi || thread.isStore ? 1 : 0);
  const filteredThreads = [...matching].sort((a, b) => rank(b) - rank(a) || (b.lastAt ?? 0) - (a.lastAt ?? 0));

  /** Latest selection that has not been checked out yet. */
  function findOpenSelection(thread: ChatThreadItem): CheckoutTarget | null {
    for (let i = thread.messages.length - 1; i >= 0; i--) {
      const msg = thread.messages[i];
      if (msg.selection) {
        return msg.selection.orderId
          ? null
          : { messageId: msg.id, selection: msg.selection };
      }
    }
    return null;
  }

  function buildContext(thread: ChatThreadItem): AiContext {
    const openSelection = findOpenSelection(thread);
    let recentProducts:
      | Array<{ name: string; seller: string; price: number; currency: string; sourceUrl?: string }>
      | undefined;
    for (let i = thread.messages.length - 1; i >= 0; i--) {
      const products = thread.messages[i].products;
      if (products?.length) {
        recentProducts = products.map((product) => ({
          name: product.name,
          seller: product.seller,
          price: product.price,
          currency: product.currency,
          sourceUrl: product.sourceUrl,
        }));
        break;
      }
    }
    return {
      location,
      hasOpenSelection: Boolean(openSelection),
      selectedListing: openSelection
        ? {
            seller: openSelection.selection.listing.seller,
            price: openSelection.selection.listing.price,
            deliveryFee: openSelection.selection.listing.deliveryFee,
            deliveryDays: openSelection.selection.listing.deliveryDays,
            warranty: openSelection.selection.listing.warranty,
            verified: openSelection.selection.listing.verified,
          }
        : undefined,
      selectedProductName: openSelection?.selection.productName,
      recentProducts,
      wishlist,
      orders,
      alerts,
    };
  }

  function updateThread(
    threadId: string,
    update: (thread: ChatThreadItem) => ChatThreadItem
  ) {
    setThreads((prev) =>
      prev.map((thread) => (thread.id === threadId ? update(thread) : thread))
    );
  }

  function applyEffects(thread: ChatThreadItem, effects: AiEffect[]) {
    for (const effect of effects) {
      if (effect.type === "wishlist-add") {
        setWishlist((prev) =>
          prev.includes(effect.productId) ? prev : [...prev, effect.productId]
        );
      } else if (effect.type === "wishlist-remove") {
        setWishlist((prev) => prev.filter((id) => id !== effect.productId));
      } else if (effect.type === "alert-add") {
        setAlerts((prev) => [
          ...prev.filter((a) => a.productId !== effect.alert.productId),
          effect.alert,
        ]);
      } else if (effect.type === "alert-remove") {
        setAlerts((prev) => prev.filter((a) => a.id !== effect.alertId));
      } else if (effect.type === "open-checkout") {
        setCheckoutTarget(findOpenSelection(thread));
      }
    }
  }

  function setMessageSyncing(messageId: string, value: boolean) {
    setSyncingMessageIds((prev) => {
      if (value) {
        if (prev[messageId]) return prev;
        return { ...prev, [messageId]: true };
      }
      if (!prev[messageId]) return prev;
      const rest = { ...prev };
      delete rest[messageId];
      return rest;
    });
  }

  async function askAi(
    thread: ChatThreadItem,
    text: string,
    extraContext?: Record<string, unknown>,
    image?: string
  ) {
    const threadId = thread.id;
    const context = {
      ...buildContext(thread),
      ...(extraContext ?? {}),
    };
    setPendingAi((n) => n + 1);
    try {
      const [res] = await Promise.all([
        apiFetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAccessToken()}`,
          },
          body: JSON.stringify({ text, context, image }),
        }),
        sleep(MIN_TYPING_MS),
      ]);
      if (!res.ok) throw new Error(res.status === 429 ? TOO_FAST : `AI request failed (${res.status})`);
      const data = (await res.json()) as AiReply;
      const message: ChatMessageItem = {
        ...data.message,
        id: newId("ai"),
        timestamp: nowTime(),
      };
      updateThread(threadId, (t) =>
        appendMessages(t, [message], { quickReplies: data.quickReplies })
      );
      // Like a messenger: tell the buyer about a reply they are not looking at.
      if (document.hidden) {
        void showNotification(thread.title, message.text || `Found ${message.products?.length ?? 0} options for you.`);
      }
      if (message.products?.length) {
        setMessageSyncing(message.id, true);
        void (async () => {
          try {
            await autoSyncProducts(message);
          } finally {
            setMessageSyncing(message.id, false);
          }
        })();
      }
      if (data.effects?.length) applyEffects(thread, data.effects);
    } catch (error) {
      const message: ChatMessageItem = {
        id: newId("ai-err"),
        sender: "other",
        text:
          error instanceof Error && error.message === TOO_FAST
            ? TOO_FAST
            : "I couldn't reach the price finder just now. Please check your connection and try again.",
        timestamp: nowTime(),
        // A photo is not kept, so there is nothing to retry with.
        error: image ? undefined : { retryText: text },
      };
      updateThread(threadId, (t) => appendMessages(t, [message]));
    } finally {
      setPendingAi((n) => Math.max(0, n - 1));
    }
  }

  async function startPeerChat(phone: string): Promise<string | void> {
    try {
      setActiveThreadId(await peer.startChat(phone));
      setMobileShowChat(true);
    } catch (error) {
      return error instanceof Error ? error.message : "Could not start the chat.";
    }
  }

  async function decideRequest(thread: ChatThreadItem, action: "accept" | "block" | "unblock") {
    if (action === "block" && !window.confirm(`Block ${thread.title}? They will not be able to message or call you.`)) return;
    try {
      await peer.secure.decide(thread.peerId!, action);
    } catch {
      window.alert("That did not work. Check your internet and try again.");
      return;
    }
    if (action === "accept") {
      updateThread(thread.id, (t) => ({ ...t, request: false }));
    } else if (action === "unblock") {
      updateThread(thread.id, (t) => ({ ...t, blocked: false }));
    } else if (thread.request) {
      // A stranger's request goes; a real chat keeps its history.
      setThreads((prev) => prev.filter((t) => t.id !== thread.id));
      setActiveThreadId(AI_THREAD_ID);
      setMobileShowChat(false);
    } else {
      updateThread(thread.id, (t) => ({ ...t, blocked: true }));
    }
  }

  async function sendTextToActiveThread(rawText: string) {
    const thread = activeThread;
    const trimmed = rawText.trim().slice(0, isPeople(thread) ? MAX_PEER_TEXT : MAX_TEXT);
    if (!trimmed) return;

    if (isPeople(thread)) {
      await peer.sendText(thread, trimmed);
      return;
    }
    const created = await sendChatMessageApi(thread.id, trimmed);
    updateThread(thread.id, (t) =>
      appendMessages(t, [{ ...created, id: newId("msg") }], {
        unreadCount: 0,
      })
    );

    if (thread.isAi) await askAi(thread, trimmed);
  }

  /** Whatever is typed goes along, such as "under 5000". */
  async function searchByPhoto(file: File) {
    const thread = activeThread;
    if (!thread?.isAi) return;
    const note = messageText.trim().slice(0, MAX_TEXT);
    let image: string;
    try {
      image = await toSearchImage(file);
    } catch {
      updateThread(thread.id, (t) =>
        appendMessages(t, [{ id: newId("ai-err"), sender: "other", text: "That picture could not be read.", timestamp: nowTime() }])
      );
      return;
    }
    setMessageText("");
    updateThread(thread.id, (t) =>
      appendMessages(t, [{ id: newId("photo"), sender: "buyer", text: note ? `📷 ${note}` : "📷 Find this", timestamp: nowTime(), status: "read" }], { unreadCount: 0 })
    );
    await askAi(thread, note || "Find this", undefined, image);
  }

  async function retry(messageId: string, text: string) {
    const thread = activeThread;
    if (isPeople(thread)) return peer.resend(thread, messageId);
    updateThread(thread.id, (t) => ({
      ...t,
      messages: t.messages.filter((m) => m.id !== messageId),
    }));
    await askAi(thread, text);
  }

  async function submitSpecForm(submission: SpecFormSubmission) {
    const thread = activeThread;
    if (!thread?.isAi) return;

    const buyerMessage: ChatMessageItem = {
      id: newId("spec"),
      sender: "buyer",
      text: `Preferences submitted: ${submission.prompt}`,
      timestamp: nowTime(),
      status: "read",
    };

    updateThread(thread.id, (t) =>
      appendMessages(t, [buyerMessage], {
        unreadCount: 0,
      })
    );

    await askAi(thread, submission.prompt, {
      intakeForm: {
        category: submission.category,
        preferences: submission.preferences,
        capturedAt: new Date().toISOString(),
      },
    });
  }

  async function enrichProduct(input: {
    messageId: string;
    productId?: string;
    sourceUrl?: string;
    productName: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!input.sourceUrl) {
      return { ok: false, error: "No source URL found for this product." };
    }

    try {
      const res = await apiFetch("/api/ai/enrich-product", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getAccessToken()}`,
        },
        body: JSON.stringify({
          sourceUrl: input.sourceUrl,
          productName: input.productName,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        name?: string;
        description?: string;
        specs?: string[];
        imageUrls?: string[];
        extractionConfidence?: number;
        confidenceReasons?: string[];
        freshness?: {
          fetchedAt: string;
          expiresAt: string;
          ageSeconds: number;
        };
      };

      if (!res.ok) {
        return { ok: false, error: data.error ?? "Could not fetch source details." };
      }

      updateThread(AI_THREAD_ID, (thread) => ({
        ...thread,
        messages: thread.messages.map((message) => {
          if (message.id !== input.messageId || !message.products?.length) return message;
          return {
            ...message,
            products: message.products.map((product) => {
              const sameById = input.productId && product.id === input.productId;
              const sameByName = !input.productId && product.name === input.productName;
              if (!sameById && !sameByName) return product;
              return {
                ...product,
                name: data.name?.trim() || product.name,
                description: data.description?.trim() || product.description,
                specs: data.specs?.length ? data.specs : product.specs,
                imageUrls: data.imageUrls?.length ? data.imageUrls : product.imageUrls,
                confidenceScore: Number.isFinite(data.extractionConfidence)
                  ? data.extractionConfidence
                  : product.confidenceScore,
                confidenceReasons: data.confidenceReasons?.length
                  ? data.confidenceReasons
                  : product.confidenceReasons,
                freshness: data.freshness ?? product.freshness,
              };
            }),
          };
        }),
      }));

      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while loading source details." };
    }
  }

  async function autoSyncProducts(message: ChatMessageItem) {
    const products = message.products ?? [];
    const queue = products.filter((product) => Boolean(product.sourceUrl));
    if (queue.length === 0) return;

    let index = 0;
    const worker = async () => {
      while (index < queue.length) {
        const product = queue[index++];
        const key = `${message.id}:${product.id}`;
        if (autoSyncQueue.current.has(key)) continue;
        autoSyncQueue.current.add(key);
        try {
          await enrichProduct({
            messageId: message.id,
            productId: product.id,
            sourceUrl: product.sourceUrl,
            productName: product.name,
          });
        } finally {
          autoSyncQueue.current.delete(key);
        }
      }
    };

    const workerCount = Math.min(AUTO_SYNC_CONCURRENCY, queue.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }

  async function handleSendMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!messageText.trim()) return;
    const text = messageText;
    setMessageText("");
    await sendTextToActiveThread(text);
  }

  function selectThread(threadId: string) {
    setActiveThreadId(threadId);
    setMobileShowChat(true);
    updateThread(threadId, (t) => ({ ...t, unreadCount: 0 }));
  }

  // Opening a shop from a reel: the shop's chat is selected once the list has it.
  useEffect(() => {
    const wanted = sessionStorage.getItem("msgmart:open-thread");
    // Shops arrive a moment after the chats, so wait until this one is in the list.
    if (!wanted || !listed.some((item) => item.id === wanted)) return;
    sessionStorage.removeItem("msgmart:open-thread");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    selectThread(wanted);
  });

  // An answer typed into the phone's notification: opens that chat and sends it once messaging is ready.
  useEffect(() => {
    const raw = sessionStorage.getItem("msgmart:reply");
    if (!raw || peer.secure.status !== "ready") return;
    const reply = JSON.parse(raw) as { from?: number; group?: string; text?: string };
    const thread = threads.find((item) => item.id === (reply.group ? groupThreadId(reply.group) : peerThreadId(reply.from ?? 0)));
    if (!thread || !isPeople(thread)) return;
    sessionStorage.removeItem("msgmart:reply");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    selectThread(thread.id);
    const text = (reply.text ?? "").trim().slice(0, MAX_PEER_TEXT);
    if (text) void peer.sendText(thread, text);
  });

  /** Empties a chat of its messages here and in the backup; the chat stays in the list. */
  function clearThread(threadId: string) {
    eraseFromBackup(userKey, { threadId });
    updateThread(threadId, (t) => ({ ...t, messages: [], lastMessage: "", unreadCount: 0 }));
  }

  function resetThread(threadId: string) {
    // Others keep their copy; mine goes from this device and from my backup.
    const target = threads.find((t) => t.id === threadId);
    if (target) eraseFromBackup(userKey, { threadId, drop: isPeople(target) && !(target.groupId && !target.left) });
    // A group stays: only its messages go.
    if (target?.groupId && !target.left) {
      updateThread(threadId, (t) => ({ ...t, messages: [], lastMessage: "", unreadCount: 0 }));
      return;
    }
    if (target && isPeople(target)) {
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      setActiveThreadId(AI_THREAD_ID);
      setMobileShowChat(false);
      return;
    }
    const fresh = freshThread(threadId);
    if (!fresh) return;
    updateThread(threadId, () => fresh);
    if (threadId === AI_THREAD_ID) {
      setCheckoutTarget(null);
      clearDeals();
      void fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"}/ai/history`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      }).catch(() => undefined);
    }
  }

  async function placeOrder(form: CheckoutForm): Promise<PlaceOrderResult> {
    if (!checkoutTarget) return { ok: false, error: "Nothing to check out." };
    const { messageId, selection } = checkoutTarget;
    try {
      const res = await apiFetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
        body: JSON.stringify({
          productId: selection.productId,
          sellerId: selection.listing.id,
          customer: {
            name: form.name,
            phone: form.phone,
            address: form.address,
            city: form.city,
          },
          payment: form.payment,
        }),
      });
      const data = (await res.json()) as {
        order?: ChatOrder;
        reply?: AiReply;
        error?: string;
        fields?: Record<string, string>;
      };
      if (!res.ok || !data.order || !data.reply) {
        return {
          ok: false,
          error: data.error ?? "Could not place the order.",
          fields: data.fields,
        };
      }
      const order = data.order;
      const reply: ChatMessageItem = {
        ...data.reply.message,
        id: newId("ai"),
        timestamp: nowTime(),
      };
      setOrders((prev) => [order, ...prev]);
      updateThread(AI_THREAD_ID, (t) =>
        appendMessages(
          {
            ...t,
            messages: t.messages.map((m) =>
              m.id === messageId && m.selection
                ? { ...m, selection: { ...m.selection, orderId: order.id } }
                : m
            ),
          },
          [reply],
          { quickReplies: data.reply!.quickReplies }
        )
      );
      setCheckoutTarget(null);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Network error. Please check your connection and try again.",
      };
    }
  }

  async function resetChat() {
    clearDeals();
    const fresh = freshThread(AI_THREAD_ID);
    if (fresh) setThreads((prev) => prev.map((thread) => thread.id === AI_THREAD_ID ? fresh : thread));
    setCheckoutTarget(null);

    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"}/ai/history`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      });
    } catch {
      // Frontend reset still succeeds if backend history is unavailable.
    }
  }

  // Seed the AI thread from `/chats?q=...` once per navigation.
  useEffect(() => {
    if (!initialQuery) return;
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", "/chats");
      const aiThread =
        threads.find((t) => t.id === AI_THREAD_ID) ?? CHATS_DUMMY_DATA[0];
      void (async () => {
        const created = await sendChatMessageApi(AI_THREAD_ID, initialQuery);
        updateThread(AI_THREAD_ID, (t) =>
          appendMessages(t, [{ ...created, id: newId("msg") }], {
            unreadCount: 0,
          })
        );
        await askAi(aiThread, initialQuery.slice(0, MAX_TEXT));
      })();
    }, 0);
    return () => clearTimeout(timer);
    // Only the query decides whether to seed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  usePriceWatch((drops) => {
    const messages: ChatMessageItem[] = drops.map((drop) => ({
      id: newId("alert"),
      sender: "other",
      text: drop.text,
      timestamp: nowTime(),
    }));
    updateThread(AI_THREAD_ID, (thread) =>
      appendMessages(thread, messages, { unreadCount: thread.unreadCount + messages.length })
    );
  });

  // Check price alerts once per user. Only a live price feed can trigger them.
  const alertsCheckedFor = useRef<string | null>(null);
  useEffect(() => {
    if (alertsCheckedFor.current === userKey || alerts.length === 0) return;
    alertsCheckedFor.current = userKey;
    void (async () => {
      try {
        const res = await apiFetch("/api/alerts/check", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAccessToken()}` },
          body: JSON.stringify({ alerts }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          triggered: {
            alertId: string;
            productName: string;
            targetPrice: number;
            currentPrice: number;
            seller: string;
          }[];
        };
        if (data.triggered.length === 0) return;
        const messages: ChatMessageItem[] = data.triggered.map((t) => ({
          id: newId("alert"),
          sender: "other",
          text: `Price alert: ${t.productName} is now ${getCountry().currency} ${t.currentPrice.toLocaleString("en-US")} at ${t.seller}, at or below your ${getCountry().currency} ${t.targetPrice.toLocaleString("en-US")} target.`,
          timestamp: nowTime(),
        }));
        updateThread(AI_THREAD_ID, (thread) =>
          messages.reduce(
            (acc, msg) =>
              appendMessages(acc, [msg], { unreadCount: acc.unreadCount + 1 }),
            thread
          )
        );
        const done = new Set(data.triggered.map((t) => t.alertId));
        setAlerts((prev) => prev.filter((a) => !done.has(a.id)));
      } catch {
        // Alerts are best-effort; try again next visit.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey, alerts.length]);

  // Get location from browser geolocation API.
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        }),
      () => setLocation(undefined),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  const actions: ChatActions = {
    sendText: (text) => void sendTextToActiveThread(text),
    submitSpecForm: (submission) => void submitSpecForm(submission),
    enrichProduct,
    wishlist,
    toggleWishlist,
    orders,
    startCheckout: (messageId, selection) =>
      setCheckoutTarget({ messageId, selection }),
    advanceOrder,
    retry: (messageId, text) => void retry(messageId, text),
    replyTo: peer.startReply,
    edit: (message) => {
      peer.startEdit(message);
      setMessageText(message.text);
    },
    forward: setForwarding,
    star: peer.star,
    react: peer.react,
    vote: peer.vote,
    decide: (message) => void peer.decide(message),
    remove: peer.remove,
    lockSeller: (messageId, productName, currency, listing, lowestTotal) => {
      void messageId;
      const selection: ChatDealSelection = {
        productId: `live-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
        productName,
        currency,
        listing,
        lowestTotal,
      };
      updateThread(AI_THREAD_ID, (thread) =>
        appendMessages(thread, [
          {
            id: newId("selection"),
            sender: "other",
            timestamp: nowTime(),
            text: `Locked ${listing.seller} for ${productName}.`,
            selection,
          },
        ])
      );
      lockDeal({
        productId: selection.productId,
        productName,
        currency,
        seller: listing.seller,
        price: listing.price,
        deliveryFee: listing.deliveryFee,
        deliveryDays: listing.deliveryDays,
        rating: listing.rating,
        reviews: listing.reviews,
        warranty: listing.warranty,
        verified: listing.verified,
        lowestTotal,
      });
      // Selection is local: persist it in cart/locked deals without calling AI.
    },
    showLocalComparison: (messageId, product) => {
      updateThread(AI_THREAD_ID, (thread) => {
        const sourceMessage = thread.messages.find((message) => message.id === messageId);
        const alternatives = (sourceMessage?.products ?? [])
          .filter((item): item is ChatProductCard => Boolean(item?.name && item.price > 0))
          .filter((item, index, list) => list.findIndex((candidate) => candidate?.name === item.name) === index);

        return {
          ...thread,
          messages: thread.messages.map((message) =>
            message.id === messageId
              ? {
                  ...message,
                  localComparison: {
                    productId: product.id,
                    alternatives,
                  },
                }
              : message
          ),
        };
      });
    },
  };

  /** Pin, mute or archive. */
  function toggleThread(threadId: string, key: "pinned" | "muted" | "archived" | "locked") {
    updateThread(threadId, (t) => ({ ...t, [key]: !t[key] }));
    // A chat that was just locked must not stay open on screen.
    if (key === "locked" && threadId === activeThreadId) {
      setActiveThreadId(AI_THREAD_ID);
      setMobileShowChat(false);
    }
  }

  return {
    peer,
    forwarding,
    closeForward: () => setForwarding(null),
    toggleThread,
    cancelEdit: () => {
      peer.cancelEdit();
      setMessageText("");
    },
    startPeerChat,
    decideRequest,
    threads,
    filteredThreads,
    activeThread,
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    mobileShowChat,
    setMobileShowChat,
    messageText,
    setMessageText,
    isAiTyping,
    sendTextToActiveThread,
    handleSendMessage,
    searchByPhoto,
    selectThread,
    resetThread,
    clearThread,
    checkoutTarget,
    closeCheckout: () => setCheckoutTarget(null),
    placeOrder,
    syncingMessageIds,
    actions,
    resetChat,
  };
}
