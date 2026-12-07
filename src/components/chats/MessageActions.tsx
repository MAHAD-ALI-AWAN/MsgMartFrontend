"use client";

import { useState } from "react";
import { MoreVertical, Reply, Trash2 } from "lucide-react";
import type { ChatMessageItem } from "@/data/chats";
import { useChatActions } from "./ChatActionsContext";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const item = "flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800";

/** Reply, react and delete for a message in a chat with a person. */
export function MessageActions({ message }: { message: ChatMessageItem }) {
  const { replyTo, react, remove } = useChatActions();
  const [open, setOpen] = useState(false);
  const mine = message.sender === "buyer";
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className="relative self-center">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="Message options" aria-expanded={open} className="rounded p-1 text-zinc-600 hover:text-zinc-300">
        <MoreVertical className="size-3.5" />
      </button>
      {open && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className={`absolute top-6 z-30 w-56 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-xl ${mine ? "right-0" : "left-0"}`}>
            {!message.deleted && (
              <>
                <div className="flex justify-between px-2 py-1.5">
                  {REACTIONS.map((emoji) => (
                    <button key={emoji} type="button" onClick={run(() => react(message, emoji))} className="rounded p-1 text-base hover:bg-zinc-800" aria-label={`React ${emoji}`}>
                      {emoji}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={run(() => replyTo(message))} className={item}>
                  <Reply className="size-3.5" /> Reply
                </button>
              </>
            )}
            <button type="button" onClick={run(() => remove(message, false))} className={item}>
              <Trash2 className="size-3.5" /> Delete for me
            </button>
            {mine && !message.deleted && (
              <button type="button" onClick={run(() => remove(message, true))} className={item}>
                <Trash2 className="size-3.5 text-rose-400" /> Delete for everyone
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
