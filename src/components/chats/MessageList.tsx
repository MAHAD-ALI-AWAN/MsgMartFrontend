"use client";

import { originalId } from "@/lib/e2ee/apply";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChatThreadItem } from "@/data/chats";
import { batchOf } from "@/lib/album";
import { mediaKind } from "@/lib/e2ee/crypto-files";
import { isStickerName } from "@/lib/stickers";
import type { ChatMessageItem } from "@/data/chats";
import { AlbumBubble } from "./AlbumBubble";
import { MessageBubble } from "./MessageBubble";

/** A plain picture on its own: no words, no reply, not a sticker. Pictures sent as one batch are an album. */
const plainPicture = (msg: ChatMessageItem) =>
  Boolean(msg.media && mediaKind(msg.media.mime) === "image" && !isStickerName(msg.media.name) && !msg.text && !msg.deleted && !msg.mart && !msg.replyTo);

/** Pictures chosen together carry the same batch mark; only those are one album. */
function together(a: ChatMessageItem, b: ChatMessageItem) {
  const batch = batchOf(a.media?.name);
  return Boolean(batch) && batch === batchOf(b.media?.name) && a.sender === b.sender && a.from === b.from;
}

interface MessageListProps {
  thread: ChatThreadItem;
  isAiTyping: boolean;
  syncingMessageIds: Record<string, boolean>;
  onSendText: (text: string) => void;
  /** Only messages containing this are shown. */
  search?: string;
}

/** The messages as they are shown: albums of pictures as one, everything else alone. */
function blocks(messages: ChatMessageItem[]): ChatMessageItem[][] {
  const out: ChatMessageItem[][] = [];
  for (const msg of messages) {
    const run = out[out.length - 1];
    if (run && plainPicture(msg) && plainPicture(run[0]) && together(run[run.length - 1], msg)) run.push(msg);
    else out.push([msg]);
  }
  return out;
}

export function MessageList({
  thread,
  isAiTyping,
  syncingMessageIds,
  onSendText,
  search = "",
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread.id, thread.messages.length, isAiTyping]);

  const query = search.trim().toLowerCase();
  const shown = query
    ? thread.messages.filter((msg) => `${msg.text} ${msg.media?.name ?? ""}`.toLowerCase().includes(query))
    : thread.messages;
  const nameOf = (userId?: number) => {
    const member = thread.members?.find((item) => item.userId === userId);
    return member ? member.name || member.phone : undefined;
  };

  return (
    <div
      className="thin-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      style={{
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.035) 1px, transparent 0)",
        backgroundSize: "22px 22px",
      }}
    >
      <div className="min-w-0 space-y-3 px-3 py-4 sm:px-6">
        <div className="flex justify-center pb-1">
          <Badge
            variant="outline"
            className="rounded-full border-shade-800/90 bg-shade-900/90 px-3 py-1 text-[10px] font-medium tracking-wider text-shade-400 uppercase shadow-sm"
          >
            Today
          </Badge>
        </div>

        {query && shown.length === 0 && <p className="text-center text-xs text-shade-500">No messages found.</p>}

        {blocks(shown).map((block) => block.length > 1 ? (
          <AlbumBubble key={block[0].id} messages={block} senderName={thread.groupId && block[0].sender === "other" ? nameOf(block[0].from) : undefined} />
        ) : block.map((msg) => (
          <MessageBubble
            key={msg.id}
            senderName={thread.groupId && msg.sender === "other" ? nameOf(msg.from) : undefined}
            message={msg}
            members={thread.members?.length}
            // Only the one who asked can announce the result.
            decision={msg.mart && thread.messages.find((other) => other.mart?.decides === originalId(msg.id) && other.sender === msg.sender && other.from === msg.from)}
            isAiThread={Boolean(thread.isAi)}
            isSyncingProducts={Boolean(syncingMessageIds[msg.id])}
            onSendText={onSendText}
          />
        )))}

        {thread.isAi && isAiTyping && (
          <div className="flex max-w-md flex-col gap-2">
            <div className="flex items-center gap-1.5 self-start rounded-2xl rounded-bl-md border border-shade-800 bg-shade-900 px-3.5 py-2.5">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="size-1.5 animate-bounce rounded-full bg-brand-400"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
              <span className="ml-1 text-xs text-shade-400">
                Checking sellers...
              </span>
            </div>
            <div className="space-y-2 rounded-xl border border-shade-800 bg-shade-900/70 p-3">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>
    </div>
  );
}
