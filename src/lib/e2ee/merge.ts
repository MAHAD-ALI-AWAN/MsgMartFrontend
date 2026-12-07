import type { ChatThreadItem } from "@/data/chats";

/** Brings restored chats back without dropping anything newer on this device. */
export function mergeThreads(current: ChatThreadItem[], restored: ChatThreadItem[]): ChatThreadItem[] {
  let next = current;
  for (const old of restored) {
    if ((!old.peerId && !old.groupId) || !Array.isArray(old.messages)) continue;
    const here = next.find((thread) => thread.id === old.id);
    if (!here) {
      next = [...next, { ...old, unreadCount: 0 }];
      continue;
    }
    const known = new Set(here.messages.map((message) => message.id));
    const missing = old.messages.filter((message) => !known.has(message.id));
    next = next.map((thread) => (thread === here ? { ...here, messages: [...missing, ...here.messages].slice(-500) } : thread));
  }
  return next;
}
