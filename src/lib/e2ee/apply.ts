// What arriving events do to the chats saved on this device.
import type { ChatMessageItem, ChatThreadItem } from "@/data/chats";
import type { CallSignal, MediaInfo, Received, SecureText } from "./engine";
import { cleanMart } from "../mart";

export const MAX_KEPT = 500;
const RANK = { sent: 1, delivered: 2, read: 3 } as const;

export const peerThreadId = (peerId: number) => `peer-${peerId}`;
export const groupThreadId = (groupId: string) => `group-${groupId}`;
/** Their ids are prefixed, so they can never collide with or overwrite ours. */
export const incomingId = (peerId: number, id: string) => `in-${peerId}-${id}`;
/** The id its author knows a message by. */
export const originalId = (id: string) => id.replace(/^in-\d+-/, "");
/** A message with someone, or in a group. */
export const isPeople = (thread: ChatThreadItem) => thread.peerId !== undefined || thread.groupId !== undefined;

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function newPeerThread(peerId: number, phone: string, request = false): ChatThreadItem {
  return {
    id: peerThreadId(peerId),
    peerId,
    phone,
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

export function newGroupThread(groupId: string, name: string): ChatThreadItem {
  return {
    ...newPeerThread(0, name),
    id: groupThreadId(groupId),
    peerId: undefined,
    phone: undefined,
    groupId,
    avatarInitials: name.slice(0, 2).toUpperCase(),
    members: [],
    lastAt: Date.now(),
  };
}

export const preview = (message: Pick<ChatMessageItem, "text" | "media" | "deleted">) =>
  message.deleted ? "Message deleted" : message.text || (message.media ? `📎 ${message.media.name}` : "");

export interface Effects {
  /** Messages to report as delivered, by sender and chat. */
  delivered: Array<{ peerId: number; groupId?: string; ids: string[] }>;
  typing: number[];
  calls: Array<{ peerId: number; phone: string; sentAt: string; signal: CallSignal; groupId?: string; mine?: boolean }>;
  statuses: Array<{ peerId: number; phone: string; event: SecureText; mine?: boolean }>;
  /** New messages worth a notification. */
  arrived: Array<{ title: string; text: string }>;
  /** A group this device does not know yet. */
  unknownGroup: boolean;
}

const choiceOf = (value: unknown) => (Number.isInteger(value) ? Math.min(20, Math.max(-1, value as number)) : -1);

/** Disappearing messages last at most this many seconds. */
const MAX_TIMER = 90 * 24 * 60 * 60;
export const cleanTimer = (value: unknown) => {
  const seconds = Math.floor(Number(value));
  return seconds > 0 ? Math.min(seconds, MAX_TIMER) : undefined;
};

export function dropExpired(threads: ChatThreadItem[], now = Date.now()): ChatThreadItem[] {
  if (!threads.some((thread) => thread.messages.some((message) => message.expiresAt && message.expiresAt <= now))) return threads;
  return threads.map((thread) => {
    const messages = thread.messages.filter((message) => !message.expiresAt || message.expiresAt > now);
    if (messages.length === thread.messages.length) return thread;
    const last = messages[messages.length - 1];
    return { ...thread, messages, lastMessage: last ? preview(last) : "" };
  });
}

export const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

export function cleanMedia(media: MediaInfo | undefined): MediaInfo | undefined {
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

function martFields(value: unknown): Pick<ChatMessageItem, "mart" | "products"> {
  const answer = cleanMart(value);
  return answer ? { mart: { summary: answer.summary, read: answer.read, decides: answer.decides, drop: answer.drop }, products: answer.products } : {};
}

/** One tick until everyone has it, two blue once everyone has read it. */
function groupStatus(message: ChatMessageItem, others: number[]): ChatMessageItem["status"] {
  const has = (list: number[] | undefined, id: number) => list?.includes(id) ?? false;
  if (others.length && others.every((id) => has(message.readBy, id))) return "read";
  if (others.length && others.every((id) => has(message.deliveredTo, id) || has(message.readBy, id))) return "delivered";
  return message.status;
}

function receipt(thread: ChatThreadItem, from: number, event: SecureText, myId: number): ChatThreadItem {
  const ids = new Set(Array.isArray(event.ids) ? event.ids : []);
  const status = event.status === "read" ? "read" : "delivered";
  const others = (thread.members ?? []).map((member) => member.userId).filter((id) => id !== myId);
  return {
    ...thread,
    messages: thread.messages.map((m) => {
      if (m.sender !== "buyer" || !ids.has(m.id)) return m;
      if (thread.groupId) {
        const field = status === "read" ? "readBy" : "deliveredTo";
        const next = { ...m, [field]: [...new Set([...(m[field] ?? []), from])] };
        return { ...next, status: groupStatus(next, others) };
      }
      // Ticks only move forward.
      return RANK[status] > RANK[m.status ?? "sent"] ? { ...m, status } : m;
    }),
  };
}

/** Deletions, edits and reactions change messages already in the chat. */
function change(thread: ChatThreadItem, from: number, event: SecureText, myId: number): ChatThreadItem {
  const author = Number(event.author);
  const raw = text(event.targetId, 80);
  const target = author === myId ? raw : incomingId(author, raw);
  // Someone can only edit or delete what they wrote.
  if (event.kind !== "react" && event.kind !== "vote" && author !== from) return thread;

  const messages = thread.messages.map((m) => {
    if (m.id !== target) return m;
    if (event.kind === "react") return { ...m, reactions: { ...m.reactions, [from]: text(event.emoji, 8) || undefined } };
    // Anyone in the group votes on the AI's answer, one vote each.
    if (event.kind === "vote") return m.mart ? { ...m, votes: { ...m.votes, [from]: choiceOf(event.choice) } } : m;
    if (m.sender !== "other") return m;
    if (event.kind === "edit") return m.deleted ? m : { ...m, text: text(event.text, 2000), edited: true };
    return { id: m.id, sender: m.sender, from: m.from, timestamp: m.timestamp, text: "", deleted: true, seen: true };
  });
  const last = messages[messages.length - 1];
  return { ...thread, messages, lastMessage: last ? preview(last) : "" };
}

/** What I did on another of my devices, repeated here. */
function mirrored(thread: ChatThreadItem, event: SecureText, myId: number): ChatThreadItem {
  if (event.kind === "timer") return { ...thread, timer: cleanTimer(event.expiresIn) };
  if (event.kind === "receipt") {
    const ids = new Set(Array.isArray(event.ids) ? event.ids : []);
    return { ...thread, unreadCount: 0, messages: thread.messages.map((m) => (ids.has(m.id) ? { ...m, seen: true } : m)) };
  }
  if (event.kind) {
    const author = Number(event.author);
    const raw = text(event.targetId, 80);
    const target = author === myId ? raw : incomingId(author, raw);
    const messages = thread.messages.map((m) => {
      if (m.id !== target) return m;
      if (event.kind === "react") return { ...m, reactions: { ...m.reactions, me: text(event.emoji, 8) || undefined } };
      if (event.kind === "vote") return m.mart ? { ...m, votes: { ...m.votes, me: choiceOf(event.choice) } } : m;
      if (event.kind === "edit") return { ...m, text: text(event.text, 2000), edited: true };
      return { id: m.id, sender: m.sender, timestamp: m.timestamp, text: "", deleted: true, status: m.status };
    });
    const last = messages[messages.length - 1];
    return { ...thread, messages, lastMessage: last ? preview(last) : "" };
  }
  const id = text(event.id, 80);
  if (thread.messages.some((m) => m.id === id)) return thread;
  const sentAt = Date.parse(event.sentAt) || Date.now();
  const timer = cleanTimer(event.expiresIn);
  const message: ChatMessageItem = {
    id,
    sender: "buyer",
    status: "sent",
    text: text(event.text, 2000),
    media: cleanMedia(event.media),
    replyTo: text(event.replyTo, 200) || undefined,
    forwarded: Boolean(event.forwarded) || undefined,
    ...martFields(event.mart),
    timestamp: clock(event.sentAt),
    sentAt,
    expiresAt: timer ? sentAt + timer * 1000 : undefined,
  };
  return {
    ...thread,
    request: false,
    unreadCount: 0,
    lastMessage: preview(message),
    lastMessageFromBuyer: true,
    updatedAt: message.timestamp,
    lastAt: sentAt,
    messages: [...thread.messages, message].slice(-MAX_KEPT),
  };
}

export function applyIncoming(threads: ChatThreadItem[], received: Received[], openId: string, myId: number) {
  const effects: Effects = { delivered: [], typing: [], calls: [], statuses: [], arrived: [], unknownGroup: false };
  let next = threads;
  const save = (thread: ChatThreadItem) => {
    next = next.some((entry) => entry.id === thread.id)
      ? next.map((entry) => (entry.id === thread.id ? thread : entry))
      : [...next, thread];
  };

  for (const item of received) {
    const event = item.message;

    // Only my own devices can write as me; the sender was checked while decrypting.
    if (item.from === myId) {
      if (!event) continue;
      if (event.kind === "call" && event.call) {
        effects.calls.push({ peerId: myId, phone: item.phone, sentAt: item.sentAt, signal: event.call, mine: true });
      } else if (event.kind === "status" || event.kind === "status-delete") {
        effects.statuses.push({ peerId: myId, phone: item.phone, event, mine: true });
      } else if (event.mirror) {
        const { peerId, groupId, phone } = event.mirror;
        if (!peerId && !groupId) continue;
        const id = groupId ? groupThreadId(groupId) : peerThreadId(peerId!);
        const existing = next.find((entry) => entry.id === id);
        if (!existing && groupId) effects.unknownGroup = true;
        save(mirrored(existing ?? (groupId ? newGroupThread(groupId, "Group") : newPeerThread(peerId!, text(phone, 32) || "Contact")), event, myId));
      }
      continue;
    }

    const groupId = item.groupId ?? undefined;
    const id = groupId ? groupThreadId(groupId) : peerThreadId(item.from);
    const existing = next.find((entry) => entry.id === id);
    const thread = existing ?? (groupId ? newGroupThread(groupId, "Group") : newPeerThread(item.from, item.phone, !item.accepted));
    if (groupId && !existing) effects.unknownGroup = true;

    if (event?.kind) {
      if (event.kind === "typing") {
        if (!groupId && Date.now() - Date.parse(item.sentAt) < 15000) effects.typing.push(item.from);
      } else if (event.kind === "call") {
        // Only people already accepted, or group members, may ring.
        if (item.accepted && event.call) effects.calls.push({ peerId: item.from, phone: item.phone, sentAt: item.sentAt, signal: event.call, groupId });
      } else if (event.kind === "status" || event.kind === "status-delete" || event.kind === "status-view") {
        if (item.accepted) effects.statuses.push({ peerId: item.from, phone: item.phone, event });
      } else if (event.kind === "timer") {
        if (existing && item.accepted) save({ ...thread, timer: cleanTimer(event.expiresIn) });
      } else if (existing) {
        save(event.kind === "receipt" ? receipt(thread, item.from, event, myId) : change(thread, item.from, event, myId));
      }
      continue;
    }

    const messageId = event ? incomingId(item.from, text(event.id, 80)) : `env-${item.envelopeId}`;
    if (thread.messages.some((message) => message.id === messageId)) continue;
    const timer = cleanTimer(event?.expiresIn);
    const message: ChatMessageItem = {
      id: messageId,
      sender: "other",
      from: item.from,
      text: event ? text(event.text, 2000) : "This message could not be decrypted.",
      media: cleanMedia(event?.media),
      replyTo: text(event?.replyTo, 200) || undefined,
      forwarded: Boolean(event?.forwarded) || undefined,
      ...(groupId ? martFields(event?.mart) : {}),
      timestamp: clock(item.sentAt),
      sentAt: Date.parse(item.sentAt),
      expiresAt: timer ? Date.parse(item.sentAt) + timer * 1000 : undefined,
    };
    if (event) {
      const entry = effects.delivered.find((done) => done.peerId === item.from && done.groupId === groupId);
      if (entry) entry.ids.push(text(event.id, 80));
      else if (item.accepted) effects.delivered.push({ peerId: item.from, groupId, ids: [text(event.id, 80)] });
    }
    if (!thread.muted) effects.arrived.push({ title: thread.title || item.phone, text: preview(message) });
    save({
      ...thread,
      request: groupId ? false : !item.accepted,
      lastMessage: preview(message),
      lastMessageFromBuyer: false,
      updatedAt: message.timestamp,
      lastAt: message.sentAt,
      unreadCount: openId === id && !document.hidden ? 0 : thread.unreadCount + 1,
      messages: [...thread.messages, message].slice(-MAX_KEPT),
    });
  }
  return { threads: next, effects };
}
