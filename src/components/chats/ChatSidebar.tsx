"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, Lock, MoreVertical, Search, SquarePen, Trash2, UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChatThreadItem } from "@/data/chats";
import { loadNotices } from "@/lib/notices";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { GuideBubble } from "@/components/GuideBubble";
import { ThreadListItem } from "./ThreadListItem";
import { FILTER_TABS, type FilterTab } from "./types";

interface ChatSidebarProps {
  threads: ChatThreadItem[];
  filteredThreads: ChatThreadItem[];
  activeThreadId: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeFilter: FilterTab;
  onFilterChange: (filter: FilterTab) => void;
  onSelectThread: (threadId: string) => void;
  onResetActiveChat: () => void;
  onToggleThread: (threadId: string, key: "pinned" | "archived" | "locked") => void;
  /** Showing the locked chats instead of the list. */
  lockedView: boolean;
  onOpenLocked: () => void;
  onCloseLocked: () => void;
  onDeleteThread: (threadId: string) => void;
  onNewChat: () => void;
  onNewGroup: () => void;
  /** Opens a chat with someone typed as @username. Resolves with a reason when it cannot. */
  onStartChat?: (target: string) => Promise<string | void>;
  className?: string;
}

export function ChatSidebar({
  threads,
  filteredThreads,
  activeThreadId,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  onSelectThread,
  onResetActiveChat,
  onToggleThread,
  lockedView,
  onOpenLocked,
  onCloseLocked,
  onDeleteThread,
  onNewChat,
  onNewGroup,
  onStartChat,
  className,
}: ChatSidebarProps) {
  const [startNote, setStartNote] = useState("");
  const [starting, setStarting] = useState(false);
  const typedUsername = /^@[A-Za-z0-9._]{3,24}$/.test(searchQuery.trim()) ? searchQuery.trim().toLowerCase() : "";
  const [menuOpen, setMenuOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteId, setDeleteId] = useState("");
  const lockedCount = threads.filter((thread) => thread.locked).length;
  const shownThreads = threads.filter((thread) => thread.locked).sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
  const session = useSession();
  const activeThread = threads.find((thread) => thread.id === activeThreadId);

  const contacts = threads.filter((thread) => thread.category === "people").length;

  return (
    <aside
      data-area="chat list"
      data-private="chat list"
      className={cn(
        "relative w-full min-w-0 flex-col border-r border-shade-800/80 bg-shade-950/90 md:w-[350px] md:shrink-0 lg:w-[380px]",
        className
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 bg-shade-950/90 px-4">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold text-white">Chats</h2>
          <p className="sr-only">
            {contacts > 0 ? `1 AI shopper · ${contacts} ${contacts === 1 ? "contact" : "contacts"}` : "AI shopper"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <BellLink />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onNewChat}
            aria-label="New chat"
            title="New chat"
            className="size-9 rounded-full text-shade-300 hover:bg-shade-800 hover:text-white"
          >
            <SquarePen className="size-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Open chats menu"
            aria-expanded={menuOpen}
            className="size-9 rounded-full text-shade-300 hover:bg-shade-800 hover:text-white"
          >
            {menuOpen ? <X className="size-5" /> : <MoreVertical className="size-5" />}
          </Button>
        </div>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="Close chats menu"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-2 top-12 z-40 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-shade-700/90 bg-shade-950 py-1.5 shadow-2xl">
            {session && (
              <div className="mx-1 mb-1 rounded-lg bg-shade-900 px-3 py-2">
                <p className="truncate text-xs font-medium text-white">@{session.username ?? session.phone}</p>
                <p className="text-[10px] text-shade-500">Signed in</p>
              </div>
            )}

            <div className="mx-1 border-t border-shade-800 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNewGroup();
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-shade-300 hover:bg-shade-800"
              >
                <Users className="size-4 text-shade-400" />
                New group
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setClearOpen(true);
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-shade-300 hover:bg-shade-800"
              >
                <Trash2 className="size-4 text-shade-400" />
                Clear active chat
              </button>
            </div>
          </div>
        </>
      )}

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Clear active chat?</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">
              {`This will clear messages in ${activeThread?.title ?? "this chat"} and reset its session context.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="border-shade-700 bg-shade-900 text-shade-200 hover:bg-shade-800"
              onClick={() => setClearOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-rose-600 text-white hover:bg-rose-500"
              onClick={() => {
                setClearOpen(false);
                onResetActiveChat();
              }}
            >
              Clear chat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteId)} onOpenChange={(value) => !value && setDeleteId("")}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Delete this chat?</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">The chat goes from your list, from this phone and from your backup. The other person keeps their copy. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button type="button" variant="outline" className="border-shade-700 bg-shade-900 text-shade-200 hover:bg-shade-800" onClick={() => setDeleteId("")}>Cancel</Button>
            <Button type="button" className="bg-rose-600 text-white hover:bg-rose-500" onClick={() => { const id = deleteId; setDeleteId(""); onDeleteThread(id); }}>Delete chat</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="shrink-0 space-y-2 border-b border-shade-800/60 px-3 pb-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-shade-500" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search, or type @username to chat"
            className="h-9 rounded-lg border-0 bg-shade-900 pr-8 pl-8 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/50 focus-visible:ring-0"
          />
          {searchQuery && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 text-shade-500 hover:bg-transparent hover:text-shade-300"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <Tabs value={activeFilter} onValueChange={(value) => onFilterChange(value as FilterTab)}>
          <TabsList className="group-data-horizontal/tabs:h-auto w-full justify-start gap-1.5 overflow-x-auto overflow-y-hidden bg-transparent p-0">
            {FILTER_TABS.filter((tab) => (tab.id !== "people" || contacts > 0) && (tab.id !== "archived" || threads.some((t) => t.archived))).map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="h-auto flex-none rounded-full bg-shade-900 px-2.5 py-1 text-[11px] text-shade-400 hover:bg-shade-800 hover:text-shade-200 data-active:bg-brand-500/20 data-active:text-brand-300 data-active:ring-1 data-active:ring-brand-500/35 dark:data-active:border-transparent dark:data-active:bg-brand-500/20 dark:data-active:text-brand-300"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {typedUsername && onStartChat && (
          <div className="border-b border-shade-800/60">
            <button
              type="button"
              disabled={starting}
              onClick={async () => {
                setStarting(true);
                setStartNote("");
                const problem = await onStartChat(typedUsername);
                setStarting(false);
                if (problem) setStartNote(problem);
                else onSearchChange("");
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-shade-900 disabled:opacity-60"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shade-800 text-brand-400"><UserPlus className="size-5" /></span>
              <span className="text-sm text-white">Chat with {typedUsername}</span>
            </button>
            {startNote && <p role="alert" className="px-4 pb-3 text-xs text-rose-300">{startNote}</p>}
          </div>
        )}
        {lockedView ? (
          <>
            <div className="flex items-center gap-2 border-b border-shade-800/60 px-3 py-2">
              <Button type="button" variant="ghost" size="icon" onClick={onCloseLocked} aria-label="Back to chats" className="size-8 text-shade-300"><ArrowLeft className="size-4" /></Button>
              <span className="text-sm font-medium text-white">Locked chats</span>
            </div>
            {shownThreads.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-shade-500">No locked chats. Swipe a chat and tap Lock.</div>
            ) : (
              shownThreads.map((thread, index) => (
                <div key={thread.id}>
                  {index > 0 && <Separator className="bg-shade-900" />}
                  <ThreadListItem thread={thread} isActive={thread.id === activeThreadId} onSelect={onSelectThread} onToggle={onToggleThread} onDelete={(thread.peerId && !thread.groupId) || (thread.groupId && thread.left) ? setDeleteId : undefined} />
                </div>
              ))
            )}
          </>
        ) : (
          <>
            {lockedCount > 0 && !searchQuery && (
              <button type="button" onClick={onOpenLocked} className="flex w-full items-center gap-3 border-b border-shade-800/60 px-3.5 py-3 text-left hover:bg-shade-900">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-shade-800 text-brand-400"><Lock className="size-5" /></span>
                <span className="text-sm font-medium text-white">Locked chats</span>
                <span className="ml-auto text-xs text-shade-500">{lockedCount}</span>
              </button>
            )}
        {filteredThreads.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-shade-500">No chats match your filter.</div>
          ) : (
            filteredThreads.map((thread, index) => (
              <div key={thread.id}>
                {index > 0 && <Separator className="bg-shade-900" />}
                <ThreadListItem
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  onSelect={onSelectThread}
                  onToggle={thread.isAi || thread.isStore ? undefined : onToggleThread}
                  // A group you are still in is left first, so only chats with one person and groups left can go.
                  onDelete={(thread.peerId && !thread.groupId) || (thread.groupId && thread.left) ? setDeleteId : undefined}
                />
              </div>
            ))
          )}
          </>
        )}
      </ScrollArea>
      <GuideBubble />
    </aside>
  );
}

/** The bell: opens the notifications page, with the number not yet read. */
function BellLink() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let stale = false;
    const look = () => loadNotices().then((found) => !stale && setUnread(found.unread), () => undefined);
    void look();
    const timer = window.setInterval(() => void look(), 60_000);
    return () => {
      stale = true;
      window.clearInterval(timer);
    };
  }, []);
  return (
    <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} title="Notifications" className="relative grid size-9 place-items-center rounded-full text-shade-300 hover:bg-shade-800 hover:text-white">
      <Bell className="size-5" />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}
