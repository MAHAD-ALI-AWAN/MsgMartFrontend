// Everything a chat with people can do, on top of the shared chat list.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import { isPeople, MAX_KEPT, newPeerThread, originalId, peerThreadId, preview } from "@/lib/e2ee/apply";
import { eraseFromBackup } from "@/lib/e2ee/auto-backup";
import type { MediaInfo, SecureText } from "@/lib/e2ee/engine";
import { loadMedia, uploadMedia, type MediaTarget } from "@/lib/e2ee/media";
import { askMart, mentionsMart } from "@/lib/mart";
import { toSearchImage } from "@/lib/photo";
import { verdict } from "@/lib/verdict";
import { aiTool } from "@/lib/ai-tool";
import { isStickerName } from "@/lib/stickers";
import { toWav } from "@/lib/wav";

/** A file being sent: its picture or name, and how much has gone. */
export interface SendingFile {
  id: string;
  threadId: string;
  name: string;
  mime: string;
  preview?: string;
  progress: number;
  failed: boolean;
}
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

type Outgoing = Pick<ChatMessageItem, "mart" | "products"> & { text: string; media?: MediaInfo; replyTo?: string; forwarded?: boolean };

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

  /** In a group, each member gets their own encrypted copy. Returns those it did not reach. */
  async function sendTo(thread: ChatThreadItem, event: Omit<SecureText, "id" | "sentAt"> & { id?: string }, silent = false, only?: number[]) {
    const to = only ?? recipients(thread);
    const results = await Promise.allSettled(to.map((id) => secure.send(id, event, { silent, groupId: thread.groupId })));
    const failed = results.find((result) => result.status === "rejected");
    if (failed && results.every((result) => result.status === "rejected")) throw failed.reason;
    mirror(mirrorOf(thread), event);
    return to.filter((_, index) => results[index].status === "rejected");
  }
  const partly = (text: string, unsent: number[]) =>
    unsent.length
      ? { retryText: text, unsent, note: `Not delivered to ${unsent.length} ${unsent.length === 1 ? "member" : "members"}.` }
      : undefined;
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
      // In batches: the server limits how large one message may be.
      for (let start = 0; start < theirs.length; start += 50) {
        void secureRef.current.send(author, { kind: "receipt", status: "read", ids: theirs.slice(start, start + 50) }, { silent: true, groupId }).catch(() => undefined);
      }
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
      let seen = "";
      if (result.lastSeen) {
        const when = new Date(result.lastSeen);
        const day = when.toDateString() === new Date().toDateString() ? "" : `${when.toLocaleDateString("en-US", { day: "numeric", month: "short" })}, `;
        seen = `last seen ${day}${when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
      }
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
  /** Why an upload, edit or delete did not work, shown only in its own chat. */
  const [note, setNote] = useState<{ threadId: string; text: string } | null>(null);
  /** Files on their way out: shown at once with a circle, like WhatsApp. */
  const [sending, setSending] = useState<SendingFile[]>([]);
  const aborts = useRef(new Map<string, AbortController>());

  /** Encrypts on this device; the server only ever sees ciphertext. */
  async function deliver(thread: ChatThreadItem, message: Outgoing, id = newMessageId()) {
    const sentAt = Date.now();
    const expiresIn = thread.timer;
    const expiresAt = expiresIn ? sentAt + expiresIn * 1000 : undefined;
    append(thread.id, { id, sender: "buyer", timestamp: nowTime(), sentAt, expiresAt, ...message });
    const { mart, products, ...plain } = message;
    const mark = (patch: Partial<ChatMessageItem>) =>
      // A receipt may already have moved the ticks further.
      patchMessage(thread.id, id, (m) => (patch.status && m.status ? m : { ...m, ...patch }));
    try {
      const unsent = await sendTo(thread, { id, expiresIn, ...plain, mart: mart && { ...mart, products: products ?? [] } });
      mark({ status: "sent" });
      if (unsent.length) patchMessage(thread.id, id, (m) => ({ ...m, error: partly(message.text, unsent) }));
    } catch (error) {
      console.warn("Message not sent:", error);
      mark({ error: { retryText: message.text } });
    }
  }

  function sendText(thread: ChatThreadItem, text: string) {
    if (editingId) {
      setEditing(null);
      const before = thread.messages.find((m) => m.id === editingId);
      patchMessage(thread.id, editingId, (m) => ({ ...m, text, edited: true }));
      return sendChange(thread, { kind: "edit", targetId: editingId, author: secure.myId, text }, before, "The message was not edited.");
    }
    setReplying(null);
    const sent = deliver(thread, { text, replyTo: replyText });
    if (thread.groupId && !thread.left && mentionsMart(text)) void answerAsMart(thread, text);
    return sent;
  }

  /** An edit or delete that cannot be sent is undone, so the screen never claims it worked. */
  async function sendChange(thread: ChatThreadItem, event: Omit<SecureText, "id" | "sentAt">, before: ChatMessageItem | undefined, problem: string) {
    setNote(null);
    try {
      await sendTo(thread, event, true);
    } catch {
      if (before) patchMessage(thread.id, before.id, () => before);
      setNote({ threadId: thread.id, text: `${problem} Check your internet and try again.` });
    }
  }

  const [martNote, setMartNote] = useState<{ threadId: string; text: string } | null>(null);

  /** Only the device that asked calls the AI, so the group gets one answer. */
  async function answerAsMart(thread: ChatThreadItem, text: string) {
    setMartNote({ threadId: thread.id, text: "MsgMart is reading the chat..." });
    try {
      // A photo shared since the last answer is what they want found.
      const since = thread.messages.slice(thread.messages.findLastIndex((m) => m.mart) + 1);
      const photo = since.findLast((m) => m.media?.mime.startsWith("image/") && !m.deleted)?.media;
      const image = photo ? await toSearchImage(await loadMedia(secure.userKey, photo)).catch(() => undefined) : undefined;
      await deliver(thread, await askMart(await withVoice(thread), secure.myId, text, image));
      setMartNote(null);
    } catch (error) {
      setMartNote({ threadId: thread.id, text: error instanceof Error ? error.message : "MsgMart could not answer." });
    }
  }

  async function upload(thread: ChatThreadItem, file: File, message: Omit<Outgoing, "media">) {
    const id = newMessageId();
    const canShow = /^(image|video)\//.test(file.type) && !isStickerName(file.name);
    const preview = canShow ? URL.createObjectURL(file) : undefined;
    const controller = new AbortController();
    aborts.current.set(id, controller);
    setSending((list) => [...list, { id, threadId: thread.id, name: file.name, mime: file.type, preview, progress: 0, failed: false }]);
    const drop = () => {
      aborts.current.delete(id);
      setSending((list) => list.filter((item) => item.id !== id));
      if (preview) URL.revokeObjectURL(preview);
    };
    try {
      const media = await uploadMedia(secure.userKey, mediaTarget(thread), file, {
        signal: controller.signal,
        onProgress: (progress) => setSending((list) => list.map((item) => (item.id === id ? { ...item, progress } : item))),
      });
      await deliver(thread, { ...message, media });
      drop();
    } catch (error) {
      drop();
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNote({ threadId: thread.id, text: error instanceof Error ? error.message : "The file could not be sent." });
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
    const unsent = failed.error?.unsent;
    if (unsent?.length) {
      // The others already have it: only those it missed are sent it again.
      const event = { id: failed.id, expiresIn: thread.timer, text: failed.text, media: failed.media, replyTo: failed.replyTo, forwarded: failed.forwarded, mart: failed.mart && { ...failed.mart, products: failed.products ?? [] } };
      const still = await sendTo(thread, event, false, unsent).catch(() => unsent);
      patchMessage(thread.id, messageId, (m) => ({ ...m, error: partly(failed.text, still) }));
      return;
    }
    update(thread.id, (t) => ({ ...t, messages: t.messages.filter((m) => m.id !== messageId) }));
    await deliver(thread, { text: failed.text, media: failed.media, replyTo: failed.replyTo, forwarded: failed.forwarded, mart: failed.mart, products: failed.products });
  }

  function react(message: ChatMessageItem, emoji: string) {
    if (!activeThread || !isPeople(activeThread)) return;
    // Choosing the same reaction again takes it back.
    const next = message.reactions?.me === emoji ? undefined : emoji;
    patchMessage(activeThread.id, message.id, (m) => ({ ...m, reactions: { ...m.reactions, me: next } }));
    const author = message.sender === "buyer" ? secure.myId : (message.from ?? activeThread.peerId!);
    signal(activeThread, { kind: "react", targetId: originalId(message.id), author, emoji: next ?? "" });
  }

  function vote(message: ChatMessageItem, choice: number) {
    if (!activeThread?.groupId || activeThread.left) return;
    patchMessage(activeThread.id, message.id, (m) => ({ ...m, votes: { ...m.votes, me: choice } }));
    const author = message.sender === "buyer" ? secure.myId : message.from!;
    signal(activeThread, { kind: "vote", targetId: originalId(message.id), author, choice });
  }

  /** Reads the voice notes since the last answer, once each. */
  async function withVoice(thread: ChatThreadItem): Promise<ChatThreadItem> {
    const since = thread.messages.slice(thread.messages.findLastIndex((m) => m.mart && !m.mart.drop && !m.mart.decides) + 1);
    const notes = since.filter((m) => m.media?.mime.startsWith("audio/") && !m.deleted && !m.transcript).slice(-4);
    const heard = new Map<string, string>();
    for (const note of notes) {
      try {
        const audio = await toWav(await loadMedia(secure.userKey, note.media!));
        const { text } = await aiTool<{ text: string }>("transcribe", { audio });
        if (!text) continue;
        heard.set(note.id, text);
        patchMessage(thread.id, note.id, (m) => ({ ...m, transcript: text }));
      } catch (error) {
        // The rest of the chat is still worth answering.
        console.warn("Voice note not read:", error);
      }
    }
    return { ...thread, messages: thread.messages.map((m) => (heard.has(m.id) ? { ...m, transcript: heard.get(m.id) } : m)) };
  }

  const deciding = useRef(new Set<string>());

  /** Posted by the member who called the AI, so the group gets one result. */
  async function decide(message: ChatMessageItem) {
    const thread = activeThread;
    if (!thread?.groupId || thread.left || message.sender !== "buyer" || !message.mart) return;
    // The same id every time, so a second copy is dropped by everyone.
    const id = `msg-decide-${message.id}`;
    if (deciding.current.has(id) || thread.messages.some((m) => m.id === id)) return;
    deciding.current.add(id);
    try {
      const people = thread.members ?? [];
      const nameOf = (key: string) => people.find((member) => member.userId === (key === "me" ? secure.myId : Number(key)))?.name || "Member";
      const result = await verdict(message, people.length, nameOf);
      if (!result) return;
      const mart = { summary: message.mart.summary, read: 0, decides: message.id };
      await deliver(thread, { text: result.text, mart, products: [result.winner] }, id);
    } finally {
      deciding.current.delete(id);
    }
  }

  function remove(message: ChatMessageItem, everyone: boolean) {
    if (!activeThread || !isPeople(activeThread)) return;
    eraseFromBackup(secure.userKey, { threadId: activeThread.id, messageId: message.id });
    if (everyone) {
      void sendChange(activeThread, { kind: "delete", targetId: message.id, author: secure.myId }, message, "The message was not deleted for everyone.");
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
    const timer = settings.defaultTimer ?? 0;
    const fresh = !messaging.threads.some((t) => t.id === id);
    const thread = { ...newPeerThread(peer.userId, peer.phone), lastAt: Date.now(), timer: timer || undefined };
    setThreads((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, thread]));
    // A new chat starts with my default timer, and the other side is told, as in WhatsApp.
    if (fresh && timer) signal(thread, { kind: "timer", expiresIn: timer });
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
    vote,
    decide,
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
    sending: sending.filter((item) => item.threadId === activeThread?.id),
    cancelSending: (id: string) => aborts.current.get(id)?.abort(),
    uploadNote: [note, martNote].find((item) => item && item.threadId === activeThread?.id)?.text ?? "",
    statusLine: groupLine ?? (typing ? "typing..." : (presence?.peerId === peerId && presence?.text) || "End-to-end encrypted"),
    typing,
  };
}

export type PeerChat = ReturnType<typeof usePeerChat>;
