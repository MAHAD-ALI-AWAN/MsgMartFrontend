// What arriving events do to the chats saved on this device.
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import type { CallSignal, MediaInfo, Received, SecureText } from "./engine";

const MAX_KEPT = 500;
const RANK = { sent: 1, delivered: 2, read: 3 } as const;

export const peerThreadId = (peerId: number) => `peer-${peerId}`;
/** Their ids are prefixed, so they can never collide with or overwrite ours. */
export const incomingId = (peerId: number, id: string) => `in-${peerId}-${id}`;

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function newPeerThread(peerId: number, phone: string, request = false): ChatThreadItem {
  return {
    id: peerThreadId(peerId),
    peerId,
    request,
    title: phone,
    avatarInitials: phone.slice(-2),
    online: false,
    lastSeen: "End-to-end encrypted",
    subtitle: "",
    category: "people",
    tag: "",
    unreadCount: 0,
    lastMessage: "",
    updatedAt: "",
    quickReplies: [],
    messages: [],
  };
}

export const preview = (message: Pick<ChatMessageItem, "text" | "media" | "deleted">) =>
  message.deleted ? "Message deleted" : message.text || (message.media ? `📎 ${message.media.name}` : "");

export interface Effects {
  /** Message ids to report as delivered, by sender. */
  delivered: Map<number, string[]>;
  typing: number[];
  calls: Array<{ peerId: number; phone: string; sentAt: string; signal: CallSignal }>;
  /** New messages worth a notification. */
  arrived: Array<{ phone: string; text: string }>;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

function cleanMedia(media: MediaInfo | undefined): MediaInfo | undefined {
  if (!media || !/^[a-f0-9]{32}$/.test(media.mediaId)) return undefined;
  return {
    mediaId: media.mediaId,
    key: text(media.key, 64),
    iv: text(media.iv, 32),
    hash: text(media.hash, 64),
    name: text(media.name, 120) || "file",
    mime: text(media.mime, 100),
    size: Number(media.size) || 0,
  };
}

/** Receipts, deletions and reactions change messages already in the chat. */
function change(thread: ChatThreadItem, event: SecureText): ChatThreadItem {
  const peerId = thread.peerId!;
  if (event.kind === "receipt") {
    const ids = new Set(Array.isArray(event.ids) ? event.ids : []);
    const status = event.status === "read" ? "read" : "delivered";
    return {
      ...thread,
      messages: thread.messages.map((m) =>
        // Ticks only move forward.
        m.sender === "buyer" && ids.has(m.id) && RANK[status] > RANK[m.status ?? "sent"] ? { ...m, status } : m
      ),
    };
  }
  const target = event.own ? incomingId(peerId, text(event.targetId, 80)) : text(event.targetId, 80);
  const messages = thread.messages.map((m) => {
    if (m.id !== target) return m;
    if (event.kind === "react") return { ...m, reactions: { ...m.reactions, them: text(event.emoji, 8) || undefined } };
    // Someone can only delete what they wrote.
    return m.sender === "other" ? { id: m.id, sender: m.sender, timestamp: m.timestamp, text: "", deleted: true, seen: true } : m;
  });
  const last = messages[messages.length - 1];
  return { ...thread, messages, lastMessage: last ? preview(last) : "" };
}

export function applyIncoming(threads: ChatThreadItem[], received: Received[], openId: string) {
  const effects: Effects = { delivered: new Map(), typing: [], calls: [], arrived: [] };
  let next = threads;
  const save = (thread: ChatThreadItem) => {
    next = next.some((entry) => entry.id === thread.id)
      ? next.map((entry) => (entry.id === thread.id ? thread : entry))
      : [...next, thread];
  };

  for (const item of received) {
    const id = peerThreadId(item.from);
    const existing = next.find((entry) => entry.id === id);
    const thread = existing ?? newPeerThread(item.from, item.phone, !item.accepted);
    const event = item.message;

    if (event?.kind) {
      if (event.kind === "typing") {
        if (Date.now() - Date.parse(item.sentAt) < 15000) effects.typing.push(item.from);
      } else if (event.kind === "call") {
        // Only people already accepted may ring.
        if (item.accepted && event.call) effects.calls.push({ peerId: item.from, phone: item.phone, sentAt: item.sentAt, signal: event.call });
      } else if (existing) {
        save(change(thread, event));
      }
      continue;
    }

    const messageId = event ? incomingId(item.from, text(event.id, 80)) : `env-${item.envelopeId}`;
    if (thread.messages.some((message) => message.id === messageId)) continue;
    const message: ChatMessageItem = {
      id: messageId,
      sender: "other",
      text: event ? text(event.text, 2000) : "This message could not be decrypted.",
      media: cleanMedia(event?.media),
      replyTo: text(event?.replyTo, 200) || undefined,
      timestamp: clock(item.sentAt),
    };
    if (event) effects.delivered.set(item.from, [...(effects.delivered.get(item.from) ?? []), text(event.id, 80)]);
    effects.arrived.push({ phone: item.phone, text: preview(message) });
    save({
      ...thread,
      request: !item.accepted,
      lastMessage: preview(message),
      lastMessageFromBuyer: false,
      updatedAt: message.timestamp,
      unreadCount: openId === id && !document.hidden ? 0 : thread.unreadCount + 1,
      messages: [...thread.messages, message].slice(-MAX_KEPT),
    });
  }
  return { threads: next, effects };
}
