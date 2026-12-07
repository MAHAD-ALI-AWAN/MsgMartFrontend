import { useState } from "react";
import type { ChatThreadItem } from "@/data/chats";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ChatHeader } from "./ChatHeader";
import { MessageComposer } from "./MessageComposer";
import { MessageList } from "./MessageList";
import { QuickReplies } from "./QuickReplies";
import { Button } from "@/components/ui/button";

interface ChatConversationProps {
  thread: ChatThreadItem;
  isAiTyping: boolean;
  syncingMessageIds: Record<string, boolean>;
  messageText: string;
  onMessageTextChange: (value: string) => void;
  onSendMessage: (e: React.FormEvent<HTMLFormElement>) => void;
  onQuickReply: (text: string) => void;
  onBack: () => void;
  onReset: () => void;
  loadSecurityCode: () => Promise<string>;
  onDecide: (action: "accept" | "block") => void;
  /** Only for chats with people. */
  peer?: {
    statusLine: string;
    uploadNote: string;
    replyText?: string;
    onCancelReply: () => void;
    editing: boolean;
    onCancelEdit: () => void;
    onToggle: (key: "pinned" | "muted" | "archived") => void;
    onGroupInfo?: () => void;
    onTimer: (seconds: number) => void;
    onBlock?: () => void;
    onFile: (file: File) => void;
    onCall?: (video: boolean) => void;
  };
  className?: string;
}

export function ChatConversation({
  thread,
  isAiTyping,
  syncingMessageIds,
  messageText,
  onMessageTextChange,
  onSendMessage,
  onQuickReply,
  onBack,
  onReset,
  loadSecurityCode,
  onDecide,
  peer,
  className,
}: ChatConversationProps) {
  // The search belongs to the chat it was opened in.
  const [search, setSearch] = useState<{ id: string; text: string } | null>(null);
  const query = search?.id === thread.id ? search.text : undefined;

  return (
    <section
      className={cn(
        "relative min-w-0 flex-1 flex-col overflow-hidden bg-[#0b1014]",
        className
      )}
    >
      <ChatHeader
        thread={thread}
        isAiTyping={isAiTyping}
        onBack={onBack}
        onReset={onReset}
        loadSecurityCode={loadSecurityCode}
        statusLine={peer?.statusLine}
        onCall={peer?.onCall}
        menu={
          peer && {
            onSearch: () => setSearch({ id: thread.id, text: "" }),
            onToggle: peer.onToggle,
            onGroupInfo: peer.onGroupInfo,
            onTimer: peer.onTimer,
            onBlock: peer.onBlock,
          }
        }
      />

      {query !== undefined && (
        <div className="flex shrink-0 items-center gap-2 border-b border-zinc-800 bg-zinc-900 px-3 py-2">
          <Input autoFocus value={query} onChange={(event) => setSearch({ id: thread.id, text: event.target.value })} placeholder="Search in this chat" aria-label="Search in this chat" className="h-8 border-zinc-800 bg-zinc-950 text-xs text-white" />
          <Button type="button" variant="ghost" size="xs" onClick={() => setSearch(null)} className="text-zinc-400">
            Close
          </Button>
        </div>
      )}

      <MessageList
        thread={thread}
        isAiTyping={isAiTyping}
        syncingMessageIds={syncingMessageIds}
        onSendText={onQuickReply}
        search={query}
      />

      <QuickReplies replies={thread.quickReplies} onSelect={onQuickReply} />

      {peer?.replyText !== undefined && (
        <div className="flex shrink-0 items-center gap-2 border-t border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
          <p className="min-w-0 flex-1 truncate border-l-2 border-emerald-400 pl-2">{peer.replyText}</p>
          <Button type="button" variant="ghost" size="xs" onClick={peer.onCancelReply} className="text-zinc-400">
            Cancel
          </Button>
        </div>
      )}
      {peer?.editing && (
        <div className="flex shrink-0 items-center gap-2 border-t border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
          <p className="min-w-0 flex-1">Editing message</p>
          <Button type="button" variant="ghost" size="xs" onClick={peer.onCancelEdit} className="text-zinc-400">
            Cancel
          </Button>
        </div>
      )}
      {peer?.uploadNote && (
        <p className="shrink-0 border-t border-zinc-800 bg-zinc-900 px-3 py-1.5 text-[11px] text-zinc-400" role="status">
          {peer.uploadNote}
        </p>
      )}

      {thread.left ? (
        <p className="shrink-0 border-t border-zinc-800 bg-zinc-900 p-3 text-center text-sm text-zinc-400">You are no longer in this group.</p>
      ) : thread.request ? (
        <div className="shrink-0 space-y-2 border-t border-zinc-800 bg-zinc-900 p-3 text-center">
          <p className="text-sm text-zinc-300">{thread.title} is not in your chats yet. Accept to reply.</p>
          <div className="flex justify-center gap-2">
            <Button type="button" variant="outline" onClick={() => onDecide("block")} className="border-rose-500/40 bg-zinc-900 text-rose-300 hover:bg-rose-500/10">
              Block
            </Button>
            <Button type="button" onClick={() => onDecide("accept")} className="bg-emerald-600 text-white hover:bg-emerald-500">
              Accept
            </Button>
          </div>
        </div>
      ) : (
        <MessageComposer
          value={messageText}
          onChange={onMessageTextChange}
          onSubmit={onSendMessage}
          voice={Boolean(thread.isAi)}
          onFile={peer?.onFile}
          placeholder={
            thread.isAi
              ? "Ask for a product or price..."
              : `Message ${thread.title}`
          }
        />
      )}
    </section>
  );
}
