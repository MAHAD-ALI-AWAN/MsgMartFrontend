"use client";

import { TIMER_CHOICES } from "@/lib/e2ee/settings";
import { useState } from "react";
import { Archive, Ban, Flag, BellOff, Lock, MoreVertical, Pin, RotateCcw, Search, ShoppingCart, Timer, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportDialog } from "@/components/ReportDialog";
import type { ChatThreadItem } from "@/data/chats";

export interface ChatMenuProps {
  onSearch: () => void;
  onToggle: (key: "pinned" | "muted" | "archived") => void;
  onGroupInfo?: () => void;
  onGroupOrder?: () => void;
  /** Seconds new messages should last; 0 keeps them. */
  onTimer: (seconds: number) => void;
  onBlock?: () => void;
  onDeleteGroup?: () => void;
}

const item = "flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-shade-200 hover:bg-shade-800";

/** Everything about one chat except calling. */
export function ChatMenu({ thread, onSearch, onToggle, onGroupInfo, onGroupOrder, onTimer, onBlock, onDeleteGroup, onSecurityCode, onReset }: ChatMenuProps & { thread: ChatThreadItem; onSecurityCode?: () => void; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className="relative">
      <Button type="button" variant="ghost" size="icon" onClick={() => setOpen((value) => !value)} aria-label="Chat options" aria-expanded={open} className="size-8 text-shade-300">
        <MoreVertical className="size-4" />
      </Button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute top-9 right-0 z-30 w-44 overflow-hidden rounded-xl border border-shade-800 bg-shade-900 py-1 shadow-xl">
            {onGroupInfo && (
              <button type="button" className={item} onClick={run(onGroupInfo)}>
                <Users className="size-3.5" /> Group info
              </button>
            )}
            {onGroupOrder && (
              <button type="button" className={item} onClick={run(onGroupOrder)}>
                <ShoppingCart className="size-3.5" /> Group order
              </button>
            )}
            <button type="button" className={item} onClick={run(onSearch)}>
              <Search className="size-3.5" /> Search in chat
            </button>
            <button type="button" className={item} onClick={run(() => onToggle("pinned"))}>
              <Pin className="size-3.5" /> {thread.pinned ? "Unpin" : "Pin"}
            </button>
            <button type="button" className={item} onClick={run(() => onToggle("muted"))}>
              <BellOff className="size-3.5" /> {thread.muted ? "Unmute" : "Mute"}
            </button>
            <button type="button" className={item} onClick={run(() => onToggle("archived"))}>
              <Archive className="size-3.5" /> {thread.archived ? "Unarchive" : "Archive"}
            </button>
            <label className={item}>
              <Timer className="size-3.5" />
              Disappearing
              <select
                aria-label="Disappearing messages"
                value={thread.timer ?? 0}
                onChange={(event) => {
                  setOpen(false);
                  onTimer(Number(event.target.value));
                }}
                className="ml-auto rounded bg-shade-800 text-xs text-shade-200"
              >
                {TIMER_CHOICES.map((choice) => (
                  <option key={choice.seconds} value={choice.seconds}>{choice.label}</option>
                ))}
              </select>
            </label>
            {onSecurityCode && (
              <button type="button" className={item} onClick={run(onSecurityCode)}>
                <Lock className="size-3.5" /> Security code
              </button>
            )}
            <button type="button" className={item} onClick={run(onReset)}>
              <RotateCcw className="size-3.5" /> Reset chat
            </button>
            {thread.peerId && !onGroupInfo && (
              <button type="button" className={item} onClick={run(() => setReporting(true))}>
                <Flag className="size-3.5" /> Report
              </button>
            )}
            {onBlock && (
              <button type="button" className={`${item} text-rose-300`} onClick={run(onBlock)}>
                <Ban className="size-3.5" /> Block
              </button>
            )}
            {onDeleteGroup && (
              <button type="button" className={`${item} text-rose-300`} onClick={run(onDeleteGroup)}>
                <Trash2 className="size-3.5" /> Delete group
              </button>
            )}
          </div>
        </>
      )}
      {reporting && thread.peerId && <ReportDialog kind="user" targetId={thread.peerId} onClose={() => setReporting(false)} />}
    </div>
  );
}
