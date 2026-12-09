"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Copy, Forward, MoreVertical, Pencil, Reply, Star, Trash2 } from "lucide-react";
import type { ChatMessageItem } from "@/data/chats";
import { EDIT_MS } from "@/hooks/use-peer-chat";
import { useChatActions } from "./ChatActionsContext";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const item = "flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-shade-200 hover:bg-shade-800";

/** What can be done with one message between people. */
export function MessageActions({ message }: { message: ChatMessageItem }) {
  const { replyTo, react, remove, edit, forward, star } = useChatActions();
  const [open, setOpen] = useState(false);
  const mine = message.sender === "buyer";
  // Checked when the menu opens, so rendering stays free of the clock.
  const [editable, setEditable] = useState(false);
  const toggle = (next: boolean) => {
    if (next) setEditable(mine && !message.deleted && !message.media && !message.mart && !message.error && Date.now() - (message.sentAt ?? 0) < EDIT_MS);
    setOpen(next);
  };
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger aria-label="Message options" className="self-center rounded p-1 text-shade-600 hover:text-shade-300">
        <MoreVertical className="size-3.5" />
      </Popover.Trigger>
      <Popover.Portal>
        {/* Moves and flips the menu so that it always stays on the screen. */}
        <Popover.Positioner side="bottom" align={mine ? "end" : "start"} collisionPadding={8} className="z-50">
          <Popover.Popup className="max-h-[var(--available-height)] w-56 overflow-y-auto rounded-xl border border-shade-800 bg-shade-900 shadow-xl outline-none">
            {!message.deleted && (
              <>
                <div className="flex justify-between px-2 py-1.5">
                  {REACTIONS.map((emoji) => (
                    <button key={emoji} type="button" onClick={run(() => react(message, emoji))} className="rounded p-1 text-base hover:bg-shade-800" aria-label={`React ${emoji}`}>
                      {emoji}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={run(() => replyTo(message))} className={item}>
                  <Reply className="size-3.5" /> Reply
                </button>
                <button type="button" onClick={run(() => forward(message))} className={item}>
                  <Forward className="size-3.5" /> Forward
                </button>
                <button type="button" onClick={run(() => star(message))} className={item}>
                  <Star className="size-3.5" /> {message.starred ? "Unstar" : "Star"}
                </button>
                {message.text && (
                  <button type="button" onClick={run(() => void navigator.clipboard.writeText(message.text))} className={item}>
                    <Copy className="size-3.5" /> Copy
                  </button>
                )}
                {editable && (
                  <button type="button" onClick={run(() => edit(message))} className={item}>
                    <Pencil className="size-3.5" /> Edit
                  </button>
                )}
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
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
