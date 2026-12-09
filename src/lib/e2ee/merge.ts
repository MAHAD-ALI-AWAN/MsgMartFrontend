import type { ChatThreadItem } from "@/data/chats";
import { isPeople, preview } from "./apply";

/** What a backup holds: chats with people, groups, and the MsgMart AI chat. */
export const isKept = (thread: ChatThreadItem) => isPeople(thread) || (Boolean(thread.isAi) && thread.messages.length > 0);

/** Something removed here that the backup must forget too. No messageId: the whole chat is cleared. */
export interface Erasure {
  threadId: string;
  messageId?: string;
  /** The chat itself is removed, not only its messages. */
  drop?: boolean;
}

export function applyErasures(threads: ChatThreadItem[], erasures: Erasure[]): ChatThreadItem[] {
  return erasures.reduce(
    (all, { threadId, messageId, drop }) =>
      drop
        ? all.filter((thread) => thread.id !== threadId)
        : all.map((thread) => {
            if (thread.id !== threadId) return thread;
            const messages = messageId ? thread.messages.filter((message) => message.id !== messageId) : [];
            const last = messages[messages.length - 1];
            return { ...thread, messages, lastMessage: last ? preview(last) : "" };
          }),
    threads
  );
}

/** Brings restored chats back without dropping anything newer on this device. */
export function mergeThreads(current: ChatThreadItem[], restored: ChatThreadItem[]): ChatThreadItem[] {
  let next = current;
  for (const old of restored) {
    if ((!old.peerId && !old.groupId && !old.isAi) || !Array.isArray(old.messages)) continue;
    const here = next.find((thread) => thread.id === old.id);
    if (!here) {
      next = [...next, { ...old, unreadCount: 0 }];
      continue;
    }
    const known = new Set(here.messages.map((message) => message.id));
    const missing = old.messages.filter((message) => !known.has(message.id));
    // An untouched chat here takes the restored one's last line as well.
    const line = here.messages.length ? {} : { lastMessage: old.lastMessage, updatedAt: old.updatedAt, lastAt: old.lastAt, unreadCount: 0 };
    next = next.map((thread) => (thread === here ? { ...here, ...line, messages: [...missing, ...here.messages].slice(-500) } : thread));
  }
  return next;
}
