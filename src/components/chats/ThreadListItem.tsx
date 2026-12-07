import { BellOff, CheckCheck, Sparkles, Pin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ChatThreadItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { ThreadAvatar } from "./ThreadAvatar";

interface ThreadListItemProps {
  thread: ChatThreadItem;
  isActive: boolean;
  onSelect: (threadId: string) => void;
}

export function ThreadListItem({
  thread,
  isActive,
  onSelect,
}: ThreadListItemProps) {
  // Chats with people show blue ticks only once the message has been read.
  const unread = thread.category === "people" && thread.messages.at(-1)?.status !== "read";

  return (
    <button
      type="button"
      onClick={() => onSelect(thread.id)}
      className={cn(
        "flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors",
        isActive ? "bg-zinc-800/80" : "hover:bg-zinc-900/80"
      )}
    >
      <ThreadAvatar
        className="size-11"
        initials={thread.avatarInitials}
        image={thread.avatar}
        isAi={thread.isAi}
        online={thread.online}
      />

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium text-white">
              {thread.title}
            </span>
            {thread.isAi && (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            )}
          </div>
          <span
            className={cn(
              "shrink-0 text-[11px]",
              thread.unreadCount > 0
                ? "font-medium text-emerald-400"
                : "text-zinc-500"
            )}
          >
            {thread.updatedAt}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 text-xs text-zinc-400">
            {thread.lastMessageFromBuyer && (
              <CheckCheck className={cn("h-3.5 w-3.5 shrink-0", unread ? "text-zinc-500" : "text-sky-400")} />
            )}
            <span className="truncate">{thread.lastMessage}</span>
            {thread.muted && <BellOff className="size-3 shrink-0 text-zinc-500" aria-label="Muted" />}
            {thread.pinned && <Pin className="size-3 shrink-0 text-zinc-500" aria-label="Pinned" />}
          </div>

          {thread.unreadCount > 0 ? (
            <Badge className="h-4 min-w-4 shrink-0 bg-emerald-500 px-1 text-[10px] font-bold text-zinc-950">
              {thread.unreadCount}
            </Badge>
          ) : thread.tag ? (
            <Badge
              variant="secondary"
              className="h-auto shrink-0 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-normal text-zinc-400"
            >
              {thread.tag}
            </Badge>
          ) : null}
        </div>
      </div>
    </button>
  );
}
