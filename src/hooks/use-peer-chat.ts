// Everything a chat with people can do, on top of the shared chat list.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import { isPeople, MAX_KEPT, newPeerThread, originalId, peerThreadId, preview } from "@/lib/e2ee/apply";
import type { MediaInfo, SecureText } from "@/lib/e2ee/engine";
import { loadMedia, uploadMedia, type MediaTarget } from "@/lib/e2ee/media";
import { nowTime } from "@/lib/time";

const PRESENCE_MS = 15 * 1000;
export const EDIT_MS = 15 * 60 * 1000;

const subscribeVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};

const newMessageId = () => `msg-${crypto.randomUUID()}`;
const mediaTarget = (thread: ChatThreadItem): MediaTarget =>
  thread.groupId ? `media-group/${thread.groupId}` : `media/${thread.peerId!}`;

type Outgoing = { text: string; media?: MediaInfo; replyTo?: string; forwarded?: boolean };

export function usePeerChat(options: {
  setThreads: (update: (prev: ChatThreadItem[]) => ChatThreadItem[]) => void;
  activeThread: ChatThreadItem | undefined;
  /** Whether the conversation (not just the list) is on screen. */
  conversationShown: boolean;
}) {
  const { setThreads, activeThread, conversationShown } = options;
  const messaging = useMessaging();
  const { secure, calls, groupCalls, setOpenThread, mirror, settings } = messaging;
  const peerId = activeThread?.peerId;
  const visible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
  const ready = secure.status === "ready";

  const secureRef = useRef(secure);
  useEffect(() => {
    secureRef.current = secure;
  });

  // So that what arrives in the open chat does not count as unread.
  const openId = conversationShown ? (activeThread?.id ?? "") : "";
  useEffect(() => {
    setOpenThread(openId);
    return () => setOpenThread("");
  }, [openId, setOpenThread]);

  const update = (threadId: string, change: (thread: ChatThreadItem) => ChatThreadItem) =>
    setThreads((prev) => prev.map((thread) => (thread.id === threadId ? change(thread) : thread)));

  const append = (threadId: string, message: ChatMessageItem) =>
    update(threadId, (t) => ({
      ...t,
      lastMessage: preview(message),
      lastMessageFromBuyer: message.sender === "buyer",
      updatedAt: message.timestamp,
      lastAt: message.sentAt,
      messages: [...t.messages, message].slice(-MAX_KEPT),
    }));

  const patchMessage = (threadId: string, messageId: string, change: (message: ChatMessageItem) => ChatMessageItem) =>
    update(threadId, (t) => {
      const messages = t.messages.map((m) => (m.id === messageId ? change(m) : m));
      const last = messages[messages.length - 1];
      return { ...t, messages, lastMessage: last ? preview(last) : "" };
    });

  const recipients = (thread: ChatThreadItem) =>
    thread.groupId
      ? (thread.members ?? []).map((member) => member.userId).filter((id) => id !== secure.myId)
      : [thread.peerId!];

  const mirrorOf = (thread: ChatThreadItem) => ({ peerId: thread.peerId, groupId: thread.groupId, phone: thread.phone });

  /** In a group, each member gets their own encrypted copy. */
  async function sendTo(thread: ChatThreadItem, event: Omit<SecureText, "id" | "sentAt"> & { id?: string }, silent = false) {
    const results = await Promise.allSettled(
      recipients(thread).map((id) => secure.send(id, event, { silent, groupId: thread.groupId }))
    );
    const failed = results.find((result) => result.status === "rejected");
    if (failed && results.every((result) => result.status === "rejected")) throw failed.reason;
    mirror(mirrorOf(thread), event);
  }
  const signal = (thread: ChatThreadItem, event: Omit<SecureText, "id" | "sentAt">) =>
    void sendTo(thread, event, true).catch(() => undefined);

  // Tell the sender what has now been read.
  const unseen =
    activeThread && isPeople(activeThread) && !activeThread.request
      ? activeThread.messages.filter((m) => m.sender === "other" && !m.seen && m.id.startsWith("in-")).map((m) => m.id)
      : [];
  const unseenKey = unseen.join("|");
  const threadId = activeThread?.id;
  const groupId = activeThread?.groupId;
  useEffect(() => {
    if (!ready || !visible || !conversationShown || !threadId || !unseenKey) return;
    const ids = unseenKey.split("|");
    update(threadId, (t) => ({
      ...t,
      unreadCount: 0,
      messages: t.messages.map((m) => (ids.includes(m.id) ? { ...m, seen: true } : m)),
    }));
    if (activeThread) mirror(mirrorOf(activeThread), { kind: "receipt", status: "read", ids });
    if (!settings.readReceipts) return;
    // Each id carries its author, who is the one to tell.
    const byAuthor = new Map<number, string[]>();
    for (const id of ids) {
      const author = Number(/^in-(\d+)-/.exec(id)?.[1]);
      byAuthor.set(author, [...(byAuthor.get(author) ?? []), originalId(id)]);
    }
    for (const [author, theirs] of byAuthor) {
      void secureRef.current.send(author, { kind: "receipt", status: "read", ids: theirs }, { silent: true, groupId }).catch(() => undefined);
    }
    // The unread ids decide; `update` is a new function every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, visible, conversationShown, threadId, unseenKey]);

  const [presence, setPresence] = useState<{ peerId: number; text: string } | null>(null);
  useEffect(() => {
    if (!ready || !visible || !peerId) return;
    let active = true;
    const look = async () => {
      const result = await secureRef.current.presence(peerId).catch(() => undefined);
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
  const [editing, setEditing] = useState<{ threadId: string; id: string } | null>(null);
  const editingId = editing && editing.threadId === activeThread?.id ? editing.id : undefined;
  const [uploadNote, setUploadNote] = useState("");

  /** Encrypts on this device; the server only ever sees ciphertext. */
  async function deliver(thread: ChatThreadItem, message: Outgoing) {
    const id = newMessageId();
    const sentAt = Date.now();
    const expiresIn = thread.timer;
    const expiresAt = expiresIn ? sentAt + expiresIn * 1000 : undefined;
    append(thread.id, { id, sender: "buyer", timestamp: nowTime(), sentAt, expiresAt, ...message });
    const mark = (patch: Partial<ChatMessageItem>) =>
      // A receipt may already have moved the ticks further.
      patchMessage(thread.id, id, (m) => (patch.status && m.status ? m : { ...m, ...patch }));
    try {
      await sendTo(thread, { id, expiresIn, ...message });
      mark({ status: "sent" });
    } catch (error) {
      console.warn("Message not sent:", error);
      mark({ error: { retryText: message.text } });
    }
  }

  function sendText(thread: ChatThreadItem, text: string) {
    if (editingId) {
      setEditing(null);
      patchMessage(thread.id, editingId, (m) => ({ ...m, text, edited: true }));
      signal(thread, { kind: "edit", targetId: editingId, author: secure.myId, text });
      return Promise.resolve();
    }
    setReplying(null);
    return deliver(thread, { text, replyTo: replyText });
  }

  async function upload(thread: ChatThreadItem, file: File, message: Omit<Outgoing, "media">) {
    setUploadNote(`Encrypting and sending ${file.name}...`);
    try {
      const media = await uploadMedia(secure.userKey, mediaTarget(thread), file);
      setUploadNote("");
      await deliver(thread, { ...message, media });
    } catch (error) {
      setUploadNote(error instanceof Error ? error.message : "The file could not be sent.");
    }
  }

  async function forward(message: ChatMessageItem, target: ChatThreadItem) {
    if (!message.media) return deliver(target, { text: message.text, forwarded: true });
    // The new people need their own copy that they are allowed to fetch.
    const blob = await loadMedia(secure.userKey, message.media);
    const file = new File([blob], message.media.name, { type: message.media.mime });
    return upload(target, file, { text: message.text, forwarded: true });
  }

  async function resend(thread: ChatThreadItem, messageId: string) {
    const failed = thread.messages.find((m) => m.id === messageId);
    if (!failed) return;
    update(thread.id, (t) => ({ ...t, messages: t.messages.filter((m) => m.id !== messageId) }));
    await deliver(thread, { text: failed.text, media: failed.media, replyTo: failed.replyTo, forwarded: failed.forwarded });
  }

  function react(message: ChatMessageItem, emoji: string) {
    if (!activeThread || !isPeople(activeThread)) return;
    // Choosing the same reaction again takes it back.
    const next = message.reactions?.me === emoji ? undefined : emoji;
    patchMessage(activeThread.id, message.id, (m) => ({ ...m, reactions: { ...m.reactions, me: next } }));
    const author = message.sender === "buyer" ? secure.myId : (message.from ?? activeThread.peerId!);
    signal(activeThread, { kind: "react", targetId: originalId(message.id), author, emoji: next ?? "" });
  }

  function remove(message: ChatMessageItem, everyone: boolean) {
    if (!activeThread || !isPeople(activeThread)) return;
    if (everyone) {
      signal(activeThread, { kind: "delete", targetId: message.id, author: secure.myId });
      patchMessage(activeThread.id, message.id, (m) => ({
        id: m.id,
        sender: m.sender,
        timestamp: m.timestamp,
        text: "",
        deleted: true,
        status: m.status,
      }));
      return;
    }
    update(activeThread.id, (t) => {
      const messages = t.messages.filter((m) => m.id !== message.id);
      const last = messages[messages.length - 1];
      return { ...t, messages, lastMessage: last ? preview(last) : "" };
    });
  }

  /** Kept on this device only. */
  function star(message: ChatMessageItem) {
    if (activeThread) patchMessage(activeThread.id, message.id, (m) => ({ ...m, starred: !m.starred }));
  }

  function setTimer(thread: ChatThreadItem, seconds: number) {
    update(thread.id, (t) => ({ ...t, timer: seconds || undefined }));
    signal(thread, { kind: "timer", expiresIn: seconds });
  }

  function startCall(thread: ChatThreadItem, video: boolean) {
    if (calls.call || groupCalls.call) return;
    if (thread.groupId) void groupCalls.start(thread.groupId, thread.title, video, (thread.members ?? []).map((member) => member.userId));
    else void calls.start(thread.peerId!, thread.title, video);
  }

  async function startChat(phone: string) {
    const peer = await secure.lookup(phone);
    const id = peerThreadId(peer.userId);
    setThreads((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, { ...newPeerThread(peer.userId, peer.phone), lastAt: Date.now() }]));
    return id;
  }

  const typing = Boolean(peerId && secure.typing[peerId]);
  const groupLine = activeThread?.groupId
    ? activeThread.left
      ? "You are no longer in this group"
      : (activeThread.members ?? []).map((member) => (member.userId === secure.myId ? "You" : member.name || member.phone)).join(", ")
    : undefined;

  return {
    star,
    setTimer,
    startCall,
    secure,
    calls,
    contacts: messaging.contacts,
    createGroup: messaging.createGroup,
    changeGroup: messaging.changeGroup,
    startChat,
    sendText,
    /** A message that quotes something outside the chat, such as a status. */
    replyWith: (thread: ChatThreadItem, text: string, quote: string) => deliver(thread, { text, replyTo: quote }),
    sendFile: (thread: ChatThreadItem, file: File) => upload(thread, file, { text: "" }),
    forward,
    resend,
    react,
    remove,
    replyText,
    startReply: (message: ChatMessageItem) => {
      if (!activeThread) return;
      setEditing(null);
      setReplying({ threadId: activeThread.id, text: preview(message).slice(0, 200) });
    },
    cancelReply: () => setReplying(null),
    editingId,
    startEdit: (message: ChatMessageItem) => {
      if (!activeThread) return;
      setReplying(null);
      setEditing({ threadId: activeThread.id, id: message.id });
    },
    cancelEdit: () => setEditing(null),
    uploadNote,
    statusLine: groupLine ?? (typing ? "typing..." : (presence?.peerId === peerId && presence?.text) || "End-to-end encrypted"),
    typing,
  };
}

export type PeerChat = ReturnType<typeof usePeerChat>;
