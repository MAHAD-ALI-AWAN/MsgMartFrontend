"use client";

import { useState } from "react";
import { ArrowLeft, BadgeCheck, Check, Phone, RotateCcw, Search, Share2, Sparkles, Video } from "lucide-react";
import { shareShop } from "@/lib/shop-share";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ChatThreadItem } from "@/data/chats";
import { ThreadAvatar } from "./ThreadAvatar";

interface ChatHeaderProps {
  thread: ChatThreadItem;
  isAiTyping: boolean;
  onBack: () => void;
  onReset: () => void;
  /** Presence or typing line for a chat with a person. */
  statusLine?: string;
  onCall?: (video: boolean) => void;
  /** Opens search inside this chat. */
  onSearch?: () => void;
  /** Opens the contact or group info, where the chat's settings live. */
  onInfo?: () => void;
}

export function ChatHeader({
  thread,
  isAiTyping,
  onBack,
  onReset,
  statusLine,
  onCall,
  onSearch,
  onInfo,
}: ChatHeaderProps) {
  const [resetOpen, setResetOpen] = useState(false);
  const [shared, setShared] = useState("");
  const typing = thread.isAi && isAiTyping;

  return (
    <header className="relative flex h-16 shrink-0 items-center justify-between gap-2 border-b border-shade-800/90 bg-gradient-to-r from-shade-900 via-shade-900 to-brand-950/30 px-2 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
        <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Back to chats" className="size-9 shrink-0 text-shade-300 hover:bg-shade-800 md:hidden">
          <ArrowLeft className="size-5" />
        </Button>
        {(() => {
          const body = (
            <>
              <ThreadAvatar className="size-10 shrink-0" initials={thread.avatarInitials} image={thread.avatar} isAi={thread.isAi} online={thread.online} badgeRing="ring-shade-900" />
              <div className="min-w-0">
                <div className="flex items-center gap-1"><p className="line-clamp-2 text-[15px] leading-tight font-semibold break-words text-white">{thread.title}</p>{thread.isAi && <BadgeCheck className="size-4 shrink-0 text-brand-400" />}</div>
                <p className="truncate text-xs text-shade-400">
                  {thread.category === "people" ? <span className={statusLine === "online" || statusLine === "typing..." ? "text-brand-400" : undefined}>{statusLine}</span> : typing ? <span className="text-brand-400">typing...</span> : thread.online ? <span className="text-brand-400">{thread.lastSeen}</span> : thread.lastSeen}
                  {thread.subtitle && <><span className="text-shade-600"> · </span>{thread.subtitle}</>}
                </p>
              </div>
            </>
          );
          return onInfo ? (
            <button type="button" onClick={onInfo} aria-label={`Info for ${thread.title}`} className="flex min-w-0 flex-1 items-center gap-1.5 text-left sm:gap-3">{body}</button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">{body}</div>
          );
        })()}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {thread.isAi && (
          <Badge variant="outline" className="hidden gap-1 border-brand-500/30 bg-brand-500/10 px-2 text-[11px] font-medium text-brand-300 sm:inline-flex">
            <Sparkles className="size-3" />{thread.tag}
          </Badge>
        )}
        {onCall && (
          <>
            <Button type="button" variant="ghost" size="icon" onClick={() => onCall(false)} aria-label="Voice call" className="size-8 text-shade-300 hover:text-brand-300">
              <Phone className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => onCall(true)} aria-label="Video call" className="size-8 text-shade-300 hover:text-brand-300">
              <Video className="size-4" />
            </Button>
          </>
        )}
        {thread.shopId ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Share this shop"
            title={shared === "copied" ? "Link copied" : shared === "failed" ? "Could not share" : "Share this shop"}
            onClick={() => {
              const id = thread.shopId;
              if (!id) return;
              void shareShop({ id, title: thread.title }).then((result) => {
                setShared(result);
                setTimeout(() => setShared(""), 2500);
              });
            }}
            className="size-8 text-shade-300 hover:text-brand-300"
          >
            {shared === "copied" ? <Check className="size-4 text-brand-300" /> : <Share2 className="size-4" />}
          </Button>
        ) : null}
        {onSearch && (
          <Button type="button" variant="ghost" size="icon" onClick={onSearch} aria-label="Search in chat" title="Search in chat" className="size-8 text-shade-300 hover:text-brand-300">
            <Search className="size-4" />
          </Button>
        )}
        {!onInfo && !onSearch && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setResetOpen(true)}
            aria-label="Reset chat"
            title="Reset chat"
            className="size-8 text-shade-400 hover:text-brand-300"
          ><RotateCcw className="size-4" /></Button>
        )}
      </div>


      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Reset this chat?</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">
              {thread.groupId
                ? "This clears the messages on this device. You stay in the group, and others keep their copy."
                : thread.category === "people"
                ? "This deletes the chat from this device. The other person keeps their copy."
                : "This will clear the current conversation and remove all locked deals for this thread."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="border-shade-700 bg-shade-900 text-shade-200 hover:bg-shade-800"
              onClick={() => setResetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-rose-600 text-white hover:bg-rose-500"
              onClick={() => {
                setResetOpen(false);
                onReset();
              }}
            >
              Reset chat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
