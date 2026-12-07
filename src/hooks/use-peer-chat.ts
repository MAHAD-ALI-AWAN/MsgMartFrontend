// Everything a chat with another person can do, on top of the shared chat list.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import { useCall } from "@/hooks/use-call";
import { useSecureChat } from "@/hooks/use-secure-chat";
import { incomingId, newPeerThread, peerThreadId, preview } from "@/lib/e2ee/apply";
import type { MediaInfo } from "@/lib/e2ee/engine";
import { uploadMedia } from "@/lib/e2ee/media";
import { nowTime } from "@/lib/time";

const PRESENCE_MS = 15 * 1000;
const MAX_KEPT = 500;

const subscribeVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};

const newMessageId = () => `msg-${crypto.randomUUID()}`;
/** The id the other person knows a message by. */
const theirName = (peerId: number, id: string) => id.replace(incomingId(peerId, ""), "");

export function usePeerChat(options: {
  threads: ChatThreadItem[];
  setThreads: (update: (prev: ChatThreadItem[]) => ChatThreadItem[]) => void;
  activeThread: ChatThreadItem | undefined;
  /** Whether the conversation (not just the list) is on screen. */
  conversationShown: boolean;
}) {
  const { threads, setThreads, activeThread, conversationShown } = options;
  const peerId = activeThread?.peerId;
  const visible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);

  const update = (threadId: string, change: (thread: ChatThreadItem) => ChatThreadItem) =>
    setThreads((prev) => prev.map((thread) => (thread.id === threadId ? change(thread) : thread)));

  const append = (threadId: string, message: ChatMessageItem) =>
    update(threadId, (t) => ({
      ...t,
      lastMessage: preview(message),
      lastMessageFromBuyer: message.sender === "buyer",
      updatedAt: message.timestamp,
      messages: [...t.messages, message].slice(-MAX_KEPT),
    }));

  // The call and messaging hooks need each other, so one goes through a ref.
  const secureRef = useRef<ReturnType<typeof useSecureChat> | null>(null);
  const calls = useCall({
    send: async (to, call, silent) => secureRef.current?.send(to, { kind: "call", call }, silent),
    log: (to, text) =>
      append(peerThreadId(to), { id: newMessageId(), sender: "other", text: `📞 ${text}`, timestamp: nowTime(), seen: true }),
  });
  const secure = useSecureChat(setThreads, conversationShown ? (activeThread?.id ?? "") : "", (signals) => {
    for (const item of signals) calls.receive(item.peerId, item.phone, item.sentAt, item.signal);
  });
  useEffect(() => {
    secureRef.current = secure;
  });
  const ready = secure.status === "ready";

  // Tell the sender what has now been read.
  const unseen =
    activeThread?.peerId && !activeThread.request
      ? activeThread.messages.filter((m) => m.sender === "other" && !m.seen && m.id.startsWith("in-")).map((m) => m.id)
      : [];
  const unseenKey = unseen.join("|");
  useEffect(() => {
    if (!ready || !visible || !conversationShown || !peerId || !unseenKey) return;
    const ids = unseenKey.split("|");
    update(peerThreadId(peerId), (t) => ({
      ...t,
      unreadCount: 0,
      messages: t.messages.map((m) => (ids.includes(m.id) ? { ...m, seen: true } : m)),
    }));
    void secureRef.current
      ?.send(peerId, { kind: "receipt", status: "read", ids: ids.map((id) => theirName(peerId, id)) }, true)
      .catch(() => undefined);
    // The unread ids decide; `update` is a new function every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, visible, conversationShown, peerId, unseenKey]);

  const [presence, setPresence] = useState<{ peerId: number; text: string } | null>(null);
  useEffect(() => {
    if (!ready || !visible || !peerId) return;
    let active = true;
    const look = async () => {
      const result = await secureRef.current?.presence(peerId).catch(() => undefined);
      if (!active || !result) return;
      const seen = result.lastSeen
        ? `last seen ${new Date(result.lastSeen).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
        : "";
      setPresence({ peerId, text: result.online ? "online" : seen });
    };
    void look();
    const timer = setInterval(look, PRESENCE_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [ready, visible, peerId]);

  const [replying, setReplying] = useState<{ threadId: string; text: string } | null>(null);
  const replyText = replying && replying.threadId === activeThread?.id ? replying.text : undefined;
  const [uploadNote, setUploadNote] = useState("");

  /** Encrypts on this device; the server only ever sees ciphertext. */
  async function deliver(thread: ChatThreadItem, message: { text: string; media?: MediaInfo; replyTo?: string }) {
    const id = newMessageId();
    append(thread.id, { id, sender: "buyer", timestamp: nowTime(), ...message });
    const mark = (patch: Partial<ChatMessageItem>) =>
      update(thread.id, (t) => ({
        ...t,
        // A receipt may already have moved the ticks further.
        messages: t.messages.map((m) => (m.id === id && !(patch.status && m.status) ? { ...m, ...patch } : m)),
      }));
    try {
      await secure.send(thread.peerId!, { id, ...message });
      mark({ status: "sent" });
    } catch (error) {
      console.warn("Message not sent:", error);
      mark({ error: { retryText: message.text } });
    }
  }

  const sendText = (thread: ChatThreadItem, text: string) => {
    setReplying(null);
    return deliver(thread, { text, replyTo: replyText });
  };

  async function sendFile(thread: ChatThreadItem, file: File) {
    setUploadNote(`Encrypting and sending ${file.name}...`);
    try {
      const media = await uploadMedia(secure.userKey, thread.peerId!, file);
      setUploadNote("");
      await deliver(thread, { text: "", media });
    } catch (error) {
      setUploadNote(error instanceof Error ? error.message : "The file could not be sent.");
    }
  }

  async function resend(thread: ChatThreadItem, messageId: string) {
    const failed = thread.messages.find((m) => m.id === messageId);
    if (!failed) return;
    update(thread.id, (t) => ({ ...t, messages: t.messages.filter((m) => m.id !== messageId) }));
    await deliver(thread, { text: failed.text, media: failed.media, replyTo: failed.replyTo });
  }

  function react(message: ChatMessageItem, emoji: string) {
    if (!activeThread?.peerId) return;
    // Choosing the same reaction again takes it back.
    const next = message.reactions?.me === emoji ? undefined : emoji;
    update(activeThread.id, (t) => ({
      ...t,
      messages: t.messages.map((m) => (m.id === message.id ? { ...m, reactions: { ...m.reactions, me: next } } : m)),
    }));
    void secure
      .send(activeThread.peerId, { kind: "react", targetId: theirName(activeThread.peerId, message.id), own: message.sender === "buyer", emoji: next ?? "" }, true)
      .catch(() => undefined);
  }

  function remove(message: ChatMessageItem, everyone: boolean) {
    if (!activeThread?.peerId) return;
    if (everyone) {
      void secure.send(activeThread.peerId, { kind: "delete", targetId: message.id, own: true }, true).catch(() => undefined);
    }
    update(activeThread.id, (t) => ({
      ...t,
      messages: everyone
        ? t.messages.map((m) => (m.id === message.id ? { id: m.id, sender: m.sender, timestamp: m.timestamp, text: "", deleted: true, status: m.status } : m))
        : t.messages.filter((m) => m.id !== message.id),
      ...(t.messages[t.messages.length - 1]?.id === message.id ? { lastMessage: "Message deleted" } : {}),
    }));
  }

  async function startChat(phone: string) {
    const peer = await secure.lookup(phone);
    const id = peerThreadId(peer.userId);
    setThreads((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, newPeerThread(peer.userId, peer.phone)]));
    return id;
  }

  const typing = Boolean(peerId && secure.typing[peerId]);
  return {
    secure,
    calls,
    threads,
    startChat,
    sendText,
    sendFile,
    resend,
    react,
    remove,
    replyText,
    startReply: (message: ChatMessageItem) =>
      activeThread && setReplying({ threadId: activeThread.id, text: preview(message).slice(0, 200) }),
    cancelReply: () => setReplying(null),
    uploadNote,
    statusLine: typing ? "typing..." : (presence?.peerId === peerId && presence?.text) || "End-to-end encrypted",
    typing,
  };
}

export type PeerChat = ReturnType<typeof usePeerChat>;
