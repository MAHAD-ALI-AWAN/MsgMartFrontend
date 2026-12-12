import { useRef, useState } from "react";
import { Archive, BellOff, Lock, LockOpen, CheckCheck, Sparkles, Pin, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ChatThreadItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { ThreadAvatar } from "./ThreadAvatar";

interface ThreadListItemProps {
  thread: ChatThreadItem;
  isActive: boolean;
  onSelect: (threadId: string) => void;
  /** Swiping a row reveals Pin on one side and Archive and Delete on the other. */
  onToggle?: (threadId: string, key: "pinned" | "archived" | "locked") => void;
  /** Only given for a chat that can be deleted. */
  onDelete?: (threadId: string) => void;
}

const ACTION = 72;

export function ThreadListItem({
  thread,
  isActive,
  onSelect,
  onToggle,
  onDelete,
}: ThreadListItemProps) {
  const swipeable = Boolean(onToggle);
  const right = ACTION * (onDelete ? 3 : 2);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touch = useRef({ x: 0, y: 0, from: 0, axis: "" as "" | "x" | "y" });
  const settle = (to: number) => setDx(to);
  // Chats with people show blue ticks only once the message has been read.
  const unread = thread.category === "people" && thread.messages.at(-1)?.status !== "read";

  const act = (run: () => void) => () => {
    settle(0);
    run();
  };

  return (
    <div
      className="relative overflow-hidden"
      onTouchStart={(event) => {
        if (!swipeable) return;
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, from: dx, axis: "" };
      }}
      onTouchMove={(event) => {
        if (!swipeable) return;
        const t = touch.current;
        const moveX = event.touches[0].clientX - t.x;
        const moveY = event.touches[0].clientY - t.y;
        if (!t.axis && Math.hypot(moveX, moveY) > 8) t.axis = Math.abs(moveX) > Math.abs(moveY) ? "x" : "y";
        if (t.axis !== "x") return;
        setDragging(true);
        setDx(Math.max(-right, Math.min(ACTION, t.from + moveX)));
      }}
      onTouchEnd={() => {
        if (touch.current.axis !== "x") return;
        setDragging(false);
        settle(dx > ACTION / 2 ? ACTION : dx < -right / 2 ? -right : 0);
      }}
    >
      {swipeable && (
        <>
          <div className="absolute inset-y-0 left-0 flex" style={{ width: ACTION }}>
            <button type="button" onClick={act(() => onToggle?.(thread.id, "pinned"))} aria-label={thread.pinned ? "Unpin chat" : "Pin chat"} className="flex flex-1 flex-col items-center justify-center gap-1 bg-brand-600 text-[11px] text-white">
              <Pin className="size-5" /> {thread.pinned ? "Unpin" : "Pin"}
            </button>
          </div>
          <div className="absolute inset-y-0 right-0 flex" style={{ width: right }}>
            <button type="button" onClick={act(() => onToggle?.(thread.id, "archived"))} aria-label={thread.archived ? "Unarchive chat" : "Archive chat"} className="flex flex-1 flex-col items-center justify-center gap-1 bg-shade-600 text-[11px] text-white">
              <Archive className="size-5" /> {thread.archived ? "Unarchive" : "Archive"}
            </button>
            <button type="button" onClick={act(() => onToggle?.(thread.id, "locked"))} aria-label={thread.locked ? "Unlock chat" : "Lock chat"} className="flex flex-1 flex-col items-center justify-center gap-1 bg-shade-700 text-[11px] text-white">
              {thread.locked ? <LockOpen className="size-5" /> : <Lock className="size-5" />} {thread.locked ? "Unlock" : "Lock"}
            </button>
            {onDelete && (
              <button type="button" onClick={act(() => onDelete(thread.id))} aria-label="Delete chat" className="flex flex-1 flex-col items-center justify-center gap-1 bg-rose-600 text-[11px] text-white">
                <Trash2 className="size-5" /> Delete
              </button>
            )}
          </div>
        </>
      )}
    <button
      type="button"
      onClick={() => (dx !== 0 ? settle(0) : onSelect(thread.id))}
      style={{ transform: `translateX(${dx}px)`, touchAction: "pan-y" }}
      className={cn(
        "relative flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left",
        dragging ? "" : "transition-transform duration-200",
        isActive ? "bg-shade-900" : "bg-shade-950 hover:bg-shade-900"
      )}
    >
      <ThreadAvatar
        className="size-11"
        initials={thread.avatarInitials}
        image={thread.avatar}
        isAi={thread.isAi || thread.isStore}
        online={thread.online}
      />

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium text-white">
              {thread.title}
            </span>
            {thread.isAi && (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-400" />
            )}
          </div>
          <span
            className={cn(
              "shrink-0 text-[11px]",
              thread.unreadCount > 0
                ? "font-medium text-brand-400"
                : "text-shade-500"
            )}
          >
            {thread.updatedAt}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 text-xs text-shade-400">
            {thread.lastMessageFromBuyer && (
              <CheckCheck className={cn("h-3.5 w-3.5 shrink-0", unread ? "text-shade-500" : "text-sky-400")} />
            )}
            <span className="truncate">{thread.lastMessage}</span>
            {thread.muted && <BellOff className="size-3 shrink-0 text-shade-500" aria-label="Muted" />}
            {thread.pinned && <Pin className="size-3 shrink-0 text-shade-500" aria-label="Pinned" />}
          </div>

          {thread.unreadCount > 0 ? (
            <Badge className="h-4 min-w-4 shrink-0 bg-brand-500 px-1 text-[10px] font-bold text-shade-950">
              {thread.unreadCount}
            </Badge>
          ) : thread.tag ? (
            <Badge
              variant="secondary"
              className="h-auto shrink-0 rounded bg-shade-900 px-1.5 py-0.5 text-[10px] font-normal text-shade-400"
            >
              {thread.tag}
            </Badge>
          ) : null}
        </div>
      </div>
    </button>
    </div>
  );
}
