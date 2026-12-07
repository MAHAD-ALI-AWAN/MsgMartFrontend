"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Bookmark, CloudUpload, LogOut, MoreVertical, Search, Trash2, X } from "lucide-react";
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
import { stopPush } from "@/lib/push";
import { clearSession, useSession } from "@/lib/session";
import type { SecureStatus } from "@/hooks/use-secure-chat";
import { cn } from "@/lib/utils";
import { NewChat } from "./NewChat";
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
  secureStatus: SecureStatus;
  onUseHere: () => void;
  onStartChat: (phone: string) => Promise<string | void>;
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
  secureStatus,
  onUseHere,
  onStartChat,
  className,
}: ChatSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const session = useSession();
  const activeThread = threads.find((thread) => thread.id === activeThreadId);

  const contacts = threads.filter((thread) => thread.category === "people").length;

  return (
    <aside
      className={cn(
        "relative w-full min-w-0 flex-col border-r border-zinc-800/80 bg-zinc-950/90 md:w-[350px] md:shrink-0 lg:w-[380px]",
        className
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/80 px-3.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            MM
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">Chats</p>
            <p className="truncate text-[11px] text-zinc-400">
              {contacts > 0 ? `1 AI shopper · ${contacts} ${contacts === 1 ? "contact" : "contacts"}` : "AI shopper"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Open chats menu"
            aria-expanded={menuOpen}
            className="size-8 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            {menuOpen ? <X className="size-4" /> : <MoreVertical className="size-4" />}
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
          <div className="absolute right-2 top-12 z-40 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-zinc-700/90 bg-zinc-950 py-1.5 shadow-2xl">
            {session && (
              <div className="mx-1 mb-1 rounded-lg bg-zinc-900 px-3 py-2">
                <p className="truncate text-xs font-medium text-white">{session.phone}</p>
                <p className="text-[10px] text-zinc-500">Signed in</p>
              </div>
            )}

            <div className="mx-1 border-t border-zinc-800 pt-1">
              <Link
                href="/alerts"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <Bell className="size-4 text-zinc-400" />
                Price alerts
              </Link>
              <Link
                href="/saved"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <Bookmark className="size-4 text-zinc-400" />
                Saved products
              </Link>
              <Link
                href="/backup"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <CloudUpload className="size-4 text-zinc-400" />
                Chat backup
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setClearOpen(true);
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <Trash2 className="size-4 text-zinc-400" />
                Clear active chat
              </button>
              {session ? (
                <button
                  type="button"
                  onClick={() => {
                    // Reads the token before the session is cleared.
                    void stopPush().catch(() => undefined);
                    clearSession();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
                >
                  <LogOut className="size-4 text-zinc-400" />
                  Logout
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
                >
                  <LogOut className="size-4 text-zinc-400" />
                  Login
                </Link>
              )}
            </div>
          </div>
        </>
      )}

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Clear active chat?</DialogTitle>
            <DialogDescription className="text-sm text-zinc-400">
              {`This will clear messages in ${activeThread?.title ?? "this chat"} and reset its session context.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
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

      <div className="shrink-0 space-y-2 border-b border-zinc-800/60 px-3 py-2.5">
        <NewChat status={secureStatus} onUseHere={onUseHere} onStart={onStartChat} />
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search chats"
            className="h-8 border-zinc-800 bg-zinc-900 pr-8 pl-8 text-xs text-white placeholder:text-zinc-500 focus-visible:border-emerald-500/50 focus-visible:ring-0"
          />
          {searchQuery && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 text-zinc-500 hover:bg-transparent hover:text-zinc-300"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <Tabs value={activeFilter} onValueChange={(value) => onFilterChange(value as FilterTab)}>
          <TabsList className="group-data-horizontal/tabs:h-auto w-full justify-start gap-1.5 overflow-x-auto overflow-y-hidden bg-transparent p-0">
            {FILTER_TABS.filter((tab) => tab.id !== "people" || contacts > 0).map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="h-auto flex-none rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 data-active:bg-emerald-500/20 data-active:text-emerald-300 data-active:ring-1 data-active:ring-emerald-500/35 dark:data-active:border-transparent dark:data-active:bg-emerald-500/20 dark:data-active:text-emerald-300"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {filteredThreads.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-zinc-500">No chats match your filter.</div>
        ) : (
          filteredThreads.map((thread, index) => (
            <div key={thread.id}>
              {index > 0 && <Separator className="bg-zinc-900" />}
              <ThreadListItem thread={thread} isActive={thread.id === activeThreadId} onSelect={onSelectThread} />
            </div>
          ))
        )}
      </ScrollArea>
    </aside>
  );
}
