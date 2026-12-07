// Statuses are ordinary encrypted events that this device forgets after a day.
import type { Effects } from "./apply";
import { cleanMedia, text } from "./apply";
import type { MediaInfo } from "./engine";

export interface Status {
  id: string;
  /** 0 for my own. */
  authorId: number;
  author: string;
  text: string;
  media?: MediaInfo;
  createdAt: number;
  /** Who has seen my status. */
  viewers?: number[];
  /** Whether I have seen theirs. */
  seen?: boolean;
}

export const STATUS_MS = 24 * 60 * 60 * 1000;
export const NO_STATUSES: Status[] = [];

export const liveStatuses = (statuses: Status[], now = Date.now()) => statuses.filter((item) => now - item.createdAt < STATUS_MS);

export function applyStatuses(current: Status[], arrived: Effects["statuses"]): Status[] {
  let next = liveStatuses(current);
  for (const { peerId, phone, event, mine } of arrived) {
    // My own, posted from another device, are filed under 0.
    const authorId = mine ? 0 : peerId;
    if (event.kind === "status-view") {
      next = next.map((item) =>
        item.authorId === 0 && item.id === event.targetId ? { ...item, viewers: [...new Set([...(item.viewers ?? []), peerId])] } : item
      );
      continue;
    }
    if (event.kind === "status-delete") {
      next = next.filter((item) => !(item.authorId === authorId && item.id === event.targetId));
      continue;
    }
    const id = text(event.id, 80);
    if (next.some((item) => item.authorId === authorId && item.id === id)) continue;
    // A sender's clock cannot keep a status alive longer than a day from now.
    const createdAt = Math.min(Date.parse(event.sentAt) || 0, Date.now());
    next = [...next, { id, authorId, author: mine ? "My status" : phone, text: text(event.text, 700), media: cleanMedia(event.media), createdAt }];
  }
  return liveStatuses(next).slice(-200);
}
