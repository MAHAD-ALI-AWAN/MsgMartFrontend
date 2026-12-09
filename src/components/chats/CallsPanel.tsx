"use client";

import { ArrowDownLeft, ArrowUpRight, Phone, Video } from "lucide-react";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import type { ChatThreadItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";
import { ThreadAvatar } from "./ThreadAvatar";

export function CallsPanel({ onOpen, onCall }: {
  onOpen: (threadId: string) => void;
  onCall: (thread: ChatThreadItem, video: boolean) => void;
}) {
  const { callLog, clearCallLog, threads, secure } = useMessaging();

  return (
    <Panel hidden title="Calls">
      {callLog.length === 0 && <p className="px-4 py-6 text-center text-xs text-shade-500">Your voice and video calls appear here.</p>}
      {callLog.map((call) => {
        const thread = threads.find((item) => item.id === call.threadId);
        if (!thread) return null;
        const Direction = call.outgoing ? ArrowUpRight : ArrowDownLeft;
        return (
          <div key={call.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-shade-900">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onOpen(thread.id)}>
              <ThreadAvatar className="size-10" initials={thread.avatarInitials} image={thread.avatar} />
              <span className="min-w-0">
                <span className={cn("block truncate text-sm font-medium", call.missed ? "text-rose-300" : "text-white")}>{thread.title}</span>
                <span className="flex items-center gap-1 text-xs text-shade-500">
                  <Direction className={cn("size-3.5", call.missed ? "text-rose-400" : "text-brand-400")} />
                  {new Date(call.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </span>
              </span>
            </button>
            <button
              type="button"
              disabled={secure.status !== "ready" || thread.left}
              onClick={() => onCall(thread, call.video)}
              aria-label={`Call ${thread.title} again`}
              className="rounded-full p-2 text-brand-400 hover:bg-shade-800 disabled:opacity-40"
            >
              {call.video ? <Video className="size-5" /> : <Phone className="size-5" />}
            </button>
          </div>
        );
      })}
      {callLog.length > 0 && (
        <button type="button" onClick={clearCallLog} className="w-full py-3 text-xs text-shade-500 hover:text-rose-300">
          Clear call log
        </button>
      )}
    </Panel>
  );
}
